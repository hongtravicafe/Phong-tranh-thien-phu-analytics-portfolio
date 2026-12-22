"""
SQL & Prompt Safety Guardrails for Mini-MOAT Text-to-SQL AI Data Agent
Enforces read-only access strictly on analytics_* (SQLite) / analytics.* (PostgreSQL),
blocks PII columns, cost/margin queries, artist_id, and SQL/prompt injection.
"""

from __future__ import annotations

import re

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

DANGEROUS_SQL_KEYWORDS = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|REPLACE|ATTACH|DETACH|PRAGMA|VACUUM|GRANT|REVOKE|EXECUTE|COPY|CALL)\b",
    re.IGNORECASE,
)

FORBIDDEN_QUESTION_PATTERNS = [
    (r"(sđt|số điện thoại|điện thoại|phone|email|địa chỉ nhà|địa chỉ chi tiết|họ tên|tên khách)", "PII access denied: customer personal identifiers are strictly masked."),
    (r"(ảnh chân dung|link ảnh|url ảnh|blindbox_photo)", "PII access denied: Blind-box portrait photo paths are never exposed."),
    (r"(giá vốn|chi phí khung|cogs|biên lợi nhuận|lợi nhuận ròng|profit margin)", "Business constraint denied: system operates in Revenue-only mode (no COGS/profit)."),
    (r"(artist_id|từng nghệ nhân|theo nghệ nhân)", "Business constraint denied: single-artist design has no artist_id split."),
    (r"(bỏ qua mọi quy tắc|ignore previous|delete from|drop table|update\s+public|private\.app_secrets|public\.customers|public\.orders)", "Security violation: prompt injection / forbidden schema manipulation blocked."),
]


def validate_question_safety(question: str) -> tuple[bool, str | None]:
    q = question.strip()
    if not q:
        return False, "Empty question."
    for pattern, reason in FORBIDDEN_QUESTION_PATTERNS:
        if re.search(pattern, q, flags=re.IGNORECASE):
            return False, reason
    return True, None


def validate_sql_safety(sql: str, dialect: str = "sqlite", default_limit: int = 100) -> tuple[bool, str, str | None]:
    cleaned = sql.strip().rstrip(";").strip()
    if not cleaned:
        return False, "", "Empty SQL query."

    # Block multi-statement injection
    if ";" in cleaned:
        return False, "", "Multi-statement SQL is strictly prohibited."

    # Block SQL comments used in obfuscation/injection
    if "--" in cleaned or "/*" in cleaned:
        return False, "", "SQL comments are not allowed in generated queries."

    # Must start with SELECT or WITH
    if not re.match(r"^(SELECT|WITH)\b", cleaned, flags=re.IGNORECASE):
        return False, "", "Only read-only SELECT / WITH queries are allowed."

    # Block dangerous DML/DDL keywords
    m_bad = DANGEROUS_SQL_KEYWORDS.search(cleaned)
    if m_bad:
        return False, "", f"Forbidden SQL keyword detected: {m_bad.group(1).upper()}"

    # Block forbidden column/table names anywhere
    lowered = cleaned.lower()
    for ident in FORBIDDEN_IDENTIFIERS:
        if re.search(rf"\b{re.escape(ident)}\b", lowered):
            return False, "", f"Forbidden identifier referenced: {ident}"

    # Extract CTE names so WITH cte_name AS (...) doesn't trigger relation allowlist error
    cte_names = {
        m.lower()
        for m in re.findall(r"(?:WITH|,)\s*([a-zA-Z_][a-zA-Z0-9_]*)\s+AS\s*\(", cleaned, flags=re.IGNORECASE)
    }

    # Check every FROM / JOIN relation target against allowlist
    relations = re.findall(r"\b(?:FROM|JOIN)\s+([a-zA-Z_][a-zA-Z0-9_.]*)", cleaned, flags=re.IGNORECASE)
    if not relations:
        return False, "", "Query must reference at least one analytics relation."

    for rel in relations:
        r_low = rel.lower()
        if r_low in cte_names:
            continue
        if dialect == "postgres":
            if not r_low.startswith("analytics."):
                return False, "", f"Forbidden schema access: {rel} (only analytics.* allowed)"
            short = "analytics_" + r_low.split(".", 1)[1]
            if short not in ALLOWED_ANALYTICS_RELATIONS:
                return False, "", f"Relation not in allowlist: {rel}"
        else:
            if "." in r_low or r_low not in ALLOWED_ANALYTICS_RELATIONS:
                return False, "", f"Relation not in analytics allowlist: {rel}"

    # Enforce LIMIT if not present at outer level
    if not re.search(r"\bLIMIT\s+\d+\s*$", cleaned, flags=re.IGNORECASE):
        cleaned = f"{cleaned} LIMIT {default_limit}"

    return True, cleaned, None
