import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Database,
  Globe,
  Info,
  Package,
  ShieldCheck,
  TrendingDown,
  AlertTriangle,
} from 'lucide-react';
import { abTestSummary, ga4Summary, olistSummary } from './data';

const COLORS = {
  ink: '#181A1F',
  vermilion: '#C8282B',
  slate: '#475569',
  amber: '#B45309',
  emerald: '#047857',
  muted: '#6B6254',
  grid: '#E4DACB',
  softInk: '#CBD5E1',
};

const PAYMENT_LABELS: Record<string, string> = {
  credit_card: 'Credit Card',
  boleto: 'Boleto',
  voucher: 'Voucher',
  debit_card: 'Debit Card',
  not_defined: 'Not Defined',
};

const CATEGORY_LABELS: Record<string, string> = {
  health_beauty: 'Health & Beauty',
  watches_gifts: 'Watches & Gifts',
  bed_bath_table: 'Bed, Bath & Table',
  sports_leisure: 'Sports & Leisure',
  computers_accessories: 'Computers & Acc.',
};

function formatInt(n: number): string {
  return n.toLocaleString('vi-VN');
}

function formatDec(n: number, digits = 2): string {
  return n.toLocaleString('vi-VN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function shortDate(isoDate: string): string {
  // '2020-12-08' -> '08/12'
  const parts = isoDate.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : isoDate;
}

function shortBucket(bucket: string): string {
  if (bucket.includes('<=0d')) return '≤0d (Đúng/Sớm)';
  if (bucket.includes('1-3d')) return 'Trễ 1–3d';
  if (bucket.includes('4-7d')) return 'Trễ 4–7d';
  if (bucket.includes('8-14d')) return 'Trễ 8–14d';
  if (bucket.includes('>14d')) return 'Trễ >14d';
  return bucket;
}

export function ChapterOneRealWorld() {
  const {
    volume: ga4Vol,
    device_funnel: deviceFunnel,
    desktop_minus_mobile_pp: desktopMinusMobilePp,
    traffic_medium_top: trafficMediumTop,
    web_retention: webRetention,
    weekly_retention_series: weeklyRetentionSeries,
    daily_peak: dailyPeak,
    daily_traffic_series: dailyTrafficSeries,
  } = ga4Summary;

  const {
    volume: olistVol,
    data_hygiene: olistHygiene,
    sla_delivery_cliff: slaCliff,
    unit_economics_brl: unitEcon,
    cohort_repeat_purchase: repeatPurchase,
    top_categories: topCategories,
  } = olistSummary;

  const desktopRow = deviceFunnel.find((d) => d.device_category === 'desktop');
  const mobileRow = deviceFunnel.find((d) => d.device_category === 'mobile');
  const tabletRow = deviceFunnel.find((d) => d.device_category === 'tablet');

  // Recharts #1: Device Funnel Comparison
  const deviceFunnelChartData = [
    {
      stage: 'View Item',
      desktop: desktopRow?.view_item_rate_pct ?? 0,
      mobile: mobileRow?.view_item_rate_pct ?? 0,
      tablet: tabletRow?.view_item_rate_pct ?? 0,
    },
    {
      stage: 'Add to Cart',
      desktop: desktopRow?.add_to_cart_rate_pct ?? 0,
      mobile: mobileRow?.add_to_cart_rate_pct ?? 0,
      tablet: tabletRow?.add_to_cart_rate_pct ?? 0,
    },
    {
      stage: 'Checkout',
      desktop: desktopRow?.checkout_rate_pct ?? 0,
      mobile: mobileRow?.checkout_rate_pct ?? 0,
      tablet: tabletRow?.checkout_rate_pct ?? 0,
    },
    {
      stage: 'Purchase',
      desktop: desktopRow?.session_to_purchase_pct ?? 0,
      mobile: mobileRow?.session_to_purchase_pct ?? 0,
      tablet: tabletRow?.session_to_purchase_pct ?? 0,
    },
  ];

  // Recharts #2: 14-week Web Return Retention Curve
  const retentionChartData = weeklyRetentionSeries.map((row) => ({
    ...row,
    label: shortDate(row.cohort_week),
    maturityText:
      row.is_mature_30d
        ? 'Đủ độ chín 7d & 30d'
        : row.is_mature_7d
          ? 'Đủ 7d · Chưa đủ 30d (partial)'
          : 'Chưa đủ 7d & 30d (partial)',
  }));

  const firstPartialWeek = retentionChartData.find((w) => !w.is_mature_30d);
  const lastPartialWeek = retentionChartData[retentionChartData.length - 1];

  // Recharts #3: 92-day Daily Traffic & CVR Dynamics
  const dailyChartData = dailyTrafficSeries.map((d) => ({
    ...d,
    label: shortDate(d.event_date),
  }));

  // Recharts #4: Olist SLA Delivery Delay Cliff
  const slaChartData = slaCliff.buckets.map((b) => ({
    ...b,
    shortLabel: shortBucket(b.bucket),
  }));

  // Recharts #5: Olist Payment Mix & AOV Skew
  const paymentChartData = unitEcon.payment_mix
    .filter((p) => p.payment_type !== 'not_defined')
    .map((p) => ({
      ...p,
      label: PAYMENT_LABELS[p.payment_type] ?? p.payment_type,
      valueMillionBrl: Number((p.total_value_brl / 1_000_000).toFixed(2)),
    }));
  const notDefinedPayment = unitEcon.payment_mix.find((p) => p.payment_type === 'not_defined');

  const aovSkewData = [
    { label: 'Median (P50)', value: unitEcon.aov_median_brl, fill: COLORS.emerald },
    { label: 'Mean (TB)', value: unitEcon.aov_mean_brl, fill: COLORS.ink },
    { label: 'P95 (Đuôi cao)', value: unitEcon.aov_p95_brl, fill: COLORS.vermilion },
  ];

  const peakMultiple = dailyPeak.sessions / dailyPeak.daily_avg_sessions;
  const meanOverMedianPct =
    ((unitEcon.aov_mean_brl - unitEcon.aov_median_brl) / unitEcon.aov_median_brl) * 100;

  return (
    <section
      id="chuong-1"
      className="scroll-mt-24 overflow-x-hidden rounded-2xl border border-cloudBorder bg-white/95 p-5 shadow-sm sm:p-8"
    >
      {/* Chapter Header */}
      <div className="flex flex-col gap-4 border-b border-cloudBorder pb-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ricePaper">
              Chương 01
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/40 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
              <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-700" />
              Dữ liệu công khai thật · GA4 BigQuery &amp; Olist
            </span>
            <span className="font-mono text-xs text-ink/75">real-world-validation/</span>
          </div>
          <h2 className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
            Khám phá Điểm đau Thị trường Thật trên GA4 BigQuery &amp; Olist
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink/80">
            100% KPI và biểu đồ dưới đây đọc trực tiếp từ{' '}
            <code className="break-all rounded bg-ricePaper px-1 font-mono text-xs text-ink">
              ga4_validation_summary.json
            </code>{' '}
            và{' '}
            <code className="break-all rounded bg-ricePaper px-1 font-mono text-xs text-ink">
              olist_validation_summary.json
            </code>{' '}
            (xuất từ pipeline Python trên dữ liệu công khai BigQuery &amp; Kaggle) để neo chặt giả
            thuyết kinh doanh cho Chương 2 và Chương 3.
          </p>
        </div>

        <span className="inline-flex max-w-full items-center gap-1.5 self-start break-words rounded-full border border-emerald-600/35 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 lg:shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
          GA4 ({formatInt(ga4Vol.total_sessions)} sessions) + Olist (
          {formatInt(olistVol.total_orders)} orders)
        </span>
      </div>

      {/* ====================================================================
          PART 1A — GA4 Google Merchandise Store
      ==================================================================== */}
      <div className="mt-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink text-ricePaper">
              <Globe className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                Phần 1A — GA4 Google Merchandise Store (Pre-purchase Clickstream)
              </h3>
              <p className="text-xs text-ink/75">
                BigQuery Public Events · {ga4Vol.days_covered} ngày · Ghép phiên bằng{' '}
                <code className="rounded bg-ricePaper px-1 font-mono text-[11px] text-ink">
                  UNNEST(event_params)
                </code>
              </p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
            Verified BigQuery Summary
          </span>
        </div>

        {/* GA4 KPI Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Total Sessions ({ga4Vol.days_covered} ngày)</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-ink">
              {formatInt(ga4Vol.total_sessions)}
            </div>
            <div className="mt-0.5 text-[11px] text-ink/75">
              TB {formatDec(dailyPeak.daily_avg_sessions, 1)} / ngày
            </div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Purchases &amp; CVR</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-sealVermilion">
              {formatInt(ga4Vol.total_purchases)}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-ink/80">
              {formatDec(ga4Vol.overall_session_to_purchase_pct)}% Session → Purchase
            </div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Cohort Users</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-ink">
              {formatInt(ga4Vol.total_cohort_users)}
            </div>
            <div className="mt-0.5 text-[11px] text-ink/75">
              {webRetention.cohorts_count} cohort tuần
            </div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Desktop − Mobile Gap</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-ink">
              {desktopMinusMobilePp.toFixed(2)}pp
            </div>
            <div className="mt-0.5 text-[11px] text-ink/75">
              Mobile {formatDec(mobileRow?.traffic_share_pct ?? 0)}% ({formatInt(mobileRow?.total_sessions ?? 0)})
              vs Desktop {formatDec(desktopRow?.traffic_share_pct ?? 0)}% ({formatInt(desktopRow?.total_sessions ?? 0)})
            </div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Mature Web Retention</div>
            <div className="mt-1 flex items-baseline gap-2 font-serif text-xl font-semibold text-emerald-800">
              <span>7d: {formatDec(webRetention.mature_7d_retention_pct)}%</span>
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-ink/80">
              30d: {formatDec(webRetention.mature_30d_retention_pct)}%
            </div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Peak Holiday Day</div>
            <div className="mt-1 font-serif text-xl font-semibold text-ink">{dailyPeak.date}</div>
            <div className="mt-0.5 text-[11px] text-ink/75">
              {formatInt(dailyPeak.sessions)} sessions ({formatDec(peakMultiple, 2)}× TB · CVR{' '}
              {formatDec(dailyPeak.session_to_purchase_pct)}%)
            </div>
          </div>
        </div>

        {/* Recharts #1 & #2 side by side */}
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {/* Recharts #1 — Mobile vs Desktop Funnel Comparison */}
          <article className="flex flex-col rounded-xl border border-cloudBorder bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="font-serif text-lg font-semibold text-ink">
                  Phễu chuyển đổi theo thiết bị (Desktop / Mobile / Tablet)
                </h4>
                <p className="text-xs text-ink/75">
                  Tỷ lệ trên tổng phiên từng thiết bị (%). Mobile chiếm gần 40% traffic và có CVR nhỉnh hơn Desktop{' '}
                  {Math.abs(desktopMinusMobilePp).toFixed(2)}pp.
                </p>
              </div>
              <span className="rounded bg-ricePaper px-2 py-0.5 font-mono text-[10px] font-semibold text-ink/80">
                Chart 1A-1
              </span>
            </div>

            <div className="mt-3 h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={deviceFunnelChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="stage" tick={{ fontSize: 11, fill: COLORS.ink }} />
                  <YAxis unit="%" tick={{ fontSize: 11, fill: COLORS.ink }} />
                  <Tooltip
                    formatter={(val: number | string) => [`${Number(val).toFixed(2)}%`, '']}
                    contentStyle={{
                      fontSize: 12,
                      borderColor: COLORS.grid,
                      borderRadius: 8,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="desktop"
                    name={`Desktop (${formatDec(desktopRow?.traffic_share_pct ?? 0)}%)`}
                    fill={COLORS.ink}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="mobile"
                    name={`Mobile (${formatDec(mobileRow?.traffic_share_pct ?? 0)}%)`}
                    fill={COLORS.vermilion}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="tablet"
                    name={`Tablet (${formatDec(tabletRow?.traffic_share_pct ?? 0)}%)`}
                    fill={COLORS.amber}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Compact checkout_to_purchase_pct table */}
            <div className="mt-3 overflow-x-auto rounded-lg border border-cloudBorder">
              <table className="w-full text-left text-xs">
                <thead className="bg-ricePaper text-[11px] font-semibold text-ink/80">
                  <tr>
                    <th className="px-3 py-2">Thiết bị</th>
                    <th className="px-3 py-2 text-right">Sessions</th>
                    <th className="px-3 py-2 text-right">Tỷ trọng</th>
                    <th className="px-3 py-2 text-right">Checkout → Purchase</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cloudBorder/70">
                  {deviceFunnel.map((row) => (
                    <tr key={row.device_category} className="bg-white">
                      <td className="px-3 py-1.5 font-medium capitalize text-ink">
                        {row.device_category}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-ink/80">
                        {formatInt(row.total_sessions)}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-ink/80">
                        {formatDec(row.traffic_share_pct)}%
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-semibold text-sealVermilion">
                        {formatDec(row.checkout_to_purchase_pct)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 rounded-lg border border-amber-300/80 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              <strong className="font-semibold">Kết nối sang Chương 3:</strong> Vì Mobile đóng góp{' '}
              <strong>{formatDec(mobileRow?.traffic_share_pct ?? 0)}%</strong> tổng phiên và chuyển đổi
              Checkout→Purchase cao nhất (<strong>{formatDec(mobileRow?.checkout_to_purchase_pct ?? 0)}%</strong>),
              mọi tính năng nặng (như Room Visualizer) bắt buộc phải có{' '}
              <strong>Low-End Mobile LCP Guardrail</strong>.
            </div>
          </article>

          {/* Recharts #2 — 7d vs 30d Web Return Retention Curve */}
          <article className="flex flex-col rounded-xl border border-cloudBorder bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="font-serif text-lg font-semibold text-ink">
                  Đường cong Web Return Retention 7d vs 30d (14 tuần)
                </h4>
                <p className="text-xs text-ink/75">
                  Theo dõi cohort từ 2020-10-26 đến 2021-01-25. Vùng nền vàng đánh dấu 4 tuần cuối chưa đủ
                  độ chín 30 ngày (hoặc 7 ngày với tuần 2021-01-25).
                </p>
              </div>
              <span className="rounded bg-ricePaper px-2 py-0.5 font-mono text-[10px] font-semibold text-ink/80">
                Chart 1A-2
              </span>
            </div>

            <div className="mt-3 h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={retentionChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  {firstPartialWeek && lastPartialWeek && (
                    <ReferenceArea
                      x1={firstPartialWeek.label}
                      x2={lastPartialWeek.label}
                      fill="#FEF3C7"
                      fillOpacity={0.65}
                    />
                  )}
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: COLORS.ink }} />
                  <YAxis domain={[0, 20]} unit="%" tick={{ fontSize: 11, fill: COLORS.ink }} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const d = payload[0].payload as (typeof retentionChartData)[number];
                      return (
                        <div className="rounded-lg border border-cloudBorder bg-white p-2.5 text-xs shadow-md">
                          <div className="font-semibold text-ink">Cohort {d.cohort_week}</div>
                          <div className="mt-0.5 text-ink/75">
                            Users: <span className="font-mono">{formatInt(d.cohort_users)}</span>
                          </div>
                          <div className="mt-1 space-y-0.5">
                            <div className="text-ink">
                              Retention 7d: <strong className="font-mono">{formatDec(d.retention_7d_pct)}%</strong>{' '}
                              ({formatInt(d.retained_7d_users)})
                            </div>
                            <div className="text-sealVermilion">
                              Retention 30d: <strong className="font-mono">{formatDec(d.retention_30d_pct)}%</strong>{' '}
                              ({formatInt(d.retained_30d_users)})
                            </div>
                          </div>
                          <div className="mt-1 border-t border-cloudBorder pt-1 text-[11px] font-medium text-amber-900">
                            {d.maturityText}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    y={webRetention.mature_30d_retention_pct}
                    stroke={COLORS.vermilion}
                    strokeDasharray="4 4"
                    strokeOpacity={0.6}
                  />
                  <ReferenceLine
                    y={webRetention.mature_7d_retention_pct}
                    stroke={COLORS.ink}
                    strokeDasharray="4 4"
                    strokeOpacity={0.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="retention_30d_pct"
                    name="Retention 30d %"
                    stroke={COLORS.vermilion}
                    fill={COLORS.vermilion}
                    fillOpacity={0.12}
                    strokeWidth={2.2}
                  />
                  <Area
                    type="monotone"
                    dataKey="retention_7d_pct"
                    name="Retention 7d %"
                    stroke={COLORS.ink}
                    fill={COLORS.ink}
                    fillOpacity={0.1}
                    strokeWidth={2.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-auto pt-3">
              <div className="flex items-start gap-2 rounded-lg border border-cloudBorder bg-ricePaper/70 px-3 py-2 text-xs text-ink/80">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-800" />
                <span>
                  Cohort cao điểm mùa lễ (2020-12-07 → 2020-12-28) kéo tỷ lệ quay lại 30 ngày giảm từ{' '}
                  <strong>16,81%</strong> (tuần 09/11) xuống <strong>6,62%</strong> (tuần 28/12), cho thấy
                  traffic mua quà ngắn hạn khó giữ chân tự nhiên. Các tuần từ 2021-01-04 là{' '}
                  <em>partial maturity</em> nên bị loại khỏi mẫu số trung bình mature.
                </span>
              </div>
            </div>
          </article>
        </div>

        {/* Recharts #3 — 92-Day Holiday Traffic & Conversion Dynamics */}
        <article className="mt-5 rounded-xl border border-cloudBorder bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="font-serif text-lg font-semibold text-ink">
                Động lực Traffic &amp; Chuyển đổi trong 92 ngày mùa lễ (2020-11-01 → 2021-01-31)
              </h4>
              <p className="text-xs text-ink/75">
                Trục trái: số phiên/ngày (vùng xám). Trục phải: tỷ lệ Session → Purchase (đường đỏ). Đỉnh lưu
                lượng rơi vào <strong className="text-ink">{dailyPeak.date}</strong> với{' '}
                <strong className="text-ink">{formatInt(dailyPeak.sessions)}</strong> phiên (gấp{' '}
                {formatDec(peakMultiple, 2)}× TB ngày).
              </p>
            </div>
            <span className="rounded bg-ricePaper px-2 py-0.5 font-mono text-[10px] font-semibold text-ink/80">
              Chart 1A-3
            </span>
          </div>

          <div className="mt-3 h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={dailyChartData}
                margin={{ top: 12, right: 8, left: -6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                <XAxis
                  dataKey="label"
                  interval={9}
                  tick={{ fontSize: 10, fill: COLORS.ink }}
                />
                <YAxis
                  yAxisId="left"
                  domain={[0, 8200]}
                  tick={{ fontSize: 10, fill: COLORS.ink }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 3.2]}
                  unit="%"
                  tick={{ fontSize: 10, fill: COLORS.vermilion }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const d = payload[0].payload as (typeof dailyChartData)[number];
                    return (
                      <div className="rounded-lg border border-cloudBorder bg-white p-2.5 text-xs shadow-md">
                        <div className="font-semibold text-ink">Ngày {d.event_date}</div>
                        <div className="mt-1 space-y-0.5 text-ink/80">
                          <div>
                            Sessions: <strong className="font-mono text-ink">{formatInt(d.sessions)}</strong>
                          </div>
                          <div>
                            Users: <strong className="font-mono text-ink">{formatInt(d.users)}</strong>
                          </div>
                          <div>
                            Purchases:{' '}
                            <strong className="font-mono text-ink">{formatInt(d.purchase_sessions)}</strong>
                          </div>
                          <div className="text-sealVermilion">
                            Session → Purchase:{' '}
                            <strong className="font-mono">{formatDec(d.session_to_purchase_pct)}%</strong>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine
                  yAxisId="left"
                  y={dailyPeak.daily_avg_sessions}
                  stroke={COLORS.slate}
                  strokeDasharray="4 4"
                  label={{
                    value: `TB ${formatInt(Math.round(dailyPeak.daily_avg_sessions))}`,
                    position: 'insideTopLeft',
                    fontSize: 10,
                    fill: COLORS.slate,
                  }}
                />
                <ReferenceLine
                  yAxisId="left"
                  x={shortDate(dailyPeak.date)}
                  stroke={COLORS.amber}
                  strokeDasharray="4 3"
                  label={{
                    value: `Peak 08/12 (${formatInt(dailyPeak.sessions)})`,
                    position: 'top',
                    fontSize: 10,
                    fill: COLORS.amber,
                  }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="sessions"
                  name="Sessions / ngày"
                  stroke={COLORS.slate}
                  fill={COLORS.softInk}
                  fillOpacity={0.55}
                  strokeWidth={1.6}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="session_to_purchase_pct"
                  name="Session → Purchase %"
                  stroke={COLORS.vermilion}
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Traffic Medium Quick Strip */}
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {trafficMediumTop.map((m) => (
              <div
                key={m.traffic_medium}
                className="rounded-lg border border-cloudBorder bg-ricePaper/55 px-3 py-2 text-xs"
              >
                <div className="truncate font-mono text-[11px] font-semibold text-ink">
                  {m.traffic_medium}
                </div>
                <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[11px] text-ink/75">
                  <span>{formatInt(m.total_sessions)} ph.</span>
                  <span className="font-mono font-semibold text-sealVermilion">
                    {formatDec(m.session_to_purchase_pct)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>

      {/* ====================================================================
          PART 1B — Olist Brazilian E-Commerce
      ==================================================================== */}
      <div className="mt-10 border-t border-cloudBorder pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sealVermilion text-ricePaper">
              <Package className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                Phần 1B — Olist Brazilian E-Commerce (Post-purchase &amp; SLA Cliff)
              </h3>
              <p className="text-xs text-ink/75">
                Kaggle Real Public Dataset · {formatInt(olistVol.total_orders)} đơn hàng thật · Khóa khách thực{' '}
                <code className="rounded bg-ricePaper px-1 font-mono text-[11px] text-ink">
                  customer_unique_id
                </code>
              </p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
            Verified Olist Summary
          </span>
        </div>

        {/* Olist KPI Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Tổng đơn / Đã giao</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-ink">
              {formatInt(olistVol.total_orders)}
            </div>
            <div className="mt-0.5 text-[11px] text-ink/75">
              {formatInt(olistVol.delivered_orders)} đã giao thành công
            </div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Khách thực (unique_id)</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-ink">
              {formatInt(olistVol.unique_customers_by_unique_id)}
            </div>
            <div className="mt-0.5 text-[11px] text-ink/75">
              vs {formatInt(olistVol.customer_id_rows)} dòng customer_id
            </div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Hủy / Không giao được</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-ink">
              {formatInt(olistVol.unfulfilled_canceled_or_unavailable)}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-ink/80">
              {formatDec(olistVol.unfulfilled_rate_pct)}% tổng đơn
            </div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Tỷ lệ giao trễ toàn kỳ</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-sealVermilion">
              {formatDec(slaCliff.overall_late_delivery_share_pct)}%
            </div>
            <div className="mt-0.5 text-[11px] text-ink/75">Thực giao &gt; ngày dự kiến</div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Repeat Rate (unique_id)</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-emerald-800">
              {formatDec(repeatPurchase.overall_repeat_customer_pct)}%
            </div>
            <div className="mt-0.5 text-[11px] text-ink/75">
              30d: <strong>{formatDec(repeatPurchase.mature_30d_repeat_pct)}%</strong> · 90d:{' '}
              <strong>{formatDec(repeatPurchase.mature_90d_repeat_pct)}%</strong>
            </div>
          </div>

          <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5">
            <div className="text-[11px] font-medium text-ink/75">Độ lệch AOV (BRL)</div>
            <div className="mt-1 font-serif text-xl font-semibold text-ink">
              {formatDec(unitEcon.aov_mean_brl)}{' '}
              <span className="text-xs font-normal text-ink/75">Mean</span>
            </div>
            <div className="mt-0.5 text-[11px] text-ink/75">
              Median <strong>{formatDec(unitEcon.aov_median_brl)}</strong> · P95{' '}
              <strong>{formatDec(unitEcon.aov_p95_brl)}</strong>
            </div>
          </div>
        </div>

        {/* Recharts #4 — SLA Delivery Delay Cliff */}
        <article className="mt-5 rounded-xl border border-cloudBorder bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sealVermilion">
                <TrendingDown className="h-4 w-4" />
                Ngưỡng gãy chất lượng giao hàng (SLA Delivery Delay Cliff)
              </div>
              <h4 className="mt-1 font-serif text-lg font-semibold text-ink sm:text-xl">
                Dữ liệu quan sát Olist: đơn trễ 4–7 ngày gắn liền với mức điểm đánh giá thấp hơn
                (2,32★ vs 4,29★ đúng hạn; 53,02% đánh giá 1★)
              </h4>
            </div>
            <span className="rounded bg-ricePaper px-2 py-0.5 font-mono text-[10px] font-semibold text-ink/80">
              Chart 1B-1
            </span>
          </div>

          <div className="mt-3 h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={slaChartData}
                margin={{ top: 12, right: 12, left: -12, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: COLORS.ink }} />
                <YAxis
                  yAxisId="left"
                  domain={[0, 5]}
                  tick={{ fontSize: 11, fill: COLORS.ink }}
                  label={{
                    value: 'Avg ★',
                    angle: -90,
                    position: 'insideLeft',
                    offset: 18,
                    fontSize: 10,
                    fill: COLORS.ink,
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 80]}
                  unit="%"
                  tick={{ fontSize: 11, fill: COLORS.vermilion }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const d = payload[0].payload as (typeof slaChartData)[number];
                    return (
                      <div className="rounded-lg border border-cloudBorder bg-white p-2.5 text-xs shadow-md">
                        <div className="font-semibold text-ink">{d.bucket}</div>
                        <div className="mt-0.5 text-ink/75">
                          Số đơn: <span className="font-mono">{formatInt(d.orders)}</span> ({formatDec(d.share_pct)}%)
                        </div>
                        <div className="mt-1 space-y-0.5">
                          <div className="text-ink">
                            Avg Review Score:{' '}
                            <strong className="font-mono">{d.avg_review_score.toFixed(3)}★</strong>
                          </div>
                          <div className="text-sealVermilion">
                            Tỷ lệ đánh giá 1★:{' '}
                            <strong className="font-mono">{formatDec(d.pct_1_star)}%</strong>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  yAxisId="right"
                  dataKey="pct_1_star"
                  name="Tỷ lệ đánh giá 1★ (%)"
                  fill={COLORS.vermilion}
                  fillOpacity={0.85}
                  radius={[4, 4, 0, 0]}
                  barSize={44}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="avg_review_score"
                  name="Điểm đánh giá TB (★)"
                  stroke={COLORS.ink}
                  strokeWidth={3}
                  dot={{ r: 5, fill: COLORS.ink, stroke: '#FFFFFF', strokeWidth: 1.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {slaChartData.map((b) => (
              <div
                key={b.bucket}
                className="rounded-lg border border-cloudBorder bg-ricePaper/55 px-3 py-2 text-xs"
              >
                <div className="font-semibold text-ink">{b.shortLabel}</div>
                <div className="mt-0.5 text-[11px] text-ink/75">
                  {formatInt(b.orders)} đơn ({formatDec(b.share_pct)}%)
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[11px]">
                  <span className="font-semibold text-ink">{b.avg_review_score.toFixed(3)}★</span>
                  <span className="font-semibold text-sealVermilion">
                    1★: {formatDec(b.pct_1_star)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* Recharts #5 — Payment Mix & AOV Skew + Top Categories */}
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Payment Mix */}
          <article className="flex flex-col rounded-xl border border-cloudBorder bg-white p-4 sm:p-5 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-sealVermilion" />
                <h4 className="font-serif text-lg font-semibold text-ink">
                  Cơ cấu phương thức thanh toán (Payment Mix)
                </h4>
              </div>
              <span className="rounded bg-ricePaper px-2 py-0.5 font-mono text-[10px] font-semibold text-ink/80">
                Chart 1B-2
              </span>
            </div>
            <p className="mt-1 text-xs text-ink/75">
              Thẻ tín dụng chiếm gần 3/4 số giao dịch (TB 3,51 kỳ trả góp), cho thấy tâm lý chia nhỏ rủi
              ro thanh toán khi giá trị đơn tăng cao.
            </p>

            <div className="mt-3 h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={paymentChartData}
                  layout="vertical"
                  margin={{ top: 6, right: 24, left: 16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis type="number" domain={[0, 85]} unit="%" tick={{ fontSize: 11, fill: COLORS.ink }} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={84}
                    tick={{ fontSize: 11, fill: COLORS.ink }}
                  />
                  <Tooltip
                    formatter={(val: number | string) => [`${Number(val).toFixed(2)}%`, 'Tỷ trọng giao dịch']}
                    contentStyle={{ fontSize: 12, borderColor: COLORS.grid, borderRadius: 8 }}
                  />
                  <Bar dataKey="tx_share_pct" name="Tỷ trọng %" radius={[0, 4, 4, 0]} barSize={26}>
                    {paymentChartData.map((entry, idx) => (
                      <Cell
                        key={entry.payment_type}
                        fill={idx === 0 ? COLORS.ink : idx === 1 ? COLORS.vermilion : COLORS.amber}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-2 overflow-x-auto rounded-lg border border-cloudBorder">
              <table className="w-full text-left text-xs">
                <thead className="bg-ricePaper text-[11px] font-semibold text-ink/80">
                  <tr>
                    <th className="px-3 py-1.5">Phương thức</th>
                    <th className="px-3 py-1.5 text-right">Giao dịch</th>
                    <th className="px-3 py-1.5 text-right">Tỷ trọng</th>
                    <th className="px-3 py-1.5 text-right">Trả góp TB</th>
                    <th className="px-3 py-1.5 text-right">Giá trị (BRL)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cloudBorder/70">
                  {paymentChartData.map((p) => (
                    <tr key={p.payment_type} className="bg-white">
                      <td className="px-3 py-1.5 font-medium text-ink">{p.label}</td>
                      <td className="px-3 py-1.5 text-right font-mono text-ink/80">
                        {formatInt(p.tx_count)}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-semibold text-ink">
                        {formatDec(p.tx_share_pct)}%
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-ink/80">
                        {formatDec(p.avg_installments, 2)}x
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-ink/80">
                        {formatDec(p.valueMillionBrl, 2)}M
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {notDefinedPayment && (
              <p className="mt-2 text-[11px] text-ink/75">
                Ghi chú làm sạch: Đã loại hiển thị biểu đồ cho{' '}
                <strong className="font-mono">{notDefinedPayment.tx_count}</strong> giao dịch{' '}
                <code className="font-mono">not_defined</code> (0,00%, 0 BRL).
              </p>
            )}
          </article>

          {/* AOV Skew + Top Categories */}
          <article className="flex flex-col rounded-xl border border-cloudBorder bg-white p-4 sm:p-5 lg:col-span-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h4 className="font-serif text-lg font-semibold text-ink">
                Phân phối lệch phải AOV (BRL)
              </h4>
              <span className="rounded bg-ricePaper px-2 py-0.5 font-mono text-[10px] font-semibold text-ink/80">
                Chart 1B-3
              </span>
            </div>
            <p className="mt-1 text-xs text-ink/75">
              Mean ({formatDec(unitEcon.aov_mean_brl)}) cao hơn Median ({formatDec(unitEcon.aov_median_brl)}) tới{' '}
              <strong className="text-ink">+{formatDec(meanOverMedianPct, 1)}%</strong> do đuôi đơn giá trị lớn
              (P95 = {formatDec(unitEcon.aov_p95_brl)} BRL).
            </p>

            <div className="mt-3 h-48 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={aovSkewData} margin={{ top: 8, right: 12, left: -8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: COLORS.ink }} />
                  <YAxis domain={[0, 500]} tick={{ fontSize: 10, fill: COLORS.ink }} />
                  <Tooltip
                    formatter={(val: number | string) => [`${formatDec(Number(val))} BRL`, 'AOV']}
                    contentStyle={{ fontSize: 12, borderColor: COLORS.grid, borderRadius: 8 }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={46}>
                    {aovSkewData.map((entry) => (
                      <Cell key={entry.label} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 border-t border-cloudBorder pt-3">
              <div className="text-xs font-semibold text-ink">Top 5 ngành hàng theo GMV (BRL)</div>
              <div className="mt-2 space-y-1.5">
                {topCategories.map((cat, index) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between gap-2 rounded-md bg-ricePaper/60 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-sealVermilion">
                        0{index + 1}
                      </span>
                      <span className="truncate font-medium text-ink">
                        {CATEGORY_LABELS[cat.category] ?? cat.category}
                      </span>
                    </div>
                    <div className="shrink-0 font-mono text-[11px] text-ink/80">
                      {formatDec(cat.gmv_brl / 1_000_000, 2)}M · {formatInt(cat.items_sold)} sp
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </div>
      </div>

      {/* Data Hygiene & Explicit No-Inventory (HTK) Box */}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
            <Database className="h-4 w-4 text-sealVermilion" />
            Data Hygiene đã xử lý (Olist &amp; GA4 BigQuery)
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink/85">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>
                <strong>Olist Duplicate Reviews:</strong> Khử trùng{' '}
                <strong className="font-mono text-ink">
                  {formatInt(olistHygiene.duplicate_order_reviews_deduped)}
                </strong>{' '}
                bản ghi đánh giá lặp theo <code className="font-mono">order_id</code> trước khi tính SLA Cliff.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>
                <strong>Olist Missing Timestamps:</strong> Ghi nhận{' '}
                <strong className="font-mono text-ink">
                  {formatInt(olistHygiene.orders_missing_approved_at)}
                </strong>{' '}
                đơn thiếu <code className="font-mono">order_approved_at</code> và{' '}
                <strong className="font-mono text-ink">
                  {formatInt(olistHygiene.delivered_orders_missing_timestamp)}
                </strong>{' '}
                đơn <code className="font-mono">delivered</code> thiếu timestamp giao hàng thực tế.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>
                <strong>GA4 Session Keying:</strong> Ghép khóa phiên duy nhất bằng{' '}
                <code className="rounded bg-white px-1 font-mono text-[11px] text-ink">
                  CONCAT(user_pseudo_id, &apos;-&apos;, ga_session_id)
                </code>{' '}
                từ <code className="font-mono">UNNEST(event_params)</code> để chống đếm gộp phiên giữa các
                người dùng khác nhau.
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-amber-400/70 bg-amber-50/80 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-950">
            <AlertTriangle className="h-4 w-4 text-amber-800" />
            Giới hạn phạm vi dữ liệu công khai (Explicit Limitation)
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-amber-950 sm:text-sm">
            <strong>Olist bắt đầu từ lúc tạo đơn nên không có bảng tồn kho (HTK / inventory).</strong> Do
            đó, phân tích Olist chỉ bao quát hành trình <em>post-purchase</em> (hủy đơn, thanh toán, mua lại
            qua <code className="font-mono text-xs">customer_unique_id</code> và SLA giao hàng).
          </p>
          <p className="mt-2 text-xs leading-relaxed text-amber-900">
            Ngược lại, dữ liệu GA4 chỉ có clickstream trước và tại thời điểm mua (không có hậu cần giao
            hàng). Việc kết hợp cả 2 dataset giúp bao phủ đủ hai đầu phễu nhưng vẫn trung thực tuyệt đối với
            những gì dữ liệu gốc thực sự chứa.
          </p>
        </div>
      </div>

      {/* Cross-Chapter Storyline Bridge */}
      <div className="mt-6 rounded-xl border border-ink/15 bg-ricePaper/85 p-4 sm:p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
          <ShieldCheck className="h-4 w-4 text-sealVermilion" />
          Cầu nối mạch kể xuyên suốt 3 chương (Storyline Bridge)
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-cloudBorder bg-white p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-ink">
              <span className="rounded bg-ink px-1.5 py-0.5 font-mono text-[10px] text-ricePaper">
                01
              </span>
              Real Pain Points (GA4 &amp; Olist)
            </div>
            <ul className="mt-2 space-y-1 text-xs text-ink/80">
              <li>• Mobile chiếm 39,76% phiên (CVR nhỉnh hơn Desktop).</li>
              <li>• Web retention 30d rớt mạnh mùa cao điểm (16,81% → 6,62%).</li>
              <li>• Đơn trễ giao 4–7d gắn liền với mức điểm đánh giá thấp hơn (2,32★ vs 4,29★; 53,02% vs 6,59% 1★).</li>
              <li>• Mua lại thật Olist chỉ 3,04% · AOV lệch phải mạnh.</li>
            </ul>
          </div>

          <div className="relative rounded-lg border border-sealVermilion/30 bg-white p-3.5">
            <div className="hidden md:flex absolute -left-3 top-1/2 -translate-y-1/2 h-6 w-6 items-center justify-center rounded-full border border-cloudBorder bg-white text-sealVermilion">
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-sealVermilion">
              <span className="rounded bg-sealVermilion px-1.5 py-0.5 font-mono text-[10px] text-ricePaper">
                02
              </span>
              Product &amp; 3-Tier Zero-PII Schema
            </div>
            <ul className="mt-2 space-y-1 text-xs text-ink/80">
              <li>• Thiết kế Room Visualizer + Configurator + 8 web_events sạch PII.</li>
              <li>• Kho 3 tầng: OLTP + PII Vault → Star Schema (Revenue-only) → 14 metrics chuẩn.</li>
              <li>• Khóa ràng buộc Single-Artisan và chặn lộ dữ liệu cá nhân ngay tầng DDL.</li>
            </ul>
          </div>

          <div className="relative rounded-lg border border-amber-700/35 bg-white p-3.5">
            <div className="hidden md:flex absolute -left-3 top-1/2 -translate-y-1/2 h-6 w-6 items-center justify-center rounded-full border border-cloudBorder bg-white text-amber-800">
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <span className="rounded bg-amber-800 px-1.5 py-0.5 font-mono text-[10px] text-ricePaper">
                03
              </span>
              Simulated Experimentation Lab
            </div>
            <ul className="mt-2 space-y-1 text-xs text-ink/80">
              <li>• Kịch bản 1: Lệch tỷ lệ phân bổ 3 ngày đầu (tự phát hiện bằng chi-square theo ngày).</li>
              <li>
                • Kịch bản 2: LCP Mobile +{abTestSummary.exp_visualizer_cta_v1.guardrail_low_end_mobile_lcp.delta_lcp_ms}ms
                (bảo vệ kênh ~40% traffic CVR cao).
              </li>
              <li>• Kịch bản 3: Phân tích phân nhóm New vs Returning (khám phá / exploratory) ở thí nghiệm Freeship trả trước.</li>
              <li>• Kịch bản 4: Webhook retry &amp; quá tải 120 đơn/tháng gây trễ SLA &gt;96h.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
