"""
Simulated E-Commerce Experimentation Lab Data Generator (Seed 2027)
Phòng tranh thư pháp Thiên Phú — Non-Commercial Product & Data Analytics Portfolio

Generates 18 months (2027-01-01 -> 2028-06-30) of coupled e-commerce telemetry
and operational data matching database/01..05 SQL constraints 100%, with 4 explicit
stress-test scenarios designed to prevent self-serving mock conclusions:
  1. SRM Bug (3-day initial variant allocation skew on exp_visualizer_cta_v1)
  2. Guardrail Trade-off (low-end mobile LCP regression & higher bounce in treatment)
  3. Heterogeneous Treatment Effect / HTE (exp_prepaid_freeship_copy_v1: Returning vs New)
  4. Simulated Data Messiness (duplicate webhook retries, null UTM, SLA >96h cascade
     during >80% capacity months, B2B bulk AOV outliers)

Randomization unit: visitor-level (`anonymous_user_id`) — sticky per (experiment_id, anonymous_user_id)
within the sandbox telemetry (does not claim 0% real-world cross-device/browser contamination).

Security note: Uses Deterministic Demo Pseudonymization (public salt solely for
reproducible synthetic Seed 2027 data). Production systems must load the secret salt
from outside the repository (e.g., private.app_secrets / environment variable).

Outputs (into analytics-engine/data/):
  - generated/*.csv + webhook_audit_events.csv
  - load_generated.sql (PostgreSQL 16 bulk loader with Power-Scaling 5x cap=120)
  - sandbox_analytics.sqlite (Zero-PII Star Schema + Semantic Layer read-only mirror)
  - sandbox_oltp_audit.sqlite (Full OLTP tables for ETL cross-layer reconciliation)
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import sqlite3
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

VN_TZ = timezone(timedelta(hours=7))
BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
CSV_DIR = DATA_DIR / "generated"

# Sandbox Power-Scaling 5x (25 -> 120, keeping 80% warning ratio: 20 -> 96)
SANDBOX_CAPACITY_CAP = 120
SANDBOX_WARNING_THRESHOLD = 96
SLA_TARGET_HOURS = 96
# Deterministic Demo Pseudonymization salt (public constant ONLY for synthetic Seed 2027).
# Production MUST read secret salt outside repo via private.app_secrets / environment variable.
PII_HASH_SALT = "thienphu_sandbox_deterministic_salt_2027"

START_DATE = date(2027, 1, 1)
END_DATE = date(2028, 6, 30)

# Vietnamese synthetic name & location pools (0% real PII)
LAST_NAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Đặng", "Bùi", "Đỗ", "Hồ"]
MIDDLE_NAMES = ["Văn", "Thị", "Minh", "Ngọc", "Hoàng", "Thanh", "Quốc", "Gia", "Bảo", "Thúy"]
FIRST_NAMES = ["An", "Bình", "Chi", "Dũng", "Giang", "Hà", "Hải", "Hương", "Khanh", "Khoa", "Lan", "Linh", "Long", "Mai", "Nam", "Nga", "Phúc", "Phương", "Quân", "Thảo", "Trang", "Tuấn", "Tú", "Vinh"]

HCM_DISTRICTS = [
    "Tân Bình", "Quận 1", "Quận 3", "Phú Nhuận", "Bình Thạnh",
    "Quận 10", "Tân Phú", "Gò Vấp", "TP. Thủ Đức", "Quận 7",
]
EXTERNAL_PROVINCES = [
    ("Hà Nội", ["Cầu Giấy", "Đống Đa", "Ba Đình", "Hoàn Kiếm"]),
    ("Đà Nẵng", ["Hải Châu", "Sơn Trà", "Thanh Khê"]),
    ("Bình Dương", ["Thủ Dầu Một", "Dĩ An", "Thuận An"]),
    ("Đồng Nai", ["Biên Hòa", "Long Thành"]),
    ("Cần Thơ", ["Ninh Kiều", "Cái Răng"]),
    ("Hải Phòng", ["Hồng Bàng", "Ngô Quyền"]),
    ("Khánh Hòa", ["Nha Trang", "Cam Ranh"]),
    ("Thừa Thiên Huế", ["TP. Huế"]),
]

UTM_SOURCES = ["google_organic", "zalo_referral", "frame_qr", "community_seed", "b2b_direct", "direct"]
UTM_WEIGHTS = [0.42, 0.20, 0.14, 0.14, 0.05, 0.05]

CUSTOM_TEXT_SAMPLES = [
    "Phúc An Gia Đạo", "Tâm An Vạn Sự An", "Thuận Buồm Xuôi Gió",
    "Mã Đáo Thành Công", "Gia Hòa Vạn Sự Hưng", "Tri Ân Thầy Cô",
    "Bình An Hạnh Phúc", "Tài Lộc Hưng Thịnh", "Nhẫn Tâm Đắc Đạo",
]
BLINDBOX_TRAITS = [
    "Điềm đạm, yêu thiên nhiên, mong năm mới bình an",
    "Năng động, khởi nghiệp, cầu khai trương hồng phát",
    "Hiếu thảo, tặng cha mẹ dịp mừng thọ 70 tuổi",
    "Thích tối giản, làm thiết kế, mong công việc hanh thông",
]


def hash_customer_key(customer_id: int) -> str:
    raw = f"{customer_id}:{PII_HASH_SALT}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def hash_order_id(order_id: int) -> str:
    return hashlib.sha256(f"order:{order_id}:{PII_HASH_SALT}".encode("utf-8")).hexdigest()[:32]


def deterministic_bucket(unit_id: str, experiment_id: str) -> str:
    digest = hashlib.sha256(f"{unit_id}:{experiment_id}".encode("utf-8")).digest()
    val = int.from_bytes(digest[:4], "big") / float(2**32)
    return "treatment" if val >= 0.5 else "control"


def vn_season_tag(d: date) -> str:
    if (date(2027, 1, 15) <= d <= date(2027, 2, 5)) or (date(2028, 1, 5) <= d <= date(2028, 1, 25)):
        return "Cận Tết (Cao điểm Quà tặng)"
    if (date(2027, 2, 6) <= d <= date(2027, 2, 21)) or (date(2028, 1, 26) <= d <= date(2028, 2, 10)):
        return "Tết & Khai Xuân"
    if d.month in (3, 9, 10):
        return "Mùa Khai Trương / Sự Kiện"
    if d.month in (11, 12):
        return "Mùa Tân Gia Cuối Năm"
    return "Thường"


def build_products_and_variants() -> tuple[pd.DataFrame, pd.DataFrame]:
    products_spec = [
        (1, "tranh-tan-gia-phuc-an", "Tranh Thư Pháp Tân Gia — Phúc An Gia Đạo", "catalog", "tan_gia"),
        (2, "tranh-khai-truong-thuan-buom", "Tranh Thư Pháp Khai Trương — Thuận Buồm Xuôi Gió", "catalog", "khai_truong"),
        (3, "tranh-trang-tri-tam-an", "Tranh Thư Pháp Trang Trí — Tâm An", "catalog", "trang_tri"),
        (4, "tranh-tri-an-an-su", "Tranh Thư Pháp Tri Ân — Ân Sư / Cha Mẹ", "catalog", "tri_an"),
        (5, "dat-chu-theo-yeu-cau", "Đặt Viết Chữ Thư Pháp Theo Yêu Cầu", "custom_text", "trang_tri"),
        (6, "nhin-nguoi-cho-chu-blindbox", "Nhìn Người Cho Chữ (Blind-box Bất Ngờ + Video Viết)", "blindbox_reading", "tri_an"),
        (7, "hop-tac-b2b-khung-so-luong-lon", "Hợp Tác B2B — Đặt Khung Tranh Số Lượng Lớn", "b2b_bulk", "su_kien_b2b"),
        (8, "vat-pham-go-chu-tieu", "Vật Phẩm Khác — Gỗ & Chú Tiểu Thư Pháp", "catalog", "khac"),
        (9, "vat-pham-da-viet-ve-san", "Vật Phẩm Khác — Đá Viết / Vẽ Sẵn", "catalog", "khac"),
    ]
    products_rows = [
        {
            "id": pid,
            "slug": slug,
            "product_name": name,
            "service_type": stype,
            "occasion_category": occ,
            "description": f"Sandbox item: {name}",
            "primary_image_url": f"/assets/samples/{slug}.webp",
            "is_active": True,
        }
        for pid, slug, name, stype, occ in products_spec
    ]
    df_products = pd.DataFrame(products_rows)

    sizes = [("S", 11.0, 15.0, 110000), ("M", 26.0, 54.0, 500000), ("L", 40.0, 54.0, 750000), ("XL", 40.0, 72.0, 1000000)]
    materials = ["giay_bo_thuong", "giay_bo_nhu", "giay_xuyen_chi"]
    colors = ["vang", "den", "trang"]
    styles = [("classic_ornate", 0), ("modern_wood", 0), ("double_frame", 200000)]

    variants_rows: list[dict[str, Any]] = []
    vid = 1
    for pid, slug, _, stype, occ in products_spec:
        if stype in ("catalog", "custom_text", "blindbox_reading") and occ != "khac":
            for sz, w, h, base_p in sizes:
                for mat in materials:
                    for col in colors:
                        for fst, addon in styles:
                            sku = f"{slug}-{sz}-{mat}-{col}-{fst}".upper()
                            variants_rows.append({
                                "id": vid,
                                "sku": sku,
                                "product_id": pid,
                                "size_code": sz,
                                "width_cm": w,
                                "height_cm": h,
                                "material": mat,
                                "frame_color": col,
                                "frame_style": fst,
                                "is_framed": True,
                                "allow_external_shipping": True,
                                "selling_price_vnd": base_p + addon,
                                "stock_qty": 1 if stype == "catalog" else None,
                                "is_active": True,
                            })
                            vid += 1
            for un_sz, w, h, mat, allow_ext, price in [
                ("LIEN_GIAY", 20.0, 54.0, "lien_giay", False, 50000),
                ("TRUC_BOI", 30.0, 80.0, "truc_boi_vai", True, 200000),
            ]:
                sku = f"{slug}-{un_sz}".upper()
                variants_rows.append({
                    "id": vid,
                    "sku": sku,
                    "product_id": pid,
                    "size_code": un_sz,
                    "width_cm": w,
                    "height_cm": h,
                    "material": mat,
                    "frame_color": "none",
                    "frame_style": "unframed",
                    "is_framed": False,
                    "allow_external_shipping": allow_ext,
                    "selling_price_vnd": price,
                    "stock_qty": 1 if stype == "catalog" else None,
                    "is_active": True,
                })
                vid += 1

    # Custom size, B2B, and Khac items matching 02_seed_catalog_v1.sql
    variants_rows.extend([
        {
            "id": vid, "sku": "DAT-CHU-THEO-YEU-CAU-CUSTOM-SIZE", "product_id": 5,
            "size_code": "CUSTOM", "width_cm": None, "height_cm": None,
            "material": "custom", "frame_color": "custom", "frame_style": "custom",
            "is_framed": True, "allow_external_shipping": True, "selling_price_vnd": 0,
            "stock_qty": None, "is_active": True,
        },
        {
            "id": vid + 1, "sku": "HOP-TAC-B2B-CUSTOM-QUOTE", "product_id": 7,
            "size_code": "CUSTOM", "width_cm": None, "height_cm": None,
            "material": "custom", "frame_color": "custom", "frame_style": "custom",
            "is_framed": True, "allow_external_shipping": True, "selling_price_vnd": 0,
            "stock_qty": None, "is_active": True,
        },
        {
            "id": vid + 2, "sku": "KHAC-GO-CHU-TIEU-120K", "product_id": 8,
            "size_code": "ITEM", "width_cm": None, "height_cm": None,
            "material": "go_chu_tieu", "frame_color": "none", "frame_style": "unframed",
            "is_framed": False, "allow_external_shipping": False, "selling_price_vnd": 120000,
            "stock_qty": 10, "is_active": True,
        },
        {
            "id": vid + 3, "sku": "KHAC-DA-VIET-SAN-20K", "product_id": 9,
            "size_code": "ITEM", "width_cm": None, "height_cm": None,
            "material": "da", "frame_color": "none", "frame_style": "unframed",
            "is_framed": False, "allow_external_shipping": False, "selling_price_vnd": 20000,
            "stock_qty": 10, "is_active": True,
        },
    ])
    df_variants = pd.DataFrame(variants_rows)
    return df_products, df_variants


def build_dim_date() -> pd.DataFrame:
    rows = []
    cur = date(2026, 12, 1)
    end = date(2028, 12, 31)
    while cur <= end:
        iso_dow = cur.isoweekday()
        week_start = cur - timedelta(days=iso_dow - 1)
        month_start = cur.replace(day=1)
        rows.append({
            "date_key": int(cur.strftime("%Y%m%d")),
            "full_date": cur.isoformat(),
            "day_of_month": cur.day,
            "day_of_week": iso_dow,
            "week_start": week_start.isoformat(),
            "week_of_year": cur.isocalendar().week,
            "month": cur.month,
            "month_start": month_start.isoformat(),
            "quarter": (cur.month - 1) // 3 + 1,
            "year": cur.year,
            "is_weekend": iso_dow in (6, 7),
            "vn_season_tag": vn_season_tag(cur),
        })
        cur += timedelta(days=1)
    return pd.DataFrame(rows)


def generate_dataset(seed: int = 2027) -> dict[str, Any]:
    rng = np.random.default_rng(seed)

    df_products, df_variants = build_products_and_variants()
    df_dim_date = build_dim_date()

    # Pre-index variants by (product_id, size_code) for fast lookup
    var_by_prod_size: dict[tuple[int, str], list[dict[str, Any]]] = {}
    for row in df_variants.to_dict("records"):
        var_by_prod_size.setdefault((row["product_id"], row["size_code"]), []).append(row)

    # Admin users (1 owner + 2 equal staff)
    df_admin_users = pd.DataFrame([
        {"id": 1, "auth_user_id": str(uuid.UUID(int=1)), "email": "owner.demo@thienphu.sandbox", "full_name": "Thiên Đức (Owner Demo)", "role": "owner", "is_active": True, "mfa_enabled": True},
        {"id": 2, "auth_user_id": str(uuid.UUID(int=2)), "email": "staff1.demo@thienphu.sandbox", "full_name": "Nhân viên 1 (Demo)", "role": "staff", "is_active": True, "mfa_enabled": True},
        {"id": 3, "auth_user_id": str(uuid.UUID(int=3)), "email": "staff2.demo@thienphu.sandbox", "full_name": "Nhân viên 2 (Demo)", "role": "staff", "is_active": True, "mfa_enabled": True},
    ])

    # Pre-create 2,400 synthetic customer personas (0% real PII)
    n_customers = 2400
    customers_rows: list[dict[str, Any]] = []
    for cid in range(1, n_customers + 1):
        is_hcm = rng.random() < 0.62
        if is_hcm:
            prov = "TP. Hồ Chí Minh"
            dist = str(rng.choice(HCM_DISTRICTS))
        else:
            prov, dists = EXTERNAL_PROVINCES[int(rng.integers(0, len(EXTERNAL_PROVINCES)))]
            dist = str(rng.choice(dists))
        full_name = f"{rng.choice(LAST_NAMES)} {rng.choice(MIDDLE_NAMES)} {rng.choice(FIRST_NAMES)}"
        utm_src = None if rng.random() < 0.035 else str(rng.choice(UTM_SOURCES, p=UTM_WEIGHTS))
        utm_med = None if utm_src is None else ("organic" if utm_src in ("google_organic", "direct") else ("referral" if utm_src in ("zalo_referral", "frame_qr") else "social"))
        utm_camp = None if utm_src is None else f"sandbox_{utm_src}_2027"
        customers_rows.append({
            "id": cid,
            "phone_normalized": f"0900{cid:06d}",
            "full_name": full_name,
            "email": f"persona_{cid}@example.invalid",
            "province": prov,
            "district": dist,
            "address_detail": f"Số {int(rng.integers(1, 300))} Đường Demo, {dist}",
            "first_seen_at": None,  # filled on first event/order
            "first_utm_source": utm_src,
            "first_utm_medium": utm_med,
            "first_utm_campaign": utm_camp,
            "cancel_count": 0,
            "cod_refusal_count": 0,
        })

    # Anonymous browser visitor pool (32,000 pool generating 44,078 sessions -> 118,053 web_events in Seed 2027)
    n_visitors = 32000
    visitor_customer_map: dict[int, int] = {}
    # Assign ~2,400 visitors to registered customer IDs, rest remain anonymous visitors
    chosen_vis = rng.choice(n_visitors, size=n_customers, replace=False)
    for idx, v_idx in enumerate(chosen_vis):
        visitor_customer_map[int(v_idx)] = idx + 1

    # Track monthly production orders for Trap 4 (Capacity & SLA cascade)
    monthly_prod_counts: dict[str, int] = {}

    events_rows: list[dict[str, Any]] = []
    orders_rows: list[dict[str, Any]] = []
    order_items_rows: list[dict[str, Any]] = []
    status_logs_rows: list[dict[str, Any]] = []
    payments_rows: list[dict[str, Any]] = []
    webhook_audit_rows: list[dict[str, Any]] = []
    pii_cleanup_rows: list[dict[str, Any]] = []

    event_id = 1
    order_id = 1
    order_item_id = 1
    status_log_id = 1
    payment_id = 1
    cleanup_id = 1
    webhook_id = 1

    # Simulation loop day by day (2027-01-01 -> 2028-06-30)
    cur_date = START_DATE
    exp1_start, exp1_end = date(2027, 3, 1), date(2027, 6, 30)
    exp1_bug_end = date(2027, 3, 3)
    exp2_start, exp2_end = date(2027, 7, 1), date(2027, 11, 30)

    # Track prior visitor visits for 7d/30d return retention & sticky visitor-level A/B variants
    visitor_last_visit: dict[int, date] = {}
    customer_order_history: dict[int, int] = {}
    visitor_exp_variant: dict[tuple[str, str], str] = {}

    while cur_date <= END_DATE:
        season = vn_season_tag(cur_date)
        base_sessions = 66.0
        if season == "Cận Tết (Cao điểm Quà tặng)":
            base_sessions *= 2.45
        elif season == "Mùa Khai Trương / Sự Kiện":
            base_sessions *= 1.18
        elif season == "Mùa Tân Gia Cuối Năm":
            base_sessions *= 1.15
        elif season == "Tết & Khai Xuân":
            base_sessions *= 0.80

        # Trap 1: 3-day launch traffic burst during initial variant allocation skew window
        if exp1_start <= cur_date <= exp1_bug_end:
            base_sessions = 480.0

        if cur_date.isoweekday() in (6, 7):
            base_sessions *= 1.12

        n_sessions_today = int(rng.poisson(base_sessions))
        month_key = cur_date.strftime("%Y-%m")
        monthly_prod_counts.setdefault(month_key, 0)

        for s_idx in range(n_sessions_today):
            # Pick visitor (26% chance returning within 1..25 days if history exists)
            if len(visitor_last_visit) > 200 and rng.random() < 0.26:
                v_idx = int(rng.choice(list(visitor_last_visit.keys()))) if False else int(rng.integers(0, n_visitors))
                # bias towards earlier visitor indices for realistic 7d/30d cohort curve
                if rng.random() < 0.72:
                    days_since_start = max(1, (cur_date - START_DATE).days)
                    cohort_anchor = int((days_since_start / 547.0) * n_visitors)
                    low = max(0, cohort_anchor - 900)
                    high = max(low + 1, min(n_visitors, cohort_anchor))
                    v_idx = int(rng.integers(low, high))
            else:
                days_since_start = max(1, (cur_date - START_DATE).days)
                frac = days_since_start / 547.0
                center = int(frac * n_visitors)
                v_idx = int(np.clip(center + rng.normal(0, 1200), 0, n_visitors - 1))

            anon_user_id = f"anon_{v_idx:06d}"
            session_id = f"sess_{cur_date.strftime('%Y%m%d')}_{s_idx:04d}_{v_idx}"
            is_returning_visitor = v_idx in visitor_last_visit
            visitor_last_visit.setdefault(v_idx, cur_date)

            cust_id = visitor_customer_map.get(v_idx)
            if cust_id is not None:
                cust = customers_rows[cust_id - 1]
                utm_source = cust["first_utm_source"]
                utm_medium = cust["first_utm_medium"]
                utm_campaign = cust["first_utm_campaign"]
                province = cust["province"]
                district = cust["district"]
                is_returning_buyer = customer_order_history.get(cust_id, 0) > 0
            else:
                utm_source = None if rng.random() < 0.035 else str(rng.choice(UTM_SOURCES, p=UTM_WEIGHTS))
                utm_medium = None if utm_source is None else ("organic" if utm_source in ("google_organic", "direct") else "social")
                utm_campaign = None if utm_source is None else f"sandbox_{utm_source}_2027"
                province = "TP. Hồ Chí Minh" if rng.random() < 0.62 else EXTERNAL_PROVINCES[int(rng.integers(0, len(EXTERNAL_PROVINCES)))][0]
                district = HCM_DISTRICTS[0] if province == "TP. Hồ Chí Minh" else "Trung tâm"
                is_returning_buyer = False

            # SCM: Device depends on UTM channel (community_seed/zalo_referral -> higher mobile)
            p_mobile = 0.78 if utm_source in ("community_seed", "zalo_referral", "frame_qr") else 0.60
            r_dev = rng.random()
            device_type = "mobile" if r_dev < p_mobile else ("desktop" if r_dev < p_mobile + 0.33 else "tablet")
            low_end_mobile = bool(device_type == "mobile" and rng.random() < 0.38)

            # Sticky visitor-level experiment assignment (by anonymous_user_id)
            exp_id: str | None = None
            variant: str | None = None
            if exp1_start <= cur_date <= exp1_end:
                exp_id = "exp_visualizer_cta_v1"
                v_key = (exp_id, anon_user_id)
                if v_key not in visitor_exp_variant:
                    if cur_date <= exp1_bug_end:
                        # Trap 1: 3-day initial variant allocation skew (~65% control / 35% treatment)
                        visitor_exp_variant[v_key] = "control" if rng.random() < 0.65 else "treatment"
                    else:
                        visitor_exp_variant[v_key] = deterministic_bucket(anon_user_id, exp_id)
                variant = visitor_exp_variant[v_key]
            elif exp2_start <= cur_date <= exp2_end:
                exp_id = "exp_prepaid_freeship_copy_v1"
                v_key = (exp_id, anon_user_id)
                if v_key not in visitor_exp_variant:
                    visitor_exp_variant[v_key] = deterministic_bucket(anon_user_id, exp_id)
                variant = visitor_exp_variant[v_key]

            # Service & Product selection coupled with season & UTM
            if utm_source == "b2b_direct" or rng.random() < 0.04:
                service_type = "b2b_bulk"
                prod_id = 7
            else:
                r_srv = rng.random()
                if r_srv < 0.50:
                    service_type = "catalog"
                    if season == "Cận Tết (Cao điểm Quà tặng)":
                        prod_id = int(rng.choice([1, 2, 3, 4, 8, 9], p=[0.28, 0.28, 0.16, 0.18, 0.05, 0.05]))
                    elif season == "Mùa Khai Trương / Sự Kiện":
                        prod_id = int(rng.choice([1, 2, 3, 4, 8, 9], p=[0.20, 0.42, 0.14, 0.14, 0.05, 0.05]))
                    else:
                        prod_id = int(rng.choice([1, 2, 3, 4, 8, 9], p=[0.25, 0.25, 0.22, 0.18, 0.05, 0.05]))
                elif r_srv < 0.80:
                    service_type = "custom_text"
                    prod_id = 5
                else:
                    service_type = "blindbox_reading"
                    prod_id = 6

            # Pick intended size (L/XL more frequent for Khai trương / Tân gia / B2B)
            if prod_id in (8, 9):
                intended_size = "ITEM"
            elif prod_id == 7:
                intended_size = "CUSTOM"
            elif prod_id == 5 and rng.random() < 0.07:
                intended_size = "CUSTOM"
            else:
                intended_size = str(rng.choice(["S", "M", "L", "XL", "LIEN_GIAY", "TRUC_BOI"], p=[0.18, 0.34, 0.24, 0.11, 0.07, 0.06]))

            # Trap 2: LCP speed + Bounce Rate guardrail on exp_visualizer_cta_v1
            base_lcp = 2120.0 if low_end_mobile else (1650.0 if device_type == "mobile" else 1180.0)
            if exp_id == "exp_visualizer_cta_v1" and variant == "treatment":
                if low_end_mobile:
                    base_lcp += 630.0
                elif device_type == "mobile":
                    base_lcp += 210.0
                else:
                    base_lcp += 70.0
            lcp_ms = int(max(650.0, rng.normal(base_lcp, 220.0)))

            bounce_prob = 0.24 + (0.04 if low_end_mobile else 0.0)
            if exp_id == "exp_visualizer_cta_v1" and variant == "treatment" and low_end_mobile:
                bounce_prob += 0.055  # Guardrail degradation on low-end mobile!
            bounced = bool(rng.random() < bounce_prob)

            # Session timestamp
            hour = int(rng.choice(range(24), p=[
                0.015, 0.01, 0.005, 0.005, 0.005, 0.01, 0.02, 0.035, 0.055, 0.07, 0.075, 0.065,
                0.06, 0.065, 0.07, 0.065, 0.06, 0.055, 0.055, 0.06, 0.065, 0.045, 0.02, 0.01
            ]))
            minute = int(rng.integers(0, 60))
            sec = int(rng.integers(0, 60))
            sess_ts = datetime(cur_date.year, cur_date.month, cur_date.day, hour, minute, sec, tzinfo=VN_TZ)

            if cust_id is not None and customers_rows[cust_id - 1]["first_seen_at"] is None:
                customers_rows[cust_id - 1]["first_seen_at"] = sess_ts

            ref_domain = None if utm_source in (None, "direct") else f"{utm_source}.example"
            base_props = {"lcp_ms": lcp_ms, "low_end_mobile": low_end_mobile, "bounced": bounced}

            def push_event(ev_name: str, delta_sec: int, viz_mode: str | None = None, extra_props: dict | None = None) -> None:
                nonlocal event_id
                props = dict(base_props)
                if extra_props:
                    props.update(extra_props)
                events_rows.append({
                    "id": event_id,
                    "event_uuid": str(uuid.UUID(int=event_id)),
                    "session_id": session_id,
                    "anonymous_user_id": anon_user_id,
                    "event_ts": sess_ts + timedelta(seconds=delta_sec),
                    "event_name": ev_name,
                    "product_id": prod_id if ev_name != "page_view" else None,
                    "service_type": service_type if ev_name != "page_view" else None,
                    "visualizer_mode": viz_mode,
                    "experiment_id": exp_id,
                    "variant": variant,
                    "device_type": device_type,
                    "referrer_domain": ref_domain,
                    "utm_source": utm_source,
                    "utm_medium": utm_medium,
                    "utm_campaign": utm_campaign,
                    "properties": json.dumps(props, ensure_ascii=False),
                })
                event_id += 1

            push_event("page_view", 0)
            if bounced:
                continue

            push_event("product_view", 18)

            # B2B consultation CTA branch
            if service_type == "b2b_bulk":
                if rng.random() < 0.34:
                    push_event("cta_b2b_consult_click", 45)
                if rng.random() > 0.25:
                    continue

            # Configurator step
            p_config = 0.56 if (exp_id == "exp_visualizer_cta_v1" and variant == "treatment") else 0.50
            if rng.random() > p_config:
                continue
            push_event("configurator_step", 42)

            # Room Visualizer usage (coupled with exp1 & product size)
            p_viz = 0.36
            if intended_size in ("L", "XL"):
                p_viz += 0.14
            if exp_id == "exp_visualizer_cta_v1" and variant == "treatment":
                p_viz += 0.18
            viz_mode_used = "none"
            if prod_id not in (8, 9) and rng.random() < p_viz:
                viz_mode_used = "user_wall_photo" if rng.random() < 0.68 else "preset_wall"
                push_event("room_visualizer_used", 78, viz_mode=viz_mode_used)

            # Add to cart & begin checkout
            p_cart = 0.38
            if viz_mode_used == "user_wall_photo":
                p_cart += 0.16
            elif viz_mode_used == "preset_wall":
                p_cart += 0.06
            if is_returning_visitor:
                p_cart += 0.08
            if exp_id == "exp_visualizer_cta_v1" and variant == "treatment":
                if intended_size in ("L", "XL") and not low_end_mobile:
                    p_cart += 0.055
                elif low_end_mobile:
                    p_cart -= 0.025
            if rng.random() > p_cart:
                continue

            push_event("add_to_cart", 115, viz_mode=None if viz_mode_used == "none" else viz_mode_used)
            push_event("begin_checkout", 145, viz_mode=None if viz_mode_used == "none" else viz_mode_used)

            # Checkout -> Order conversion (coupled with exp2 HTE — opposite subgroup effects!)
            p_order = 0.39
            if viz_mode_used == "user_wall_photo":
                p_order += 0.10
            if is_returning_buyer or is_returning_visitor:
                p_order += 0.06
            if exp_id == "exp_prepaid_freeship_copy_v1" and variant == "treatment":
                # Trap 3: Returning visitors trust 100%-prepaid freeship copy (+8.5pp),
                # whereas First-time buyers hesitate (-8.5pp), creating clear HTE!
                if is_returning_buyer or is_returning_visitor:
                    p_order += 0.085
                else:
                    p_order -= 0.085
            if exp_id == "exp_visualizer_cta_v1" and variant == "treatment":
                if intended_size in ("L", "XL") and not low_end_mobile:
                    p_order += 0.06
                elif low_end_mobile:
                    p_order -= 0.03

            if rng.random() > np.clip(p_order, 0.05, 0.90):
                continue

            # Place order (ensure valid customer_id; reuse cust pool if anonymous converted)
            if cust_id is None:
                cust_id = int(rng.integers(1, n_customers + 1))
                cust = customers_rows[cust_id - 1]
                if cust["first_seen_at"] is None:
                    cust["first_seen_at"] = sess_ts
                province = cust["province"]
                district = cust["district"]
                is_returning_buyer = customer_order_history.get(cust_id, 0) > 0

            customer_order_history[cust_id] = customer_order_history.get(cust_id, 0) + 1
            order_ts = sess_ts + timedelta(seconds=210)
            push_event("order_placed", 210, viz_mode=None if viz_mode_used == "none" else viz_mode_used)

            # Pick variant matching (prod_id, intended_size) and respect external shipping rules
            candidates = var_by_prod_size[(prod_id, intended_size)]
            chosen_var = candidates[int(rng.integers(0, len(candidates)))]
            is_hcm = (province == "TP. Hồ Chí Minh")
            if not is_hcm and not chosen_var["allow_external_shipping"]:
                # HCM-only items (Khac / Lien giay) stay in HCM or upgrade to framed M if prod supports frames
                if prod_id in (8, 9) or rng.random() < 0.65:
                    province = "TP. Hồ Chí Minh"
                    district = str(rng.choice(HCM_DISTRICTS))
                    is_hcm = True
                else:
                    chosen_var = var_by_prod_size[(prod_id, "M")][0]

            # Trap 4: B2B Bulk outliers (10-28 frames)
            if service_type == "b2b_bulk":
                qty = int(rng.integers(8, 28))
                unit_price = int(rng.choice([450000, 650000, 850000]))
                gross = qty * unit_price
                is_custom_size = True
            elif chosen_var["size_code"] == "CUSTOM":
                qty = 1
                unit_price = int(rng.choice([650000, 900000, 1250000]))
                gross = unit_price
                is_custom_size = True
            else:
                qty = int(rng.choice([1, 1, 1, 2], p=[0.82, 0.08, 0.05, 0.05]))
                unit_price = int(chosen_var["selling_price_vnd"])
                gross = qty * unit_price
                is_custom_size = False

            referral_code = f"REF{rng.integers(100, 999)}" if (utm_source == "frame_qr" or rng.random() < 0.06) else None
            discount = 50000 if (referral_code and gross >= 500000) else 0
            net_rev = max(0, gross - discount)

            # Payment method selection (coupled with Trap 3 exp2 & shipping_zone)
            shipping_zone = "hcm_internal" if is_hcm else "external_3pl"
            if service_type == "b2b_bulk":
                payment_method = "b2b_invoice_transfer"
            elif service_type == "catalog":
                if shipping_zone == "external_3pl":
                    p_prepaid = 0.42
                    if exp_id == "exp_prepaid_freeship_copy_v1" and variant == "treatment":
                        p_prepaid = 0.61
                    payment_method = "prepaid_100" if rng.random() < p_prepaid else "cod_100"
                else:
                    payment_method = "prepaid_100" if rng.random() < 0.35 else "cod_100"
            else:
                # custom_text / blindbox_reading require >=30% deposit
                p_prepaid = 0.33
                if shipping_zone == "external_3pl":
                    p_prepaid = 0.35
                    if exp_id == "exp_prepaid_freeship_copy_v1" and variant == "treatment":
                        p_prepaid = 0.56
                payment_method = "prepaid_100" if rng.random() < p_prepaid else "deposit_30_cod"

            # Shipping fee rules
            if shipping_zone == "hcm_internal":
                shipping_fee = 0 if net_rev >= 200000 else 30000
            else:
                shipping_fee = 0 if payment_method == "prepaid_100" else int(rng.choice([35000, 45000, 55000]))

            deposit_req = net_rev if payment_method == "prepaid_100" else (int(round(net_rev * 0.30)) if payment_method in ("deposit_30_cod", "b2b_invoice_transfer") else 0)

            # Lifecycle progression & Trap 4 SLA Domino Cascade
            requires_prod = (service_type != "catalog")
            if requires_prod:
                monthly_prod_counts[month_key] += 1
            cur_load_ratio = monthly_prod_counts[month_key] / float(SANDBOX_CAPACITY_CAP)

            # Cancellation / QR Expiration / COD Refusal probabilities
            is_qr_expired = False
            is_cod_refused = False
            is_cancelled_pre = False
            is_returned = False

            if payment_method in ("prepaid_100", "deposit_30_cod") and rng.random() < 0.085:
                is_qr_expired = True
            elif is_custom_size and rng.random() < 0.06:
                is_cancelled_pre = True
            elif payment_method in ("cod_100", "deposit_30_cod"):
                base_refusal = 0.095 if (shipping_zone == "external_3pl" and payment_method == "cod_100") else (0.045 if shipping_zone == "external_3pl" else 0.025)
                if exp_id == "exp_prepaid_freeship_copy_v1" and variant == "treatment" and shipping_zone == "external_3pl":
                    base_refusal *= 0.65
                if rng.random() < base_refusal:
                    is_cod_refused = True
            elif rng.random() < 0.012:
                is_returned = True

            # Stage timestamps
            t_confirm = order_ts + timedelta(hours=float(rng.uniform(0.3, 3.0)))
            if is_custom_size:
                t_confirm = order_ts + timedelta(hours=float(rng.uniform(2.0, 14.0)))
            t_deposit = t_confirm + timedelta(hours=float(rng.uniform(0.2, 4.0))) if deposit_req > 0 else None

            # Capacity stress factor (Trap 4: exceeds 75-80% warning or Cận Tết surge -> queue slowdown)
            stress_mult = 1.0
            if requires_prod and (cur_load_ratio > 0.75 or season == "Cận Tết (Cao điểm Quà tặng)"):
                load_excess = max(0.24, cur_load_ratio - 0.65)
                stress_mult = 1.0 + 3.8 * load_excess

            if service_type == "catalog":
                write_hrs = None
                frame_hrs = None
                ship_prep_hrs = float(rng.uniform(4.0, 18.0))
                transit_hrs = float(rng.uniform(4.0, 20.0)) if is_hcm else float(rng.uniform(28.0, 66.0))
            else:
                write_hrs = float(rng.uniform(14.0, 34.0)) * stress_mult
                frame_hrs = float(rng.uniform(12.0, 26.0)) * stress_mult
                ship_prep_hrs = float(rng.uniform(3.0, 10.0))
                transit_hrs = float(rng.uniform(4.0, 18.0)) if is_hcm else float(rng.uniform(24.0, 56.0))

            # Blindbox photo + consent
            has_blindbox_photo = bool(service_type == "blindbox_reading" and not is_qr_expired and not is_cancelled_pre)
            bb_photo_key = f"private/blindbox/{cur_date.year}/{order_id}.jpg" if has_blindbox_photo else None
            consent_ts = order_ts - timedelta(seconds=20) if has_blindbox_photo else None
            policy_ts = order_ts - timedelta(seconds=5)

            checkout_mode = "auto_vietqr"
            order_code = f"TP-{cur_date.strftime('%y%m%d')}-{order_id:05d}"

            # Build logs and terminal status
            def add_log(f_st: str | None, t_st: str, ts_val: datetime, uid: int = 2) -> None:
                nonlocal status_log_id
                status_logs_rows.append({
                    "id": status_log_id,
                    "order_id": order_id,
                    "from_status": f_st,
                    "to_status": t_st,
                    "changed_at": ts_val,
                    "updated_by_user_id": uid,
                    "note": None,
                })
                status_log_id += 1

            add_log(None, "pending_consultation" if is_custom_size else "confirmed_awaiting_payment", order_ts, 2)
            if is_custom_size and not is_cancelled_pre:
                add_log("pending_consultation", "confirmed_awaiting_payment", t_confirm, 1)

            deposit_paid_vnd = 0
            cod_amount_vnd = 0
            refund_amount_vnd = 0
            cancel_reason = None
            dispute_flag = False
            delivered_at = None
            process_video_key = None
            delivery_proof_key = None
            bb_deleted_at = None

            if is_qr_expired:
                final_status = "cancelled"
                cancel_reason = "qr_deposit_expired"
                add_log("confirmed_awaiting_payment", "cancelled", t_confirm + timedelta(hours=24), 2)
                payments_rows.append({
                    "id": payment_id, "order_id": order_id, "provider": "sepay",
                    "payment_stage": "full_prepaid" if payment_method == "prepaid_100" else "deposit",
                    "amount_vnd": deposit_req, "status": "expired",
                    "provider_tx_id": f"TX-EXP-{order_id}", "qr_expires_at": t_confirm + timedelta(hours=24),
                    "paid_at": None, "raw_webhook_verified": True,
                })
                payment_id += 1
                customers_rows[cust_id - 1]["cancel_count"] += 1
            elif is_cancelled_pre:
                final_status = "cancelled"
                cancel_reason = "consultation_no_response"
                add_log("pending_consultation", "cancelled", order_ts + timedelta(hours=36), 2)
                customers_rows[cust_id - 1]["cancel_count"] += 1
            else:
                # Payment stage
                prev_st = "confirmed_awaiting_payment"
                anchor_ts = t_confirm
                if deposit_req > 0 and t_deposit is not None:
                    deposit_paid_vnd = deposit_req
                    add_log(prev_st, "deposit_paid", t_deposit, 2)
                    prev_st = "deposit_paid"
                    anchor_ts = t_deposit
                    tx_id = f"MB-SEPAY-{order_id:06d}"
                    payments_rows.append({
                        "id": payment_id, "order_id": order_id, "provider": "sepay",
                        "payment_stage": "full_prepaid" if payment_method == "prepaid_100" else "deposit",
                        "amount_vnd": deposit_paid_vnd, "status": "paid",
                        "provider_tx_id": tx_id, "qr_expires_at": t_confirm + timedelta(hours=24),
                        "paid_at": t_deposit, "raw_webhook_verified": True,
                    })
                    payment_id += 1
                    # Trap 4: Webhook audit log + stochastic retry (Seed 2027 realized 31/2,162 = 1.43% duplicates)
                    webhook_audit_rows.append({
                        "id": webhook_id, "provider_tx_id": tx_id, "order_id": order_id,
                        "attempt_no": 1, "received_at": t_deposit.isoformat(),
                        "status": "accepted", "amount_vnd": deposit_paid_vnd,
                    })
                    webhook_id += 1
                    if rng.random() < 0.018:
                        webhook_audit_rows.append({
                            "id": webhook_id, "provider_tx_id": tx_id, "order_id": order_id,
                            "attempt_no": 2, "received_at": (t_deposit + timedelta(seconds=42)).isoformat(),
                            "status": "duplicate_blocked_unique_constraint", "amount_vnd": deposit_paid_vnd,
                        })
                        webhook_id += 1

                cod_amount_vnd = max(0, net_rev - deposit_paid_vnd)

                # Production stages ONLY if service_type != 'catalog'
                if service_type == "catalog":
                    t_rts = anchor_ts + timedelta(hours=ship_prep_hrs)
                    add_log(prev_st, "ready_to_ship", t_rts, 2)
                    prev_st = "ready_to_ship"
                    anchor_ts = t_rts
                else:
                    t_write = anchor_ts + timedelta(hours=1.5)
                    add_log(prev_st, "writing_started", t_write, 1)
                    prev_st = "writing_started"
                    anchor_ts = t_write + timedelta(hours=write_hrs)
                    if service_type == "blindbox_reading":
                        process_video_key = f"videos/blindbox/{cur_date.year}/{order_id}.mp4"
                        add_log(prev_st, "video_uploaded", anchor_ts, 3)
                        prev_st = "video_uploaded"
                        anchor_ts = anchor_ts + timedelta(hours=frame_hrs * 0.4)
                    t_frame = anchor_ts + timedelta(hours=frame_hrs * 0.6)
                    add_log(prev_st, "framed", t_frame, 2)
                    t_rts = t_frame + timedelta(hours=ship_prep_hrs)
                    add_log("framed", "ready_to_ship", t_rts, 3)
                    prev_st = "ready_to_ship"
                    anchor_ts = t_rts

                t_ship = anchor_ts + timedelta(hours=float(rng.uniform(1.0, 5.0)))
                add_log(prev_st, "shipped", t_ship, 2)
                t_deliv = t_ship + timedelta(hours=transit_hrs)

                if is_cod_refused:
                    final_status = "cod_refused"
                    cancel_reason = "cod_refused"
                    add_log("shipped", "cod_refused", t_deliv, 3)
                    customers_rows[cust_id - 1]["cod_refusal_count"] += 1
                    dispute_flag = True
                elif is_returned:
                    final_status = "returned"
                    cancel_reason = "shipping_damaged"
                    dispute_flag = True
                    refund_amount_vnd = net_rev if payment_method == "prepaid_100" else deposit_paid_vnd
                    add_log("shipped", "delivered", t_deliv, 2)
                    add_log("delivered", "returned", t_deliv + timedelta(hours=12), 2)
                    delivered_at = t_deliv
                    payments_rows.append({
                        "id": payment_id, "order_id": order_id, "provider": "manual_mb_bank",
                        "payment_stage": "refund", "amount_vnd": refund_amount_vnd,
                        "status": "refunded", "provider_tx_id": f"RF-{order_id:06d}",
                        "qr_expires_at": None, "paid_at": t_deliv + timedelta(hours=24),
                        "raw_webhook_verified": True,
                    })
                    payment_id += 1
                else:
                    final_status = "delivered"
                    delivered_at = t_deliv
                    delivery_proof_key = f"proofs/{cur_date.year}/{order_id}.jpg"
                    add_log("shipped", "delivered", t_deliv, 3)
                    if cod_amount_vnd > 0:
                        payments_rows.append({
                            "id": payment_id, "order_id": order_id, "provider": "cod_cash",
                            "payment_stage": "cod_collected", "amount_vnd": cod_amount_vnd,
                            "status": "paid", "provider_tx_id": f"COD-{order_id:06d}",
                            "qr_expires_at": None, "paid_at": t_deliv,
                            "raw_webhook_verified": True,
                        })
                        payment_id += 1
                    if service_type == "blindbox_reading" and rng.random() < 0.022:
                        dispute_flag = True

                # Blind-box 2-layer PII deletion audit
                if has_blindbox_photo and delivered_at is not None:
                    ret_days = int(rng.integers(15, 31))
                    bb_deleted_at = delivered_at + timedelta(days=ret_days)
                    pii_cleanup_rows.append({
                        "id": cleanup_id,
                        "order_id_hash": hash_order_id(order_id),
                        "cleanup_layer": "app_cron_15_30d",
                        "retention_days": ret_days,
                        "deleted_at": bb_deleted_at,
                        "status": "deleted",
                        "error_message": None,
                    })
                    cleanup_id += 1

            sla_due = (t_deposit or t_confirm) + timedelta(hours=SLA_TARGET_HOURS)
            orders_rows.append({
                "id": order_id,
                "order_code": order_code,
                "tracking_token": str(uuid.UUID(int=1000000 + order_id)),
                "customer_id": cust_id,
                "service_type": service_type,
                "is_custom_size": is_custom_size,
                "order_status": final_status,
                "payment_method": payment_method,
                "checkout_mode": checkout_mode,
                "shipping_zone": shipping_zone,
                "shipping_province": province,
                "shipping_district": district,
                "shipping_address_detail": cust["address_detail"],
                "gross_amount_vnd": gross,
                "discount_amount_vnd": discount,
                "shipping_fee_charged_vnd": shipping_fee,
                "deposit_required_vnd": deposit_req,
                "deposit_paid_vnd": deposit_paid_vnd,
                "cod_amount_vnd": cod_amount_vnd,
                "refund_amount_vnd": refund_amount_vnd,
                "custom_text_request": str(rng.choice(CUSTOM_TEXT_SAMPLES)) if service_type == "custom_text" else None,
                "blindbox_brief_json": json.dumps({"trait": str(rng.choice(BLINDBOX_TRAITS))}, ensure_ascii=False) if service_type == "blindbox_reading" else None,
                "blindbox_photo_object_key": None if bb_deleted_at is not None else bb_photo_key,
                "consent_timestamp": consent_ts,
                "consent_policy_version": "v1.0-pdpl-2026" if consent_ts else None,
                "policy_accepted_at": policy_ts,
                "blindbox_photo_deleted_at": bb_deleted_at,
                "process_video_object_key": process_video_key,
                "delivery_proof_object_key": delivery_proof_key,
                "room_visualizer_used": (viz_mode_used != "none"),
                "visualizer_mode": viz_mode_used,
                "experiment_id": exp_id,
                "variant": variant,
                "utm_source": utm_source,
                "utm_medium": utm_medium,
                "utm_campaign": utm_campaign,
                "referral_code": referral_code,
                "confirmed_at": t_confirm,
                "confirmed_by_user_id": 2,
                "sla_due_at": sla_due,
                "delivered_at": delivered_at,
                "cancel_reason": cancel_reason,
                "dispute_flag": dispute_flag,
                "consultation_notes": None,
                "created_at": order_ts,
                "updated_at": delivered_at or t_confirm,
            })

            order_items_rows.append({
                "id": order_item_id,
                "order_id": order_id,
                "product_id": prod_id,
                "product_variant_id": int(chosen_var["id"]),
                "quantity": qty,
                "unit_price_vnd": unit_price,
                "item_service_type": service_type,
                "orientation": "vertical" if service_type != "catalog" else None,
                "ink_color": "default_red_main_black_sub",
                "custom_text_content": str(rng.choice(CUSTOM_TEXT_SAMPLES)) if service_type == "custom_text" else None,
                "dedication_note": "Chúc mừng khai trương" if rng.random() < 0.2 else None,
                "custom_width_cm": 60.0 if is_custom_size else None,
                "custom_height_cm": 90.0 if is_custom_size else None,
                "custom_frame_style": "double_frame" if is_custom_size else None,
                "custom_frame_color": "vang" if is_custom_size else None,
                "custom_material": "giay_xuyen_chi" if is_custom_size else None,
                "created_at": order_ts,
            })
            order_item_id += 1
            order_id += 1

        cur_date += timedelta(days=1)

    # Fill remaining customers' first_seen_at if any customer never converted
    default_seen = datetime(2027, 1, 15, 10, 0, tzinfo=VN_TZ)
    for c in customers_rows:
        if c["first_seen_at"] is None:
            c["first_seen_at"] = default_seen

    # Marketing spend (18 months across channels)
    spend_rows = []
    spend_id = 1
    m_cur = date(2027, 1, 1)
    while m_cur <= date(2028, 6, 1):
        spend_items = [
            ("frame_qr", "referral", "qr_sticker_batch", "qr_sticker_print", 650000),
            ("zalo_referral", "referral", "referral_voucher", "referral_reward", 1200000),
            ("community_seed", "social", "decor_groups_seed", "seeding_ctv", 2400000),
            ("google_organic", "organic", "seo_content_hcm", "other", 1500000),
            ("b2b_direct", "direct", "b2b_sample_kit", "packaging_promo", 1800000),
        ]
        for utm_s, utm_m, camp, cat, amt in spend_items:
            spend_rows.append({
                "id": spend_id,
                "spend_date": m_cur.isoformat(),
                "channel_utm_source": utm_s,
                "channel_utm_medium": utm_m,
                "campaign_name": camp,
                "spend_category": cat,
                "amount_vnd": int(amt * rng.uniform(0.9, 1.15)),
                "note": "Sandbox monthly marketing allocation",
                "created_by_user_id": 1,
            })
            spend_id += 1
        # advance 1 month
        m_cur = date(m_cur.year + (1 if m_cur.month == 12 else 0), 1 if m_cur.month == 12 else m_cur.month + 1, 1)

    return {
        "store_settings": pd.DataFrame([{
            "id": 1,
            "brand_name": "Phòng tranh thư pháp Thiên Phú",
            "monthly_capacity_cap": SANDBOX_CAPACITY_CAP,
            "capacity_warning_threshold": SANDBOX_WARNING_THRESHOLD,
            "hcm_freeship_threshold_vnd": 200000,
            "hcm_flat_shipping_fee_vnd": 30000,
            "deposit_rate_pct": 30,
            "sla_min_days": 2,
            "sla_max_days": 4,
            "sla_target_hours": SLA_TARGET_HOURS,
            "blindbox_photo_retention_days": 30,
            "r2_lifecycle_failsafe_days": 60,
        }]),
        "admin_users": df_admin_users,
        "products": df_products,
        "product_variants": df_variants,
        "dim_date": df_dim_date,
        "customers": pd.DataFrame(customers_rows),
        "orders": pd.DataFrame(orders_rows),
        "order_items": pd.DataFrame(order_items_rows),
        "order_status_logs": pd.DataFrame(status_logs_rows),
        "payments": pd.DataFrame(payments_rows),
        "marketing_spend": pd.DataFrame(spend_rows),
        "web_events": pd.DataFrame(events_rows),
        "pii_cleanup_logs": pd.DataFrame(pii_cleanup_rows),
        "webhook_audit_events": pd.DataFrame(webhook_audit_rows),
    }


def _fmt_iso(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    for col in out.columns:
        if pd.api.types.is_datetime64_any_dtype(out[col]):
            out[col] = out[col].apply(lambda x: x.isoformat() if pd.notna(x) else None)
    return out


def export_csv_and_pg_loader(tables: dict[str, pd.DataFrame]) -> None:
    CSV_DIR.mkdir(parents=True, exist_ok=True)
    for name, df in tables.items():
        _fmt_iso(df).to_csv(CSV_DIR / f"{name}.csv", index=False)

    loader_sql = """-- ============================================================================
-- load_generated.sql (PostgreSQL 16 Sandbox Bulk Loader)
-- Loads simulated e-commerce sandbox CSVs (Seed 2027) cleanly into tables created by 01..02
-- using OVERRIDING SYSTEM VALUE + Power-Scaling 5x (cap=120, warn=96).
-- ============================================================================

BEGIN;

-- Apply Sandbox Power-Scaling 5x without altering 02_seed_catalog_v1.sql
UPDATE public.store_settings
SET monthly_capacity_cap = 120,
    capacity_warning_threshold = 96
WHERE id = 1;

-- Clear any prior sandbox run
TRUNCATE TABLE
  public.pii_cleanup_logs,
  public.web_events,
  public.marketing_spend,
  public.payments,
  public.order_status_logs,
  public.order_items,
  public.orders,
  public.customers,
  public.admin_users
RESTART IDENTITY CASCADE;

CREATE TEMP TABLE stg_admin_users (LIKE public.admin_users INCLUDING ALL);
\\copy stg_admin_users (id, auth_user_id, email, full_name, role, is_active, mfa_enabled) FROM '/data/generated/admin_users.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.admin_users (id, auth_user_id, email, full_name, role, is_active, mfa_enabled)
OVERRIDING SYSTEM VALUE
SELECT id, auth_user_id::uuid, email, full_name, role, is_active, mfa_enabled FROM stg_admin_users;

CREATE TEMP TABLE stg_customers (LIKE public.customers INCLUDING ALL);
\\copy stg_customers (id, phone_normalized, full_name, email, province, district, address_detail, first_seen_at, first_utm_source, first_utm_medium, first_utm_campaign, cancel_count, cod_refusal_count) FROM '/data/generated/customers.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.customers (id, phone_normalized, full_name, email, province, district, address_detail, first_seen_at, first_utm_source, first_utm_medium, first_utm_campaign, cancel_count, cod_refusal_count)
OVERRIDING SYSTEM VALUE
SELECT id, phone_normalized, full_name, email, province, district, address_detail, first_seen_at, first_utm_source, first_utm_medium, first_utm_campaign, cancel_count, cod_refusal_count FROM stg_customers;

CREATE TEMP TABLE stg_orders (
  id bigint, order_code text, tracking_token uuid, customer_id bigint, service_type text,
  is_custom_size boolean, order_status text, payment_method text, checkout_mode text,
  shipping_zone text, shipping_province text, shipping_district text, shipping_address_detail text,
  gross_amount_vnd bigint, discount_amount_vnd bigint, shipping_fee_charged_vnd bigint,
  deposit_required_vnd bigint, deposit_paid_vnd bigint, cod_amount_vnd bigint, refund_amount_vnd bigint,
  custom_text_request text, blindbox_brief_json jsonb, blindbox_photo_object_key text,
  consent_timestamp timestamptz, consent_policy_version text, policy_accepted_at timestamptz,
  blindbox_photo_deleted_at timestamptz, process_video_object_key text, delivery_proof_object_key text,
  room_visualizer_used boolean, visualizer_mode text, experiment_id text, variant text,
  utm_source text, utm_medium text, utm_campaign text, referral_code text,
  confirmed_at timestamptz, confirmed_by_user_id bigint, sla_due_at timestamptz,
  delivered_at timestamptz, cancel_reason text, dispute_flag boolean, consultation_notes text,
  created_at timestamptz, updated_at timestamptz
);
\\copy stg_orders FROM '/data/generated/orders.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.orders (
  id, order_code, tracking_token, customer_id, service_type,
  is_custom_size, order_status, payment_method, checkout_mode,
  shipping_zone, shipping_province, shipping_district, shipping_address_detail,
  gross_amount_vnd, discount_amount_vnd, shipping_fee_charged_vnd,
  deposit_required_vnd, deposit_paid_vnd, cod_amount_vnd, refund_amount_vnd,
  custom_text_request, blindbox_brief_json, blindbox_photo_object_key,
  consent_timestamp, consent_policy_version, policy_accepted_at,
  blindbox_photo_deleted_at, process_video_object_key, delivery_proof_object_key,
  room_visualizer_used, visualizer_mode, experiment_id, variant,
  utm_source, utm_medium, utm_campaign, referral_code,
  confirmed_at, confirmed_by_user_id, sla_due_at,
  delivered_at, cancel_reason, dispute_flag, consultation_notes,
  created_at, updated_at
) OVERRIDING SYSTEM VALUE
SELECT * FROM stg_orders;

CREATE TEMP TABLE stg_order_items (
  id bigint, order_id bigint, product_id bigint, product_variant_id bigint, quantity integer,
  unit_price_vnd bigint, item_service_type text, orientation text, ink_color text,
  custom_text_content text, dedication_note text, custom_width_cm numeric(6,2),
  custom_height_cm numeric(6,2), custom_frame_style text, custom_frame_color text,
  custom_material text, created_at timestamptz
);
\\copy stg_order_items FROM '/data/generated/order_items.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.order_items (
  id, order_id, product_id, product_variant_id, quantity,
  unit_price_vnd, item_service_type, orientation, ink_color,
  custom_text_content, dedication_note, custom_width_cm,
  custom_height_cm, custom_frame_style, custom_frame_color,
  custom_material, created_at
) OVERRIDING SYSTEM VALUE
SELECT * FROM stg_order_items;

CREATE TEMP TABLE stg_order_status_logs (
  id bigint, order_id bigint, from_status text, to_status text,
  changed_at timestamptz, updated_by_user_id bigint, note text
);
\\copy stg_order_status_logs FROM '/data/generated/order_status_logs.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.order_status_logs (id, order_id, from_status, to_status, changed_at, updated_by_user_id, note)
OVERRIDING SYSTEM VALUE
SELECT * FROM stg_order_status_logs;

CREATE TEMP TABLE stg_payments (
  id bigint, order_id bigint, provider text, payment_stage text,
  amount_vnd bigint, status text, provider_tx_id text, qr_expires_at timestamptz,
  paid_at timestamptz, raw_webhook_verified boolean
);
\\copy stg_payments FROM '/data/generated/payments.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.payments (id, order_id, provider, payment_stage, amount_vnd, status, provider_tx_id, qr_expires_at, paid_at, raw_webhook_verified)
OVERRIDING SYSTEM VALUE
SELECT * FROM stg_payments;

CREATE TEMP TABLE stg_marketing_spend (
  id bigint, spend_date date, channel_utm_source text, channel_utm_medium text,
  campaign_name text, spend_category text, amount_vnd bigint, note text, created_by_user_id bigint
);
\\copy stg_marketing_spend FROM '/data/generated/marketing_spend.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.marketing_spend (id, spend_date, channel_utm_source, channel_utm_medium, campaign_name, spend_category, amount_vnd, note, created_by_user_id)
OVERRIDING SYSTEM VALUE
SELECT * FROM stg_marketing_spend;

CREATE TEMP TABLE stg_web_events (
  id bigint, event_uuid uuid, session_id text, anonymous_user_id text, event_ts timestamptz,
  event_name text, product_id bigint, service_type text, visualizer_mode text,
  experiment_id text, variant text, device_type text, referrer_domain text,
  utm_source text, utm_medium text, utm_campaign text, properties jsonb
);
\\copy stg_web_events FROM '/data/generated/web_events.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.web_events (
  id, event_uuid, session_id, anonymous_user_id, event_ts,
  event_name, product_id, service_type, visualizer_mode,
  experiment_id, variant, device_type, referrer_domain,
  utm_source, utm_medium, utm_campaign, properties
) OVERRIDING SYSTEM VALUE
SELECT * FROM stg_web_events;

CREATE TEMP TABLE stg_pii_cleanup_logs (
  id bigint, order_id_hash text, cleanup_layer text, retention_days smallint,
  deleted_at timestamptz, status text, error_message text
);
\\copy stg_pii_cleanup_logs FROM '/data/generated/pii_cleanup_logs.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.pii_cleanup_logs (id, order_id_hash, cleanup_layer, retention_days, deleted_at, status, error_message)
OVERRIDING SYSTEM VALUE
SELECT * FROM stg_pii_cleanup_logs;

SELECT setval(pg_get_serial_sequence('public.admin_users', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.admin_users));
SELECT setval(pg_get_serial_sequence('public.customers', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.customers));
SELECT setval(pg_get_serial_sequence('public.orders', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.orders));
SELECT setval(pg_get_serial_sequence('public.order_items', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.order_items));
SELECT setval(pg_get_serial_sequence('public.order_status_logs', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.order_status_logs));
SELECT setval(pg_get_serial_sequence('public.payments', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.payments));
SELECT setval(pg_get_serial_sequence('public.marketing_spend', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.marketing_spend));
SELECT setval(pg_get_serial_sequence('public.web_events', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.web_events));
SELECT setval(pg_get_serial_sequence('public.pii_cleanup_logs', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.pii_cleanup_logs));

COMMIT;
"""
    (DATA_DIR / "load_generated.sql").write_text(loader_sql, encoding="utf-8")


def build_sqlite_mirrors(tables: dict[str, pd.DataFrame]) -> None:
    # 1. OLTP Audit SQLite (for ETL cross-layer DQ reconciliation)
    oltp_db = DATA_DIR / "sandbox_oltp_audit.sqlite"
    if oltp_db.exists():
        oltp_db.unlink()
    with sqlite3.connect(oltp_db) as conn:
        for name, df in tables.items():
            _fmt_iso(df).to_sql(name, conn, index=False, if_exists="replace")

    # 2. Zero-PII Analytics SQLite Mirror (exclusively exposed to SQL Query Router & Experiments)
    ana_db = DATA_DIR / "sandbox_analytics.sqlite"
    if ana_db.exists():
        ana_db.unlink()

    df_cust = tables["customers"].copy()
    df_orders = tables["orders"].copy()
    df_items = tables["order_items"].copy()
    df_logs = tables["order_status_logs"].copy()
    df_events = tables["web_events"].copy()
    df_prod = tables["products"].copy()
    df_var = tables["product_variants"].copy()
    df_spend = tables["marketing_spend"].copy()
    df_date = tables["dim_date"].copy()

    # Build analytics_dim_customers_anon (0 PII)
    valid_ord = df_orders[~df_orders["order_status"].isin(["cancelled", "pending_consultation"])].copy()
    valid_ord["order_date"] = pd.to_datetime(valid_ord["created_at"]).dt.tz_convert(VN_TZ).dt.date.astype(str)
    first_ord = valid_ord.groupby("customer_id").agg(
        first_order_date=("order_date", "min"),
        total_valid_orders=("id", "count"),
    ).reset_index()
    dim_cust = df_cust.merge(first_ord, left_on="id", right_on="customer_id", how="left")
    dim_cust["customer_key"] = dim_cust["id"].apply(hash_customer_key)
    dim_cust["first_seen_date"] = pd.to_datetime(dim_cust["first_seen_at"]).dt.tz_convert(VN_TZ).dt.date.astype(str)
    dim_cust["total_valid_orders"] = dim_cust["total_valid_orders"].fillna(0).astype(int)
    dim_cust["is_repeat_customer"] = (dim_cust["total_valid_orders"] > 1).astype(int)
    dim_cust = dim_cust[[
        "customer_key", "first_seen_date", "first_order_date",
        "first_utm_source", "first_utm_medium", "first_utm_campaign",
        "province", "district", "total_valid_orders", "is_repeat_customer",
        "cancel_count", "cod_refusal_count",
    ]]

    # Build analytics_dim_products (Revenue-only)
    dim_prod = df_var.merge(df_prod, left_on="product_id", right_on="id", suffixes=("_v", "_p"))
    dim_prod["is_active"] = (dim_prod["is_active_v"] & dim_prod["is_active_p"]).astype(int)
    dim_prod = dim_prod.rename(columns={"id_v": "product_variant_id", "slug": "product_slug"})[[
        "product_variant_id", "sku", "product_id", "product_slug", "product_name",
        "service_type", "occasion_category", "size_code", "width_cm", "height_cm",
        "material", "frame_color", "frame_style", "is_framed",
        "allow_external_shipping", "selling_price_vnd", "stock_qty", "is_active",
    ]]

    # Build analytics_fact_orders (exact match to 03_analytics_star_schema.sql)
    logs_pivot = df_logs.assign(ts=pd.to_datetime(df_logs["changed_at"])).pivot_table(
        index="order_id", columns="to_status", values="ts", aggfunc="min"
    )
    items_agg = df_items.groupby("order_id").agg(
        total_items_qty=("quantity", "sum"),
        primary_product_id=("product_id", "min"),
        primary_variant_id=("product_variant_id", "min"),
    ).reset_index()

    fo = df_orders.merge(items_agg, left_on="id", right_on="order_id", how="left")
    fo = fo.merge(logs_pivot, left_on="id", right_index=True, how="left")
    fo_ts = pd.to_datetime(fo["created_at"])
    fo["order_ts"] = fo["created_at"].apply(lambda x: x.isoformat())
    fo["order_date_key"] = fo_ts.dt.tz_convert(VN_TZ).dt.strftime("%Y%m%d").astype(int)
    fo["customer_key"] = fo["customer_id"].apply(hash_customer_key)
    fo["requires_production"] = (fo["service_type"] != "catalog").astype(int)
    fo["net_revenue_vnd"] = np.maximum(0, fo["gross_amount_vnd"] - fo["discount_amount_vnd"])
    realized_mask = ~fo["order_status"].isin(["cancelled", "pending_consultation", "cod_refused", "returned"])
    fo["realized_revenue_vnd"] = np.where(realized_mask, np.maximum(0, fo["net_revenue_vnd"] - fo["refund_amount_vnd"]), 0)
    fo["has_pii_consent"] = fo["consent_timestamp"].notna().astype(int)
    fo["is_blindbox_photo_purged"] = (fo["blindbox_photo_object_key"].isna() & fo["blindbox_photo_deleted_at"].notna()).astype(int)
    fo["is_cod_refused"] = ((fo["order_status"] == "cod_refused") | (fo["cancel_reason"] == "cod_refused")).astype(int)
    fo["is_qr_deposit_expired"] = (fo["cancel_reason"] == "qr_deposit_expired").astype(int)

    t_confirm = pd.to_datetime(fo["confirmed_at"]).fillna(fo.get("confirmed_awaiting_payment"))
    t_dep = fo.get("deposit_paid")
    t_write = fo.get("writing_started")
    t_vid = fo.get("video_uploaded")
    t_frame = fo.get("framed")
    t_rts = fo.get("ready_to_ship")
    t_ship = fo.get("shipped")
    t_deliv = pd.to_datetime(fo["delivered_at"]).fillna(fo.get("delivered"))

    fo["hours_to_confirm"] = ((t_confirm - fo_ts).dt.total_seconds() / 3600.0).round(2)
    dep_anchor = t_confirm.fillna(fo_ts)
    fo["hours_to_deposit"] = ((t_dep - dep_anchor).dt.total_seconds() / 3600.0).round(2)
    write_end = t_vid.fillna(t_frame)
    fo["hours_to_write"] = np.where(fo["service_type"] == "catalog", np.nan, ((write_end - t_write).dt.total_seconds() / 3600.0).round(2))
    fo["hours_to_frame"] = np.where((fo["service_type"] == "catalog") | t_vid.isna(), np.nan, ((t_frame - t_vid).dt.total_seconds() / 3600.0).round(2))
    ship_anchor = t_rts.fillna(t_frame).fillna(t_dep).fillna(t_confirm).fillna(fo_ts)
    fo["hours_to_ship"] = ((t_ship - ship_anchor).dt.total_seconds() / 3600.0).round(2)
    deliv_anchor = t_dep.fillna(t_confirm).fillna(fo_ts)
    fo["hours_to_deliver"] = ((t_deliv - deliv_anchor).dt.total_seconds() / 3600.0).round(2)
    fo["sla_target_hours"] = SLA_TARGET_HOURS

    sla_due = pd.to_datetime(fo["sla_due_at"])
    fo["is_sla_breached"] = np.where(
        fo["order_status"].isin(["cancelled", "pending_consultation"]),
        0,
        np.where(t_deliv.notna() & (t_deliv > sla_due), 1, 0),
    )

    fact_orders = fo.drop(columns=["order_id"], errors="ignore").rename(columns={
        "id": "order_id",
        "shipping_province": "province",
        "shipping_district": "district",
    })[[
        "order_id", "order_code", "customer_key", "order_date_key", "order_ts",
        "service_type", "is_custom_size", "requires_production",
        "primary_product_id", "primary_variant_id", "total_items_qty",
        "payment_method", "checkout_mode", "shipping_zone", "province", "district",
        "room_visualizer_used", "visualizer_mode", "has_pii_consent", "is_blindbox_photo_purged",
        "experiment_id", "variant", "utm_source", "utm_medium", "utm_campaign", "referral_code",
        "gross_amount_vnd", "discount_amount_vnd", "shipping_fee_charged_vnd",
        "net_revenue_vnd", "realized_revenue_vnd", "deposit_required_vnd", "deposit_paid_vnd",
        "cod_amount_vnd", "refund_amount_vnd", "order_status", "cancel_reason", "dispute_flag",
        "is_cod_refused", "is_qr_deposit_expired", "hours_to_confirm", "hours_to_deposit",
        "hours_to_write", "hours_to_frame", "hours_to_ship", "hours_to_deliver",
        "sla_target_hours", "is_sla_breached",
    ]]

    # Build analytics_fact_events & analytics_fact_marketing_spend
    fe_ts = pd.to_datetime(df_events["event_ts"])
    fact_events = df_events.rename(columns={"id": "event_id"}).assign(
        event_date_key=fe_ts.dt.tz_convert(VN_TZ).dt.strftime("%Y%m%d").astype(int),
        event_ts=df_events["event_ts"].apply(lambda x: x.isoformat()),
    )[[
        "event_id", "event_uuid", "session_id", "anonymous_user_id", "event_date_key",
        "event_ts", "event_name", "product_id", "service_type", "visualizer_mode",
        "experiment_id", "variant", "device_type", "referrer_domain",
        "utm_source", "utm_medium", "utm_campaign", "properties",
    ]]

    fact_spend = df_spend.rename(columns={"id": "spend_id"}).assign(
        spend_date_key=pd.to_datetime(df_spend["spend_date"]).dt.strftime("%Y%m%d").astype(int),
    )[[
        "spend_id", "spend_date_key", "spend_date", "channel_utm_source",
        "channel_utm_medium", "campaign_name", "spend_category", "amount_vnd",
    ]]

    with sqlite3.connect(ana_db) as conn:
        df_date.to_sql("analytics_dim_date", conn, index=False)
        dim_cust.to_sql("analytics_dim_customers_anon", conn, index=False)
        dim_prod.to_sql("analytics_dim_products", conn, index=False)
        fact_orders.to_sql("analytics_fact_orders", conn, index=False)
        fact_events.to_sql("analytics_fact_events", conn, index=False)
        fact_spend.to_sql("analytics_fact_marketing_spend", conn, index=False)
        conn.execute("CREATE TABLE analytics_store_settings (id INTEGER PRIMARY KEY, monthly_capacity_cap INTEGER, capacity_warning_threshold INTEGER, sla_target_hours INTEGER)")
        conn.execute("INSERT INTO analytics_store_settings VALUES (1, ?, ?, ?)", (SANDBOX_CAPACITY_CAP, SANDBOX_WARNING_THRESHOLD, SLA_TARGET_HOURS))

        # Indexes for fast analytics queries
        conn.execute("CREATE INDEX idx_fe_sess ON analytics_fact_events(session_id)")
        conn.execute("CREATE INDEX idx_fe_anon ON analytics_fact_events(anonymous_user_id, event_ts)")
        conn.execute("CREATE INDEX idx_fe_exp ON analytics_fact_events(experiment_id, variant)")
        conn.execute("CREATE INDEX idx_fo_cust ON analytics_fact_orders(customer_key)")
        conn.execute("CREATE INDEX idx_fo_exp ON analytics_fact_orders(experiment_id, variant)")

        # Materialize Semantic Views in SQLite mirroring 04_semantic_layer.sql
        conn.executescript("""
        CREATE VIEW analytics_sem_funnel_daily AS
        WITH session_summary AS (
          SELECT
            fe.session_id,
            MIN(fe.event_date_key) AS session_date_key,
            COALESCE(MAX(fe.utm_source), 'direct') AS utm_source,
            COALESCE(MAX(fe.utm_medium), 'none') AS utm_medium,
            COALESCE(
              MAX(CASE WHEN fe.visualizer_mode = 'user_wall_photo' THEN fe.visualizer_mode END),
              MAX(fe.visualizer_mode),
              'none'
            ) AS visualizer_mode,
            COALESCE(MAX(fe.experiment_id), 'none') AS experiment_id,
            COALESCE(MAX(fe.variant), 'none') AS variant,
            MAX(CASE WHEN fe.event_name = 'product_view' THEN 1 ELSE 0 END) AS has_product_view,
            MAX(CASE WHEN fe.event_name = 'configurator_step' THEN 1 ELSE 0 END) AS has_configurator_step,
            MAX(CASE WHEN fe.event_name = 'room_visualizer_used' THEN 1 ELSE 0 END) AS has_room_visualizer,
            MAX(CASE WHEN fe.event_name = 'begin_checkout' THEN 1 ELSE 0 END) AS has_begin_checkout,
            MAX(CASE WHEN fe.event_name = 'cta_b2b_consult_click' THEN 1 ELSE 0 END) AS has_b2b_cta_click,
            MAX(CASE WHEN fe.event_name = 'order_placed' THEN 1 ELSE 0 END) AS has_order_placed
          FROM analytics_fact_events fe
          GROUP BY fe.session_id
        )
        SELECT
          d.full_date AS event_date,
          d.vn_season_tag,
          s.utm_source,
          s.utm_medium,
          s.visualizer_mode,
          s.experiment_id,
          s.variant,
          COUNT(*) AS total_sessions,
          SUM(s.has_product_view) AS product_view_sessions,
          SUM(s.has_configurator_step) AS configurator_sessions,
          SUM(s.has_room_visualizer) AS visualizer_sessions,
          SUM(s.has_begin_checkout) AS checkout_sessions,
          SUM(s.has_order_placed) AS order_sessions,
          SUM(s.has_b2b_cta_click) AS b2b_cta_sessions,
          ROUND(CAST(SUM(s.has_configurator_step) AS REAL) / NULLIF(SUM(s.has_product_view), 0), 4) AS view_to_config_rate,
          ROUND(CAST(SUM(s.has_begin_checkout) AS REAL) / NULLIF(SUM(s.has_configurator_step), 0), 4) AS config_to_checkout_rate,
          ROUND(CAST(SUM(s.has_order_placed) AS REAL) / NULLIF(SUM(s.has_begin_checkout), 0), 4) AS checkout_to_order_rate,
          ROUND(CAST(SUM(s.has_order_placed) AS REAL) / NULLIF(COUNT(*), 0), 4) AS session_to_order_rate,
          ROUND(CAST(SUM(s.has_b2b_cta_click) AS REAL) / NULLIF(COUNT(*), 0), 4) AS b2b_cta_ctr
        FROM session_summary s
        JOIN analytics_dim_date d ON d.date_key = s.session_date_key
        GROUP BY d.full_date, d.vn_season_tag, s.utm_source, s.utm_medium, s.visualizer_mode, s.experiment_id, s.variant;

        CREATE VIEW analytics_sem_cohort_retention_web AS
        WITH user_dates AS (
          SELECT
            fe.anonymous_user_id,
            MIN(d.week_start) AS cohort_week,
            MIN(d.full_date) AS first_visit_date
          FROM analytics_fact_events fe
          JOIN analytics_dim_date d ON d.date_key = fe.event_date_key
          GROUP BY fe.anonymous_user_id
        ),
        user_returns AS (
          SELECT
            ud.anonymous_user_id,
            ud.cohort_week,
            MAX(CASE WHEN d.full_date > ud.first_visit_date AND julianday(d.full_date) - julianday(ud.first_visit_date) <= 7 THEN 1 ELSE 0 END) AS returned_7d,
            MAX(CASE WHEN d.full_date > ud.first_visit_date AND julianday(d.full_date) - julianday(ud.first_visit_date) <= 30 THEN 1 ELSE 0 END) AS returned_30d
          FROM user_dates ud
          JOIN analytics_fact_events fe ON fe.anonymous_user_id = ud.anonymous_user_id
          JOIN analytics_dim_date d ON d.date_key = fe.event_date_key
          GROUP BY ud.anonymous_user_id, ud.cohort_week
        )
        SELECT
          cohort_week,
          COUNT(*) AS cohort_users,
          SUM(returned_7d) AS retained_7d_users,
          SUM(returned_30d) AS retained_30d_users,
          ROUND(CAST(SUM(returned_7d) AS REAL) / NULLIF(COUNT(*), 0), 4) AS retention_7d_rate,
          ROUND(CAST(SUM(returned_30d) AS REAL) / NULLIF(COUNT(*), 0), 4) AS retention_30d_rate
        FROM user_returns
        GROUP BY cohort_week
        ORDER BY cohort_week DESC;

        CREATE VIEW analytics_sem_cohort_retention_orders AS
        WITH valid_orders AS (
          SELECT
            fo.customer_key,
            fo.order_id,
            d.full_date AS order_date,
            d.month_start AS order_month,
            fo.realized_revenue_vnd,
            fo.referral_code,
            fo.utm_source
          FROM analytics_fact_orders fo
          JOIN analytics_dim_date d ON d.date_key = fo.order_date_key
          WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused', 'returned')
        ),
        customer_first AS (
          SELECT customer_key, MIN(order_date) AS first_order_date, MIN(order_month) AS cohort_month
          FROM valid_orders
          GROUP BY customer_key
        ),
        customer_metrics AS (
          SELECT
            cf.customer_key,
            cf.cohort_month,
            MAX(CASE WHEN vo.order_date > cf.first_order_date AND julianday(vo.order_date) - julianday(cf.first_order_date) <= 30 THEN 1 ELSE 0 END) AS repeat_30d,
            MAX(CASE WHEN vo.order_date > cf.first_order_date AND julianday(vo.order_date) - julianday(cf.first_order_date) <= 90 THEN 1 ELSE 0 END) AS repeat_90d,
            MAX(CASE WHEN vo.order_date > cf.first_order_date AND julianday(vo.order_date) - julianday(cf.first_order_date) <= 180 THEN 1 ELSE 0 END) AS repeat_180d,
            SUM(CASE WHEN vo.referral_code IS NOT NULL OR vo.utm_source = 'frame_qr' THEN 1 ELSE 0 END) AS qr_referral_orders,
            SUM(vo.realized_revenue_vnd) AS cumulative_revenue_vnd
          FROM customer_first cf
          JOIN valid_orders vo ON vo.customer_key = cf.customer_key
          GROUP BY cf.customer_key, cf.cohort_month
        )
        SELECT
          cohort_month,
          COUNT(*) AS cohort_customers,
          SUM(repeat_30d) AS repeat_30d_customers,
          SUM(repeat_90d) AS repeat_90d_customers,
          SUM(repeat_180d) AS repeat_180d_customers,
          ROUND(CAST(SUM(repeat_30d) AS REAL) / NULLIF(COUNT(*), 0), 4) AS repeat_30d_rate,
          ROUND(CAST(SUM(repeat_90d) AS REAL) / NULLIF(COUNT(*), 0), 4) AS repeat_90d_rate,
          ROUND(CAST(SUM(repeat_180d) AS REAL) / NULLIF(COUNT(*), 0), 4) AS repeat_180d_rate,
          SUM(qr_referral_orders) AS total_qr_referral_orders,
          SUM(cumulative_revenue_vnd) AS cohort_total_revenue_vnd,
          CAST(ROUND(AVG(cumulative_revenue_vnd), 0) AS INTEGER) AS avg_cohort_revenue_ltv_vnd
        FROM customer_metrics
        GROUP BY cohort_month
        ORDER BY cohort_month DESC;

        CREATE VIEW analytics_sem_unit_economics_monthly AS
        WITH valid_orders AS (
          SELECT fo.*, d.month_start AS order_month
          FROM analytics_fact_orders fo
          JOIN analytics_dim_date d ON d.date_key = fo.order_date_key
          WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused')
        ),
        first_order_month AS (
          SELECT customer_key, MIN(order_month) AS first_month FROM valid_orders GROUP BY customer_key
        ),
        monthly_orders AS (
          SELECT
            vo.order_month,
            COUNT(*) AS valid_orders_count,
            COUNT(DISTINCT vo.customer_key) AS active_customers,
            COUNT(DISTINCT CASE WHEN fom.first_month = vo.order_month THEN vo.customer_key END) AS new_customers,
            SUM(vo.gross_amount_vnd) AS gross_revenue_vnd,
            SUM(vo.discount_amount_vnd) AS discount_amount_vnd,
            SUM(vo.net_revenue_vnd) AS net_revenue_vnd,
            SUM(vo.refund_amount_vnd) AS refund_amount_vnd,
            SUM(vo.realized_revenue_vnd) AS realized_revenue_vnd
          FROM valid_orders vo
          JOIN first_order_month fom ON fom.customer_key = vo.customer_key
          GROUP BY vo.order_month
        ),
        monthly_spend AS (
          SELECT d.month_start AS spend_month, SUM(fms.amount_vnd) AS marketing_spend_vnd
          FROM analytics_fact_marketing_spend fms
          JOIN analytics_dim_date d ON d.date_key = fms.spend_date_key
          GROUP BY d.month_start
        ),
        global_ltv AS (
          SELECT CAST(ROUND(AVG(cust_rev), 0) AS INTEGER) AS cumulative_avg_revenue_ltv_vnd
          FROM (SELECT customer_key, SUM(realized_revenue_vnd) AS cust_rev FROM valid_orders GROUP BY customer_key)
        )
        SELECT
          mo.order_month AS metric_month,
          mo.valid_orders_count,
          mo.active_customers,
          mo.new_customers,
          mo.gross_revenue_vnd,
          mo.discount_amount_vnd,
          mo.net_revenue_vnd,
          mo.refund_amount_vnd,
          mo.realized_revenue_vnd,
          CAST(ROUND(CAST(mo.realized_revenue_vnd AS REAL) / NULLIF(mo.valid_orders_count, 0), 0) AS INTEGER) AS aov_vnd,
          COALESCE(ms.marketing_spend_vnd, 0) AS marketing_spend_vnd,
          CAST(ROUND(CAST(COALESCE(ms.marketing_spend_vnd, 0) + mo.discount_amount_vnd AS REAL) / NULLIF(mo.new_customers, 0), 0) AS INTEGER) AS blended_cac_vnd,
          gl.cumulative_avg_revenue_ltv_vnd,
          ROUND(CAST(gl.cumulative_avg_revenue_ltv_vnd AS REAL) / NULLIF(CAST(COALESCE(ms.marketing_spend_vnd, 0) + mo.discount_amount_vnd AS REAL) / NULLIF(mo.new_customers, 0), 0), 2) AS ltv_to_cac_ratio
        FROM monthly_orders mo
        LEFT JOIN monthly_spend ms ON ms.spend_month = mo.order_month
        CROSS JOIN global_ltv gl
        ORDER BY metric_month DESC;

        CREATE VIEW analytics_sem_risk_sla_monthly AS
        SELECT
          d.month_start AS metric_month,
          COUNT(fo.order_id) AS total_orders,
          SUM(CASE WHEN fo.order_status NOT IN ('cancelled', 'pending_consultation') AND fo.service_type = 'catalog' THEN 1 ELSE 0 END) AS catalog_ready_stock_orders,
          SUM(CASE WHEN fo.order_status NOT IN ('cancelled', 'pending_consultation') AND fo.requires_production = 1 THEN 1 ELSE 0 END) AS active_production_orders,
          cfg.monthly_capacity_cap,
          ROUND(CAST(SUM(CASE WHEN fo.order_status NOT IN ('cancelled', 'pending_consultation') AND fo.requires_production = 1 THEN 1 ELSE 0 END) AS REAL) / NULLIF(cfg.monthly_capacity_cap, 0), 4) AS capacity_utilization_rate,
          SUM(CASE WHEN fo.payment_method IN ('cod_100', 'deposit_30_cod') THEN 1 ELSE 0 END) AS cod_orders_count,
          SUM(CASE WHEN fo.is_cod_refused = 1 THEN 1 ELSE 0 END) AS cod_refused_count,
          ROUND(CAST(SUM(CASE WHEN fo.is_cod_refused = 1 THEN 1 ELSE 0 END) AS REAL) / NULLIF(SUM(CASE WHEN fo.payment_method IN ('cod_100', 'deposit_30_cod') THEN 1 ELSE 0 END), 0), 4) AS cod_refusal_rate,
          SUM(CASE WHEN fo.payment_method IN ('prepaid_100', 'deposit_30_cod') THEN 1 ELSE 0 END) AS qr_deposit_orders_count,
          SUM(CASE WHEN fo.is_qr_deposit_expired = 1 THEN 1 ELSE 0 END) AS qr_expired_count,
          ROUND(CAST(SUM(CASE WHEN fo.is_qr_deposit_expired = 1 THEN 1 ELSE 0 END) AS REAL) / NULLIF(SUM(CASE WHEN fo.payment_method IN ('prepaid_100', 'deposit_30_cod') THEN 1 ELSE 0 END), 0), 4) AS deposit_qr_abandonment_rate,
          SUM(CASE WHEN fo.shipping_zone = 'external_3pl' THEN 1 ELSE 0 END) AS external_orders_count,
          ROUND(CAST(SUM(CASE WHEN fo.shipping_zone = 'external_3pl' AND fo.payment_method = 'prepaid_100' THEN 1 ELSE 0 END) AS REAL) / NULLIF(SUM(CASE WHEN fo.shipping_zone = 'external_3pl' THEN 1 ELSE 0 END), 0), 4) AS external_prepaid_100_share,
          COALESCE(SUM(CASE WHEN fo.order_status IN ('confirmed_awaiting_payment', 'deposit_paid', 'writing_started', 'video_uploaded', 'framed', 'ready_to_ship', 'shipped') THEN fo.cod_amount_vnd ELSE 0 END), 0) AS revenue_at_risk_vnd,
          ROUND(CAST(SUM(CASE WHEN fo.refund_amount_vnd > 0 THEN 1 ELSE 0 END) AS REAL) / NULLIF(SUM(CASE WHEN fo.order_status NOT IN ('cancelled', 'pending_consultation') THEN 1 ELSE 0 END), 0), 4) AS refund_rate,
          ROUND(CAST(SUM(CASE WHEN fo.service_type = 'blindbox_reading' AND fo.dispute_flag = 1 THEN 1 ELSE 0 END) AS REAL) / NULLIF(SUM(CASE WHEN fo.service_type = 'blindbox_reading' THEN 1 ELSE 0 END), 0), 4) AS blindbox_dispute_rate,
          ROUND(AVG(CASE WHEN fo.order_status = 'delivered' THEN fo.hours_to_deliver END), 2) AS avg_hours_to_deliver,
          ROUND(CAST(SUM(CASE WHEN fo.is_sla_breached = 1 THEN 1 ELSE 0 END) AS REAL) / NULLIF(SUM(CASE WHEN fo.order_status NOT IN ('cancelled', 'pending_consultation') THEN 1 ELSE 0 END), 0), 4) AS sla_breach_rate
        FROM analytics_fact_orders fo
        JOIN analytics_dim_date d ON d.date_key = fo.order_date_key
        CROSS JOIN (SELECT monthly_capacity_cap FROM analytics_store_settings WHERE id = 1) cfg
        GROUP BY d.month_start, cfg.monthly_capacity_cap
        ORDER BY metric_month DESC;

        CREATE VIEW analytics_sem_experiment_readout AS
        WITH exp_sessions AS (
          SELECT
            fe.experiment_id,
            fe.variant,
            COUNT(DISTINCT fe.session_id) AS sessions,
            COUNT(DISTINCT CASE WHEN fe.event_name = 'begin_checkout' THEN fe.session_id END) AS checkout_sessions,
            COUNT(DISTINCT CASE WHEN fe.event_name = 'order_placed' THEN fe.session_id END) AS event_order_sessions
          FROM analytics_fact_events fe
          WHERE fe.experiment_id IS NOT NULL AND fe.variant IS NOT NULL
          GROUP BY fe.experiment_id, fe.variant
        ),
        exp_orders AS (
          SELECT
            fo.experiment_id,
            fo.variant,
            COUNT(*) AS orders_created,
            SUM(CASE WHEN fo.order_status NOT IN ('cancelled', 'pending_consultation', 'confirmed_awaiting_payment') THEN 1 ELSE 0 END) AS deposit_or_paid_orders,
            SUM(CASE WHEN fo.shipping_zone = 'external_3pl' THEN 1 ELSE 0 END) AS external_orders,
            SUM(CASE WHEN fo.shipping_zone = 'external_3pl' AND fo.payment_method = 'prepaid_100' THEN 1 ELSE 0 END) AS external_prepaid_100_orders,
            CAST(ROUND(AVG(CASE WHEN fo.realized_revenue_vnd > 0 THEN fo.realized_revenue_vnd END), 0) AS INTEGER) AS aov_vnd
          FROM analytics_fact_orders fo
          WHERE fo.experiment_id IS NOT NULL AND fo.variant IS NOT NULL
          GROUP BY fo.experiment_id, fo.variant
        )
        SELECT
          es.experiment_id,
          es.variant,
          es.sessions,
          ROUND(CAST(es.sessions AS REAL) / NULLIF(SUM(es.sessions) OVER (PARTITION BY es.experiment_id), 0), 4) AS variant_traffic_share,
          es.checkout_sessions,
          ROUND(CAST(es.checkout_sessions AS REAL) / NULLIF(es.sessions, 0), 4) AS session_to_checkout_rate,
          es.event_order_sessions,
          ROUND(CAST(es.event_order_sessions AS REAL) / NULLIF(es.sessions, 0), 4) AS session_to_order_rate,
          COALESCE(eo.orders_created, 0) AS orders_created,
          COALESCE(eo.deposit_or_paid_orders, 0) AS deposit_or_paid_orders,
          ROUND(CAST(COALESCE(eo.deposit_or_paid_orders, 0) AS REAL) / NULLIF(eo.orders_created, 0), 4) AS order_deposit_paid_rate,
          COALESCE(eo.external_orders, 0) AS external_orders,
          ROUND(CAST(COALESCE(eo.external_prepaid_100_orders, 0) AS REAL) / NULLIF(eo.external_orders, 0), 4) AS external_prepaid_100_share,
          COALESCE(eo.aov_vnd, 0) AS aov_vnd
        FROM exp_sessions es
        LEFT JOIN exp_orders eo ON eo.experiment_id = es.experiment_id AND eo.variant = es.variant
        ORDER BY es.experiment_id, es.variant;
        """)


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tables = generate_dataset(seed=2027)
    export_csv_and_pg_loader(tables)
    build_sqlite_mirrors(tables)
    print(f"[generator] Generated {len(tables['web_events']):,} web_events, "
          f"{len(tables['orders']):,} orders, {len(tables['customers']):,} customers "
          f"into {DATA_DIR}")


if __name__ == "__main__":
    main()
