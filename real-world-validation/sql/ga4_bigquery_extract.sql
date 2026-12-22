-- ============================================================================
-- ga4_bigquery_extract.sql — GoogleSQL queries for BigQuery Sandbox (0 VND)
-- Public Dataset: `bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*`
-- Window: 2020-11-01 -> 2021-01-31 (92 days)
--
-- HƯỚNG DẪN CHẠY:
--   Mở https://console.cloud.google.com/bigquery -> chạy LẦN LƯỢT từng Query
--   (bôi đen Query cần chạy -> Run -> Save Results -> CSV local file) và lưu vào
--   thư mục `real-world-validation/data/ga4/` theo đúng tên file tương ứng.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- QUERY 1: Save as -> real-world-validation/data/ga4/ga4_funnel_by_device.csv
-- Phễu chuyển đổi theo Device Category & Traffic Medium (dùng UNNEST event_params)
-- Lưu ý kỹ thuật: ga_session_id KHÔNG duy nhất toàn cục giữa các user khác nhau,
-- nên phải ghép CONCAT(user_pseudo_id, '-', CAST(ga_session_id AS STRING)).
-- ----------------------------------------------------------------------------
WITH base_events AS (
  SELECT
    event_name,
    user_pseudo_id,
    CONCAT(
      user_pseudo_id, '-',
      COALESCE(
        CAST((SELECT ep.value.int_value FROM UNNEST(event_params) AS ep WHERE ep.key = 'ga_session_id') AS STRING),
        'no_sess'
      )
    ) AS session_key,
    COALESCE(device.category, 'unknown') AS device_category,
    COALESCE(NULLIF(traffic_source.medium, ''), '(none)') AS traffic_medium
  FROM `bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*`
  WHERE _TABLE_SUFFIX BETWEEN '20201101' AND '20210131'
    AND event_name IN ('session_start', 'page_view', 'view_item', 'add_to_cart', 'begin_checkout', 'purchase')
),
session_flags AS (
  SELECT
    session_key,
    ANY_VALUE(device_category) AS device_category,
    ANY_VALUE(traffic_medium) AS traffic_medium,
    MAX(CASE WHEN event_name = 'page_view' THEN 1 ELSE 0 END) AS has_page_view,
    MAX(CASE WHEN event_name = 'view_item' THEN 1 ELSE 0 END) AS has_view_item,
    MAX(CASE WHEN event_name = 'add_to_cart' THEN 1 ELSE 0 END) AS has_add_to_cart,
    MAX(CASE WHEN event_name = 'begin_checkout' THEN 1 ELSE 0 END) AS has_begin_checkout,
    MAX(CASE WHEN event_name = 'purchase' THEN 1 ELSE 0 END) AS has_purchase
  FROM base_events
  GROUP BY session_key
)
SELECT
  device_category,
  traffic_medium,
  COUNT(*) AS total_sessions,
  SUM(has_page_view) AS page_view_sessions,
  SUM(has_view_item) AS view_item_sessions,
  SUM(has_add_to_cart) AS add_to_cart_sessions,
  SUM(has_begin_checkout) AS checkout_sessions,
  SUM(has_purchase) AS purchase_sessions
FROM session_flags
GROUP BY device_category, traffic_medium
ORDER BY total_sessions DESC;


-- ----------------------------------------------------------------------------
-- QUERY 2: Save as -> real-world-validation/data/ga4/ga4_cohort_retention_weekly.csv
-- 7-day & 30-day Web Return Retention trên user_pseudo_id (khớp logic
-- analytics.sem_cohort_retention_web của Thiên Phú Sandbox).
-- ----------------------------------------------------------------------------
WITH user_days AS (
  SELECT DISTINCT
    user_pseudo_id,
    PARSE_DATE('%Y%m%d', event_date) AS visit_date
  FROM `bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*`
  WHERE _TABLE_SUFFIX BETWEEN '20201101' AND '20210131'
),
user_first AS (
  SELECT
    user_pseudo_id,
    MIN(visit_date) AS first_visit_date,
    DATE_TRUNC(MIN(visit_date), WEEK(MONDAY)) AS cohort_week
  FROM user_days
  GROUP BY user_pseudo_id
),
user_returns AS (
  SELECT
    uf.user_pseudo_id,
    uf.cohort_week,
    MAX(CASE WHEN DATE_DIFF(ud.visit_date, uf.first_visit_date, DAY) BETWEEN 1 AND 7 THEN 1 ELSE 0 END) AS returned_7d,
    MAX(CASE WHEN DATE_DIFF(ud.visit_date, uf.first_visit_date, DAY) BETWEEN 1 AND 30 THEN 1 ELSE 0 END) AS returned_30d
  FROM user_first uf
  JOIN user_days ud ON ud.user_pseudo_id = uf.user_pseudo_id
  GROUP BY uf.user_pseudo_id, uf.cohort_week
)
SELECT
  FORMAT_DATE('%Y-%m-%d', cohort_week) AS cohort_week,
  COUNT(*) AS cohort_users,
  SUM(returned_7d) AS retained_7d_users,
  SUM(returned_30d) AS retained_30d_users,
  ROUND(SAFE_DIVIDE(SUM(returned_7d), COUNT(*)), 4) AS retention_7d_rate,
  ROUND(SAFE_DIVIDE(SUM(returned_30d), COUNT(*)), 4) AS retention_30d_rate
FROM user_returns
GROUP BY cohort_week
ORDER BY cohort_week;


-- ----------------------------------------------------------------------------
-- QUERY 3: Save as -> real-world-validation/data/ga4/ga4_daily_traffic.csv
-- Biến động lưu lượng & chuyển đổi theo ngày (Black Friday / Holiday Surge).
-- ----------------------------------------------------------------------------
WITH daily_base AS (
  SELECT
    PARSE_DATE('%Y%m%d', event_date) AS event_dt,
    user_pseudo_id,
    CONCAT(
      user_pseudo_id, '-',
      COALESCE(
        CAST((SELECT ep.value.int_value FROM UNNEST(event_params) AS ep WHERE ep.key = 'ga_session_id') AS STRING),
        'no_sess'
      )
    ) AS session_key,
    event_name
  FROM `bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*`
  WHERE _TABLE_SUFFIX BETWEEN '20201101' AND '20210131'
    AND event_name IN ('session_start', 'view_item', 'begin_checkout', 'purchase')
),
daily_sess AS (
  SELECT
    event_dt,
    session_key,
    ANY_VALUE(user_pseudo_id) AS user_pseudo_id,
    MAX(CASE WHEN event_name = 'view_item' THEN 1 ELSE 0 END) AS has_view_item,
    MAX(CASE WHEN event_name = 'begin_checkout' THEN 1 ELSE 0 END) AS has_checkout,
    MAX(CASE WHEN event_name = 'purchase' THEN 1 ELSE 0 END) AS has_purchase
  FROM daily_base
  GROUP BY event_dt, session_key
)
SELECT
  FORMAT_DATE('%Y-%m-%d', event_dt) AS event_date,
  COUNT(DISTINCT user_pseudo_id) AS users,
  COUNT(*) AS sessions,
  SUM(has_view_item) AS view_item_sessions,
  SUM(has_checkout) AS checkout_sessions,
  SUM(has_purchase) AS purchase_sessions,
  ROUND(SAFE_DIVIDE(SUM(has_purchase), COUNT(*)), 4) AS session_to_purchase_rate
FROM daily_sess
GROUP BY event_date
ORDER BY event_date;
