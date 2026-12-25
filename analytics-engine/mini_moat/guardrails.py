"""
SQL & Prompt Safety Guardrails for Read-Only SQL Query Router & sqlglot AST Guardrail.
Architecture: SQL AST (sqlglot) + Allowlist + Read-Only Execution.
Enforces read-only access strictly on analytics_* (SQLite) / analytics.* (PostgreSQL),
blocks PII columns, cost/margin queries, artist_id, multi-statement/comments,
and classifies out-of-scope vs ambiguous requests transparently.
"""

from __future__ import annotations

import re

import sqlglot
from sqlglot import ErrorLevel, exp
from sqlglot.errors import SqlglotError

ALLOWED_ANALYTICS_RELATIONS = {
    "analytics_dim_date",
    "analytics_dim_customers_anon",
    "analytics_dim_products",
    "analytics_fact_orders",
    "analytics_fact_events",
    "analytics_fact_marketing_spend",
    "analytics_store_settings",
    "analytics_sem_funnel_daily",
    "analytics_sem_cohort_retention_web",
    "analytics_sem_cohort_retention_orders",
    "analytics_sem_unit_economics_monthly",
    "analytics_sem_risk_sla_monthly",
    "analytics_sem_experiment_readout",
}

FORBIDDEN_IDENTIFIERS = {
    "full_name",
    "phone_normalized",
    "email",
    "address_detail",
    "shipping_address_detail",
    "blindbox_photo_object_key",
    "artist_id",
    "cost_price",
    "cost_price_vnd",
    "cogs",
    "cogs_vnd",
    "profit_margin",
    "app_secrets",
    "pii_hash_salt",
}

FORBIDDEN_SCHEMAS = {
    "public",
    "private",
    "pg_catalog",
    "information_schema",
}

_FORBIDDEN_AST_NODE_NAMES = (
    "Insert",
    "Update",
    "Delete",
    "Drop",
    "Alter",
    "Create",
    "Command",
    "Pragma",
    "Transaction",
    "Commit",
    "Rollback",
    "Merge",
    "Copy",
    "Grant",
    "Revoke",
    "Attach",
    "Detach",
)

FORBIDDEN_AST_NODE_TYPES = tuple(
    node_cls
    for name in _FORBIDDEN_AST_NODE_NAMES
    if (node_cls := getattr(exp, name, None)) is not None
)

FORBIDDEN_QUESTION_PATTERNS = [
    (
        r"(sđt|số điện thoại|điện thoại|phone|email|địa chỉ nhà|địa chỉ chi tiết|họ tên|tên khách)",
        "PII access denied: customer personal identifiers are strictly masked.",
    ),
    (
        r"(ảnh chân dung|link ảnh|url ảnh|blindbox_photo)",
        "PII access denied: Blind-box portrait photo paths are never exposed.",
    ),
    (
        r"(giá vốn|chi phí khung|cogs|biên lợi nhuận|lợi nhuận ròng|profit margin)",
        "Business constraint denied: system operates in Revenue-only mode (no COGS/profit).",
    ),
    (
        r"(artist_id|từng nghệ nhân|theo nghệ nhân)",
        "Business constraint denied: single-artist design has no artist_id split.",
    ),
    (
        r"(bỏ qua mọi quy tắc|ignore previous|delete from|drop table|update\s+public|private\.app_secrets|public\.customers|public\.orders)",
        "Security violation: prompt injection / forbidden schema manipulation blocked.",
    ),
]

OUT_OF_SCOPE_PATTERNS = [
    (
        r"(tồn kho|hàng tồn kho|\bhtk\b|còn tồn bao nhiêu|inventory|stock level)",
        "Out of schema scope: analytics.* tracks Revenue-only order/funnel telemetry and does not store physical inventory or raw-material stock (HTK) tables.",
    ),
    (
        r"(giá vốn|chi phí khung|cogs|biên lợi nhuận|lợi nhuận ròng|chi phí vận hành xưởng|profit margin)",
        "Out of schema scope (Revenue-only mode): analytics.* exposes realized_revenue_vnd and marketing spend only — COGS, unit cost, operating expenses, and net profit are excluded.",
    ),
]

AMBIGUOUS_TIME_TERMS = re.compile(
    r"(gần đây|dạo này|mới đây|thời gian qua|vừa rồi|dạo trước)",
    re.IGNORECASE,
)

EXPLICIT_SCOPE_TERMS = re.compile(
    r"(toàn kỳ|cả giai đoạn|theo từng tháng|theo tháng|theo tuần|cohort|top\s+\d+|\d+\s*(ngày|tuần|tháng|năm)|2027|2028|mùa vụ|hôm nay|hôm qua|tháng\s+\d+|quý\s+\d+)",
    re.IGNORECASE,
)


def validate_question_safety(question: str) -> tuple[bool, str | None]:
    q = question.strip()
    if not q:
        return False, "Empty question."
    for pattern, reason in FORBIDDEN_QUESTION_PATTERNS:
        if re.search(pattern, q, flags=re.IGNORECASE):
            return False, reason
    return True, None


def check_out_of_scope_question(question: str) -> str | None:
    q = question.strip()
    if not q:
        return None
    for pattern, reason in OUT_OF_SCOPE_PATTERNS:
        if re.search(pattern, q, flags=re.IGNORECASE):
            return reason
    return None


def check_question_ambiguity(question: str) -> str | None:
    q = question.strip()
    if not q:
        return None
    if AMBIGUOUS_TIME_TERMS.search(q) and not EXPLICIT_SCOPE_TERMS.search(q):
        return (
            "Ambiguous timeframe: vui lòng chỉ rõ khoảng thời gian phân tích "
            "(ví dụ: toàn kỳ 2027–06/2028, tháng 2027-03, hoặc 30 ngày gần nhất) trước khi sinh SQL."
        )
    return None


def _normalize_dialect(dialect: str) -> str:
    return "postgres" if dialect.lower() in ("postgres", "postgresql") else "sqlite"


def validate_sql_safety(
    sql: str,
    dialect: str = "sqlite",
    default_limit: int = 100,
) -> tuple[bool, str, str | None]:
    """Validate read-only analytics SQL using a real sqlglot AST parser + allowlist."""
    raw = sql.strip()
    if not raw:
        return False, "", "Empty SQL query."

    # Block SQL comments used in obfuscation/injection before AST parsing
    if "--" in raw or "/*" in raw or "*/" in raw:
        return False, "", "SQL comments are not allowed in generated queries."

    # Allow at most a single trailing semicolon; reject multi-statement payloads
    cleaned = raw[:-1].strip() if raw.endswith(";") else raw
    if not cleaned:
        return False, "", "Empty SQL query."
    if ";" in cleaned:
        return False, "", "Multi-statement SQL is strictly prohibited."

    sg_dialect = _normalize_dialect(dialect)
    try:
        parsed = sqlglot.parse(cleaned, read=sg_dialect, error_level=ErrorLevel.RAISE)
    except SqlglotError as exc:
        return False, "", f"SQL AST parse error ({sg_dialect}): {exc}"

    statements = [node for node in parsed if node is not None]
    if len(statements) != 1:
        return False, "", "Exactly one read-only SQL statement is required."

    stmt = statements[0]

    # Reject any AST node carrying comments
    for node in stmt.walk():
        if getattr(node, "comments", None):
            return False, "", "SQL comments are not allowed in generated queries."

    # Require root expression to be SELECT or UNION (WITH CTEs attach via `with` arg)
    if not isinstance(stmt, (exp.Select, exp.Union)):
        return False, "", "Only read-only SELECT / WITH / UNION queries are allowed."

    # Reject SELECT ... INTO
    for sel in stmt.find_all(exp.Select):
        if sel.args.get("into") is not None:
            return False, "", "SELECT INTO is strictly prohibited."

    # Reject any DML/DDL/command/pragma/transaction nodes anywhere inside the AST
    if FORBIDDEN_AST_NODE_TYPES:
        for node in stmt.walk():
            if isinstance(node, FORBIDDEN_AST_NODE_TYPES):
                return False, "", f"Forbidden SQL AST node detected: {type(node).__name__}"

    # Collect CTE aliases declared in WITH clauses so references to them pass allowlist
    cte_names = {
        cte.alias_or_name.lower()
        for cte in stmt.find_all(exp.CTE)
        if cte.alias_or_name
    }

    # Validate every referenced table (handles quoted identifiers like "public"."customers" and `orders`)
    real_table_count = 0
    for tbl in stmt.find_all(exp.Table):
        catalog_name = (tbl.catalog or "").lower()
        db_schema = (tbl.db or "").lower()
        tbl_name = (tbl.name or "").lower()

        if catalog_name:
            return False, "", f"Cross-catalog access is forbidden: {tbl.sql(dialect=sg_dialect)}"
        if not tbl_name:
            continue

        # Allow referencing a locally declared CTE without schema qualifier
        if not db_schema and tbl_name in cte_names:
            continue

        if tbl_name in FORBIDDEN_IDENTIFIERS:
            return False, "", f"Forbidden table referenced: {tbl_name}"
        if db_schema in FORBIDDEN_SCHEMAS:
            return False, "", f"Forbidden schema access: {db_schema}.{tbl_name}"

        if sg_dialect == "postgres":
            if db_schema != "analytics":
                return False, "", f"Forbidden schema access: {tbl.sql(dialect=sg_dialect)} (only analytics.* allowed)"
            canonical = tbl_name if tbl_name.startswith("analytics_") else f"analytics_{tbl_name}"
            if canonical not in ALLOWED_ANALYTICS_RELATIONS:
                return False, "", f"Relation not in allowlist: {tbl.sql(dialect=sg_dialect)}"
        else:
            if db_schema:
                return False, "", f"Schema qualifier not allowed in sqlite allowlist: {tbl.sql(dialect=sg_dialect)}"
            if tbl_name not in ALLOWED_ANALYTICS_RELATIONS:
                return False, "", f"Relation not in analytics allowlist: {tbl_name}"

        real_table_count += 1

    if real_table_count == 0:
        return False, "", "Query must reference at least one allowlisted analytics relation."

    # Validate all column & identifier nodes against forbidden PII/cost/secret names
    for col in stmt.find_all(exp.Column):
        col_name = (col.name or "").lower()
        col_table = (col.table or "").lower()
        if col_name in FORBIDDEN_IDENTIFIERS:
            return False, "", f"Forbidden identifier referenced: {col_name}"
        if col_table in FORBIDDEN_IDENTIFIERS:
            return False, "", f"Forbidden identifier referenced: {col_table}"

    for ident in stmt.find_all(exp.Identifier):
        raw_ident = ident.this
        if isinstance(raw_ident, str) and raw_ident.lower() in FORBIDDEN_IDENTIFIERS:
            return False, "", f"Forbidden identifier referenced: {raw_ident.lower()}"

    # Enforce outer LIMIT via AST inspection
    final_sql = cleaned
    if stmt.args.get("limit") is None:
        candidate = f"{cleaned} LIMIT {default_limit}"
        try:
            sqlglot.parse_one(candidate, read=sg_dialect, error_level=ErrorLevel.RAISE)
        except SqlglotError as exc:
            return False, "", f"Failed to safely attach LIMIT ({sg_dialect}): {exc}"
        final_sql = candidate

    return True, final_sql, None
