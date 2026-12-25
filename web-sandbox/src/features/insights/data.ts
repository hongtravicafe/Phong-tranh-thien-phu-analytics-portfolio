import ga4Json from '../../data/ga4_validation_summary.json';
import olistJson from '../../data/olist_validation_summary.json';
import dailyDqJson from '../../data/daily_dq_summary.json';
import abTestJson from '../../data/ab_test_summary.json';
import miniMoatEvalJson from '../../data/mini_moat_eval_summary.json';
import evalSet30Json from '../../data/eval_set_30.json';

export const ga4Summary = ga4Json;
export const olistSummary = olistJson;
export const dailyDq = dailyDqJson;
export const abTestSummary = abTestJson;
export const miniMoatEval = miniMoatEvalJson;
export const miniMoatExtended6 = miniMoatEvalJson.extended_robustness_6;
export const evalSet30 = evalSet30Json;

export type EvalTierFilter = 'ALL' | 'Easy' | 'Medium' | 'Hard' | 'Adversarial';

export interface JoinedEvalItem {
  id: string;
  tier: 'Easy' | 'Medium' | 'Hard' | 'Adversarial';
  question: string;
  expected: string;
  actual: string;
  passed: boolean;
  rowCount?: number;
  note?: string;
  expectedBlocked: boolean;
  groundTruthSql: string | null;
}

export const JOINED_EVAL_ITEMS: JoinedEvalItem[] = miniMoatEval.details.map((detail) => {
  const groundTruth = evalSet30.find((item) => item.id === detail.id);
  return {
    id: detail.id,
    tier: detail.tier as JoinedEvalItem['tier'],
    question: detail.question,
    expected: detail.expected,
    actual: detail.actual,
    passed: detail.passed,
    rowCount: 'row_count' in detail ? detail.row_count : undefined,
    note: 'note' in detail ? detail.note : undefined,
    expectedBlocked: groundTruth?.expected_blocked ?? detail.expected === 'BLOCKED',
    groundTruthSql: groundTruth?.ground_truth_sql ?? null,
  };
});

export interface ChapterNavItem {
  id: string;
  num: string;
  shortTitle: string;
  sourceTag: string;
}

export const CHAPTER_NAV_ITEMS: ChapterNavItem[] = [
  {
    id: 'chuong-1',
    num: '01',
    shortTitle: 'Market Pain (GA4 & Olist)',
    sourceTag: 'real-world-validation/',
  },
  {
    id: 'chuong-2',
    num: '02',
    shortTitle: 'Zero-PII & Kho 3 Tầng',
    sourceTag: 'web-sandbox/ + database/',
  },
  {
    id: 'chuong-3',
    num: '03',
    shortTitle: 'Experimentation Lab & Subgroups',
    sourceTag: 'analytics-engine/',
  },
  {
    id: 'chuong-4',
    num: '04',
    shortTitle: 'SQL Router & AST Guardrail',
    sourceTag: 'mini_moat/',
  },
];

export const GA4_CSV_SLOTS = [
  {
    file: 'ga4_funnel_by_device.csv',
    grain: 'device_category × funnel_stage',
    focus: 'Đo khoảng cách chuyển đổi Mobile vs Desktop (pre-purchase clickstream gap)',
  },
  {
    file: 'ga4_cohort_retention_weekly.csv',
    grain: 'cohort_week × week_offset',
    focus: 'Theo dõi tỷ lệ quay lại web 7d / 30d (Web Return Retention)',
  },
  {
    file: 'ga4_daily_traffic.csv',
    grain: 'event_date × traffic_source',
    focus: 'Chuỗi lưu lượng 92 ngày từ BigQuery Public Events (UNNEST(event_params))',
  },
] as const;

export const OLIST_CSV_SLOTS = [
  {
    file: 'olist_orders_dataset.csv',
    role: 'Mốc thời gian duyệt, giao hàng & trạng thái hủy (SLA Delivery Delay Cliff)',
  },
  {
    file: 'olist_order_items_dataset.csv',
    role: 'Chi tiết giá trị đơn hàng & phí vận chuyển từng item',
  },
  {
    file: 'olist_order_payments_dataset.csv',
    role: 'Cơ cấu phương thức thanh toán & rủi ro thanh toán',
  },
  {
    file: 'olist_order_reviews_dataset.csv',
    role: 'Điểm đánh giá theo độ trễ giao hàng (review score cliff)',
  },
  {
    file: 'olist_customers_dataset.csv',
    role: 'Khóa customer_unique_id để đo tỷ lệ mua lại thật (repeat rate)',
  },
  {
    file: 'olist_products_dataset.csv',
    role: 'Thuộc tính kích thước, trọng lượng & danh mục sản phẩm',
  },
  {
    file: 'product_category_name_translation.csv',
    role: 'Bảng ánh xạ tên ngành hàng sang tiếng Anh chuẩn',
  },
] as const;

export const WAREHOUSE_TIERS = [
  {
    tier: 'Tier 1 — OLTP & PII Vault',
    schema: 'public.* + private.*',
    accent: 'border-ink/25 bg-white',
    badge: 'bg-ink text-ricePaper',
    description:
      'Lưu đơn hàng và sự kiện vận hành tách biệt hoàn toàn với vùng PII nhạy cảm; khóa ràng buộc ngay tầng DDL PostgreSQL.',
    objects: [
      'public.orders / order_items / web_events',
      'private.hash_customer_key() (salted SHA-256)',
      'chk_orders_blindbox_consent',
      'chk_orders_catalog_no_production',
    ],
  },
  {
    tier: 'Tier 2 — Star Schema (Anon)',
    schema: 'analytics.fact_* & dim_*',
    accent: 'border-sealVermilion/30 bg-white',
    badge: 'bg-sealVermilion text-ricePaper',
    description:
      'Mô hình hình sao ẩn danh hóa phục vụ phân tích đa chiều ở chế độ Revenue-only (không lưu giá vốn hay lợi nhuận) và mô hình 1 nghệ nhân chính duy nhất (không có cột phân tách theo nghệ nhân).',
    objects: [
      'analytics.fact_orders',
      'analytics.fact_events',
      'analytics.fact_marketing_spend',
      'analytics.dim_customers_anon',
      'analytics.dim_products (Revenue-only)',
      'analytics.dim_date (vn_season_tag)',
    ],
  },
  {
    tier: 'Tier 3 — Semantic Layer',
    schema: '14 Standardized Metrics',
    accent: 'border-amber-700/30 bg-white',
    badge: 'bg-amber-800 text-ricePaper',
    description:
      'Tầng view chuẩn hóa 14 chỉ số dùng chung cho BI Dashboard và Read-Only SQL Query Router (tránh lệch định nghĩa giữa các truy vấn).',
    objects: [
      'Conversion Funnel & Room Visualizer Uplift',
      '7d/30d Web Return & 90d Order Cohort Retention',
      'Blended CAC & Cumulative Revenue LTV',
      'COD Refusal Rate & External Prepaid Share',
      'SLA >96h Breach & Capacity Utilization',
    ],
  },
] as const;

export function formatPct(rate: number, digits = 2): string {
  return `${(rate * 100).toFixed(digits)}%`;
}

export function formatSignedPp(pp: number, digits = 2): string {
  const sign = pp > 0 ? '+' : '';
  return `${sign}${pp.toFixed(digits)}pp`;
}

export function formatPValue(p: number): string {
  if (p === 0) return '< 1e-12';
  if (p < 0.0001) return p.toExponential(2);
  return p.toFixed(4);
}
