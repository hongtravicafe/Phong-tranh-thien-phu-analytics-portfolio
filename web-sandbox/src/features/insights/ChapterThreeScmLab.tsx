import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Gauge,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { formatVnd } from '../../lib/pricing';
import { abTestSummary, dailyDq, formatPValue, formatSignedPp } from './data';

const COLORS = {
  control: '#181A1F',
  treatment: '#C8282B',
  amber: '#B45309',
  grid: '#E4DACB',
};

export function ChapterThreeScmLab() {
  const { counts, checks, messiness_and_anomalies: messiness } = dailyDq;
  const visExp = abTestSummary.exp_visualizer_cta_v1;
  const prepaidExp = abTestSummary.exp_prepaid_freeship_copy_v1;

  // Scenario 1: Daily auto-detected SRM skew days vs Clean Window share
  const srmDailyData = (visExp.srm.daily_anomalies ?? []).map((day) => ({
    label: day.date,
    control: day.control,
    treatment: day.treatment,
    controlSharePct: Number((day.control_share * 100).toFixed(2)),
    pValue: formatPValue(day.p_value),
  }));

  const bugTotal = visExp.srm.detected_srm_control + visExp.srm.detected_srm_treatment;
  const cleanTotal = visExp.srm.clean_window_control + visExp.srm.clean_window_treatment;

  const srmWindowShareData = [
    {
      window: `Skew Window (${visExp.srm.detected_srm_start_date?.slice(5) ?? ''}..${visExp.srm.detected_srm_end_date?.slice(5) ?? ''})`,
      controlShare: bugTotal > 0 ? Number(((visExp.srm.detected_srm_control / bugTotal) * 100).toFixed(2)) : 0,
      treatmentShare: bugTotal > 0 ? Number(((visExp.srm.detected_srm_treatment / bugTotal) * 100).toFixed(2)) : 0,
    },
    {
      window: `Clean Window (>= ${visExp.srm.clean_window_start_date?.slice(5) ?? ''})`,
      controlShare: cleanTotal > 0 ? Number(((visExp.srm.clean_window_control / cleanTotal) * 100).toFixed(2)) : 0,
      treatmentShare: cleanTotal > 0 ? Number(((visExp.srm.clean_window_treatment / cleanTotal) * 100).toFixed(2)) : 0,
    },
  ];

  // Scenario 2: Visualizer Adoption, Order CVR, Non-low-end & Low-end Bounce
  const visMetricsData = [
    {
      metric: 'Visualizer Adoption',
      control: visExp.primary_visualizer_adoption.control_pct_2d,
      treatment: visExp.primary_visualizer_adoption.treatment_pct_2d,
    },
    {
      metric: 'Order Conversion',
      control: visExp.primary_order_conversion_overall.control_pct_2d,
      treatment: visExp.primary_order_conversion_overall.treatment_pct_2d,
    },
    {
      metric: 'Non-Low-End Order',
      control: visExp.segment_non_low_end_order.control_pct_2d,
      treatment: visExp.segment_non_low_end_order.treatment_pct_2d,
    },
    {
      metric: 'Low-End Bounce',
      control: visExp.guardrail_low_end_mobile_bounce.control_pct_2d,
      treatment: visExp.guardrail_low_end_mobile_bounce.treatment_pct_2d,
    },
  ];

  const lcpChartData = [
    {
      group: 'Control',
      lcpMs: visExp.guardrail_low_end_mobile_lcp.control_mean_lcp_ms,
    },
    {
      group: 'Treatment',
      lcpMs: visExp.guardrail_low_end_mobile_lcp.treatment_mean_lcp_ms,
    },
  ];

  // Scenario 3: New vs Returning Subgroup Analysis (Exploratory)
  const hteChartData = [
    {
      metric: 'External Prepaid 100%',
      control: prepaidExp.external_prepaid_100_share.control_pct_2d,
      treatment: prepaidExp.external_prepaid_100_share.treatment_pct_2d,
    },
    {
      metric: 'Overall Checkout→Order',
      control: prepaidExp.guardrail_checkout_to_order_overall.control_pct_2d,
      treatment: prepaidExp.guardrail_checkout_to_order_overall.treatment_pct_2d,
    },
    {
      metric: 'New Visitors C→O',
      control: prepaidExp.hte_checkout_new_visitors.control_pct_2d,
      treatment: prepaidExp.hte_checkout_new_visitors.treatment_pct_2d,
    },
    {
      metric: 'Returning Visitors C→O',
      control: prepaidExp.hte_checkout_returning_visitors.control_pct_2d,
      treatment: prepaidExp.hte_checkout_returning_visitors.treatment_pct_2d,
    },
  ];

  // Scenario 4: Capacity Overload & SLA Breach
  const capacityChartData = messiness.overloaded_capacity_months.map((row) => ({
    month: row.metric_month.slice(0, 7),
    orders: row.active_production_orders,
    cap: row.monthly_capacity_cap,
    slaBreachPct: Number((row.sla_breach_rate * 100).toFixed(2)),
    avgHours: row.avg_hours_to_deliver,
  }));

  const codMetric = prepaidExp.external_cod_refusal_rate;
  const retMetric = prepaidExp.hte_checkout_returning_visitors;
  const newMetric = prepaidExp.hte_checkout_new_visitors;
  const pilotPlan = prepaidExp.pilot_sample_size_plan;
  const bounceMetric = visExp.guardrail_low_end_mobile_bounce;

  return (
    <section
      id="chuong-3"
      className="scroll-mt-24 overflow-x-hidden rounded-2xl border border-cloudBorder bg-white/90 p-5 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-4 border-b border-cloudBorder/80 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-sealVermilion px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ricePaper">
              Chương 03
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
              Dữ liệu mô phỏng · Sandbox Seed 2027
            </span>
            <span className="font-mono text-xs text-ink/75">analytics-engine/</span>
          </div>
          <h2 className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
            Simulated E-Commerce Experimentation Lab, Daily DQ/SRM &amp; A/B Readout
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm text-ink/75">
            100% số liệu đọc trực tiếp từ <code className="break-all font-mono text-xs">daily_dq_summary.json</code>{' '}
            và <code className="break-all font-mono text-xs">ab_test_summary.json</code>. Đơn vị phân bổ &amp;
            phân tích: <strong>visitor-level (<code className="font-mono text-xs">{visExp.randomization_unit}</code>)</strong>,{' '}
            <code className="font-mono text-xs">within_id_switches = {visExp.within_anonymous_user_id_variant_switch_count}</code>{' '}
            ở cả 2 thí nghiệm.
          </p>
        </div>

        <span className="inline-flex max-w-full shrink-0 items-center gap-1.5 self-start rounded-full border border-emerald-500/40 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          DQ &amp; Zero-PII Check PASS
        </span>
      </div>

      {/* Consistency disclosure */}
      <div className="mt-4 rounded-xl border border-cloudBorder bg-ricePaper/70 px-4 py-2.5 text-xs text-ink/80">
        <strong>Phạm vi nhất quán biến thể:</strong> {visExp.consistency_note}
      </div>

      {/* Top KPI Strip */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/60 p-3.5">
          <div className="text-[11px] font-medium text-ink/75">total_web_events</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-ink">
            {counts.total_web_events.toLocaleString('vi-VN')}
          </div>
        </div>
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/60 p-3.5">
          <div className="text-[11px] font-medium text-ink/75">total_sessions</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-ink">
            {counts.total_sessions.toLocaleString('vi-VN')}
          </div>
        </div>
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/60 p-3.5">
          <div className="text-[11px] font-medium text-ink/75">total_orders</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-ink">
            {counts.total_orders.toLocaleString('vi-VN')}
          </div>
        </div>
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/60 p-3.5">
          <div className="text-[11px] font-medium text-ink/75">realized_revenue_vnd</div>
          <div className="mt-1 font-serif text-xl font-semibold text-sealVermilion">
            {formatVnd(counts.realized_revenue_vnd)}
          </div>
        </div>
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/60 p-3.5">
          <div className="text-[11px] font-medium text-ink/75">duplicate_event_uuids</div>
          <div className="mt-1 flex items-center gap-1.5 font-serif text-2xl font-semibold text-emerald-800">
            {checks.duplicate_event_uuids}
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/60 p-3.5">
          <div className="text-[11px] font-medium text-ink/75">zero_pii_leak_ok</div>
          <div className="mt-1 flex items-center gap-1.5 font-serif text-lg font-semibold text-emerald-800">
            {checks.zero_pii_leak_ok ? 'TRUE' : 'FALSE'}
          </div>
          <div className="text-[10px] text-ink/75">{checks.regex_pii_hits} regex PII hits</div>
        </div>
      </div>

      {/* Scenario 1: SRM Skew auto-detected daily */}
      <article className="mt-6 rounded-xl border border-cloudBorder bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sealVermilion">
              <ShieldAlert className="h-4 w-4" />
              Kịch bản 1 — Sample Ratio Mismatch (Tự động phát hiện theo ngày)
            </div>
            <h3 className="mt-1 break-words font-serif text-xl font-semibold text-ink">
              exp_visualizer_cta_v1: {visExp.srm.detected_srm_days_count} ngày đầu lệch tỷ lệ chia nhóm
              (phát hiện tự động bằng kiểm định chi-square theo ngày)
            </h3>
          </div>
          <div className="flex min-w-0 flex-wrap gap-2 text-xs">
            <span className="max-w-full break-words rounded-full border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-800">
              Full (visitors): {visExp.srm.full_window_control.toLocaleString('en-US')} /{' '}
              {visExp.srm.full_window_treatment.toLocaleString('en-US')} (p ={' '}
              {formatPValue(visExp.srm.full_window_p_value)})
            </span>
            <span className="max-w-full break-words rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
              Clean (&gt;= {visExp.srm.clean_window_start_date}):{' '}
              {visExp.srm.clean_window_control.toLocaleString('en-US')} /{' '}
              {visExp.srm.clean_window_treatment.toLocaleString('en-US')} (p ={' '}
              {formatPValue(visExp.srm.clean_window_p_value)} PASS)
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-medium text-ink/75">
              Số visitors Control vs Treatment trong cửa sổ lệch ({visExp.srm.detected_srm_start_date} →{' '}
              {visExp.srm.detected_srm_end_date}, alpha = 0.001, không hardcode ngày)
            </p>
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={srmDailyData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis tick={{ fontSize: 11, fill: COLORS.control }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="control" name="Control visitors" fill={COLORS.control} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="treatment" name="Treatment visitors" fill={COLORS.treatment} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="min-w-0">
            <p className="mb-2 text-xs font-medium text-ink/75">
              Tỷ trọng chia nhóm (%) — Cửa sổ lệch vs Cửa sổ sạch (kỳ vọng 50% / 50%)
            </p>
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={srmWindowShareData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="window" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis domain={[0, 80]} unit="%" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <Tooltip formatter={(value: number) => `${value}%`} />
                  <ReferenceLine
                    y={50}
                    stroke={COLORS.amber}
                    strokeDasharray="4 4"
                    label={{ value: '50% Ideal', position: 'insideTopRight', fontSize: 10, fill: COLORS.amber }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="controlShare" name="Control %" fill={COLORS.control} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="treatmentShare" name="Treatment %" fill={COLORS.treatment} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </article>

      {/* Scenario 2: Guardrail LCP Mobile */}
      <article className="mt-6 rounded-xl border border-cloudBorder bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-700">
              <Gauge className="h-4 w-4" />
              Kịch bản 2 — Guardrail Metric Penalty (LCP Low-End Mobile)
            </div>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              Tăng chuyển đổi nhưng đánh đổi +{visExp.guardrail_low_end_mobile_lcp.delta_lcp_ms}ms LCP
              trên thiết bị Mobile cấu hình yếu
            </h3>
          </div>
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
            Power @ 2pp MDE (visitor-level): {(visExp.power_at_2pp_mde * 100).toFixed(2)}%
          </span>
        </div>

        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-950">
          <strong>Lưu ý Statistical Power:</strong> {visExp.power_caveat}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-3">
            <div className="text-[11px] text-ink/75">Visualizer Adoption</div>
            <div className="mt-1 text-lg font-semibold text-emerald-800">
              {formatSignedPp(visExp.primary_visualizer_adoption.diff_pp_2d)}
            </div>
            <div className="text-[11px] text-ink/70">
              {visExp.primary_visualizer_adoption.control_pct_2d.toFixed(2)}% →{' '}
              {visExp.primary_visualizer_adoption.treatment_pct_2d.toFixed(2)}% (p{' '}
              {formatPValue(visExp.primary_visualizer_adoption.p_value)})
            </div>
          </div>
          <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-3">
            <div className="text-[11px] text-ink/75">Order Conversion (Overall)</div>
            <div className="mt-1 text-lg font-semibold text-emerald-800">
              {formatSignedPp(visExp.primary_order_conversion_overall.diff_pp_2d)}
            </div>
            <div className="text-[11px] text-ink/70">
              {visExp.primary_order_conversion_overall.control_pct_2d.toFixed(2)}% →{' '}
              {visExp.primary_order_conversion_overall.treatment_pct_2d.toFixed(2)}% (p ={' '}
              {formatPValue(visExp.primary_order_conversion_overall.p_value)})
            </div>
          </div>
          <div className="rounded-lg border border-red-200 bg-red-50/50 p-3">
            <div className="text-[11px] text-red-900/75">Low-End Mobile Mean LCP</div>
            <div className="mt-1 text-lg font-semibold text-red-800">
              +{visExp.guardrail_low_end_mobile_lcp.delta_lcp_ms}ms
            </div>
            <div className="text-[11px] text-red-900">
              {visExp.guardrail_low_end_mobile_lcp.control_mean_lcp_ms}ms →{' '}
              {visExp.guardrail_low_end_mobile_lcp.treatment_mean_lcp_ms}ms
            </div>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
            <div className="text-[11px] text-amber-950">Low-End Mobile Bounce</div>
            <div className="mt-1 text-lg font-semibold text-amber-900">
              {formatSignedPp(bounceMetric.diff_pp_2d)}
            </div>
            <div className="text-[11px] text-amber-900">
              {bounceMetric.control_pct_2d.toFixed(2)}% → {bounceMetric.treatment_pct_2d.toFixed(2)}%
              (p = {formatPValue(bounceMetric.p_value)}
              {!bounceMetric.statistically_significant ? ' · chưa sig' : ''})
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-5">
          <div className="min-w-0 lg:col-span-3">
            <p className="mb-2 text-xs font-medium text-ink/75">
              So sánh tỷ lệ (%) giữa Control và Treatment (Clean Window, visitor-level)
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={visMetricsData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="metric" tick={{ fontSize: 10.5, fill: COLORS.control }} />
                  <YAxis unit="%" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <Tooltip formatter={(value: number) => `${value.toFixed(2)}%`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="control" name="Control %" fill={COLORS.control} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="treatment" name="Treatment %" fill={COLORS.treatment} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-2">
            <p className="mb-2 text-xs font-medium text-ink/75">
              Low-End Mobile Mean LCP (ms — ngưỡng tốt &lt; 2500ms)
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={lcpChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="group" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis domain={[0, 3200]} unit="ms" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <Tooltip formatter={(value: number) => `${value}ms`} />
                  <ReferenceLine
                    y={2500}
                    stroke={COLORS.amber}
                    strokeDasharray="4 4"
                    label={{ value: '2500ms', position: 'insideTopRight', fontSize: 10, fill: COLORS.amber }}
                  />
                  <Bar dataKey="lcpMs" name="Mean LCP (ms)" fill={COLORS.amber} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-amber-300/70 bg-amber-50 p-3.5 text-xs text-amber-950">
          <strong className="font-semibold">Kết luận phân tích của tác giả (author_recommendation — không phải quyết định tự động của hệ thống):</strong>{' '}
          {visExp.author_recommendation}
        </div>
      </article>

      {/* Scenario 3: New vs Returning Subgroup Analysis (Exploratory) */}
      <article className="mt-6 rounded-xl border border-cloudBorder bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
              <FlaskConical className="h-4 w-4 text-sealVermilion" />
              Kịch bản 3 — Phân tích phân nhóm New vs Returning (khám phá / exploratory)
            </div>
            <h3 className="mt-1 break-words font-serif text-xl font-semibold text-ink">
              exp_prepaid_freeship_copy_v1: Trả trước ngoại tỉnh tăng{' '}
              {formatSignedPp(prepaidExp.external_prepaid_100_share.diff_pp_2d)} (sig); phân rã
              New vs Returning (pre-treatment) cho tín hiệu định hướng ngược chiều
            </h3>
          </div>
          <span className="max-w-full break-words rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            SRM: {prepaidExp.srm.status} (p = {formatPValue(prepaidExp.srm.p_value)})
          </span>
        </div>

        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={hteChartData} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
              <XAxis dataKey="metric" tick={{ fontSize: 11, fill: COLORS.control }} />
              <YAxis unit="%" tick={{ fontSize: 11, fill: COLORS.control }} />
              <Tooltip formatter={(value: number) => `${value.toFixed(2)}%`} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="control" name="Control %" fill={COLORS.control} radius={[4, 4, 0, 0]} />
              <Bar dataKey="treatment" name="Treatment %" fill={COLORS.treatment} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-3 text-xs">
            <div className="text-ink/75">External Prepaid 100% Share</div>
            <div className="mt-1 font-semibold text-emerald-800">
              {prepaidExp.external_prepaid_100_share.control_pct_2d.toFixed(2)}% →{' '}
              {prepaidExp.external_prepaid_100_share.treatment_pct_2d.toFixed(2)}% (
              {formatSignedPp(prepaidExp.external_prepaid_100_share.diff_pp_2d)})
            </div>
            <div className="text-[11px] text-ink/70">
              p = {formatPValue(prepaidExp.external_prepaid_100_share.p_value)}
            </div>
          </div>
          <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-3 text-xs">
            <div className="text-ink/75">Overall Checkout → Order</div>
            <div className="mt-1 font-semibold text-ink">
              {prepaidExp.guardrail_checkout_to_order_overall.control_pct_2d.toFixed(2)}% →{' '}
              {prepaidExp.guardrail_checkout_to_order_overall.treatment_pct_2d.toFixed(2)}% (
              {formatSignedPp(prepaidExp.guardrail_checkout_to_order_overall.diff_pp_2d)})
            </div>
            <div className="text-[11px] text-ink/70">
              p = {formatPValue(prepaidExp.guardrail_checkout_to_order_overall.p_value)} (chưa sig)
            </div>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs">
            <div className="text-amber-950">
              New Visitors C→O ({prepaidExp.hte_sample_counts.new_visitors_share_pct.toFixed(2)}% · pre-treatment)
            </div>
            <div className="mt-1 font-semibold text-amber-900">
              {newMetric.control_pct_2d.toFixed(2)}% → {newMetric.treatment_pct_2d.toFixed(2)}% (
              {formatSignedPp(newMetric.diff_pp_2d)})
            </div>
            <div className="text-[11px] text-amber-900/90">
              n = {prepaidExp.hte_sample_counts.new_visitors_checkout.toLocaleString('en-US')} · p ={' '}
              {formatPValue(newMetric.p_value)}
            </div>
            <div className="mt-1 text-[10.5px] font-medium text-amber-950">
              Tín hiệu định hướng — chưa đạt ý nghĩa thống kê (p &gt; 0.05), cần pilot thêm
            </div>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs">
            <div className="text-amber-950">
              Returning Visitors C→O (
              {prepaidExp.hte_sample_counts.returning_visitors_share_pct.toFixed(2)}% · pre-treatment)
            </div>
            <div className="mt-1 font-semibold text-amber-900">
              {retMetric.control_pct_2d.toFixed(2)}% → {retMetric.treatment_pct_2d.toFixed(2)}% (
              {formatSignedPp(retMetric.diff_pp_2d)})
            </div>
            <div className="text-[11px] text-amber-900/90">
              n = {prepaidExp.hte_sample_counts.returning_visitors_checkout.toLocaleString('en-US')} · p ={' '}
              {formatPValue(retMetric.p_value)}
            </div>
            <div className="mt-1 text-[10.5px] font-medium text-amber-950">
              Tín hiệu định hướng — chưa đạt ý nghĩa thống kê (p &gt; 0.05), cần pilot thêm
            </div>
          </div>
        </div>

        {/* Pilot Sample Size & Runtime Plan (Pre-specified MDE = 5.0 pp) */}
        <div className="mt-4 rounded-xl border border-cloudBorder bg-ricePaper/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-ink">
              Kế hoạch cỡ mẫu vòng Pilot tiếp theo (pre-specified MDE = {pilotPlan.mde_pp.toFixed(1)} pp · α ={' '}
              {pilotPlan.alpha} · Power = {(pilotPlan.power * 100).toFixed(0)}%)
            </div>
            <span className="rounded-full border border-cloudBorder bg-white px-2.5 py-0.5 text-[10.5px] font-medium text-ink/75">
              Thời lượng hiện tại: {pilotPlan.experiment_duration_days} ngày
            </span>
          </div>
          <p className="mt-1 text-[11px] text-ink/75">{pilotPlan.basis_note}</p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[
              { label: 'New Visitors (pre-treatment)', data: pilotPlan.new_visitors },
              { label: 'Returning Visitors (pre-treatment)', data: pilotPlan.returning_visitors },
            ].map((item) => (
              <div
                key={item.label}
                className="min-w-0 rounded-lg border border-cloudBorder bg-white p-3 text-xs"
              >
                <div className="font-semibold text-ink">{item.label}</div>
                <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-ink/80">
                  <div>
                    p0 (Control): <strong>{item.data.p0_control_pct_2d.toFixed(2)}%</strong>
                  </div>
                  <div>
                    Cần/nhánh: <strong>{item.data.required_n_per_arm.toLocaleString('en-US')}</strong>
                  </div>
                  <div>
                    Tổng n cần: <strong>{item.data.required_total_n.toLocaleString('en-US')}</strong>
                  </div>
                  <div>
                    Đã có: <strong>{item.data.observed_total_n.toLocaleString('en-US')}</strong> (
                    {item.data.observed_daily_checkout_visitors.toFixed(2)}/ngày)
                  </div>
                </div>
                <div className="mt-2 border-t border-cloudBorder/70 pt-1.5 text-[11px] font-semibold text-sealVermilion">
                  Ước tính thời gian chạy: {item.data.estimated_runtime_days.toLocaleString('en-US')} ngày (~
                  {item.data.estimated_runtime_months.toFixed(1)} tháng)
                </div>
              </div>
            ))}
          </div>

          <p className="mt-2.5 rounded-lg border border-cloudBorder/80 bg-white/80 px-3 py-2 text-[11px] leading-relaxed text-ink/80">
            <strong>Lưu ý thời lượng Pilot:</strong> {pilotPlan.fresh_pilot_note}
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2 rounded-lg border border-ink/15 bg-ricePaper/80 p-3.5 text-xs text-ink">
          <div>
            <strong className="font-semibold text-sealVermilion">
              Kết luận phân tích của tác giả (author_recommendation — không phải quyết định tự động của hệ thống):
            </strong>{' '}
            {prepaidExp.author_recommendation}
          </div>
          <div className="text-ink/80">
            <strong>External COD Refusal Rate (Fisher&apos;s Exact Test — 2 phía):</strong>{' '}
            {codMetric.control_pct_2d.toFixed(2)}% → {codMetric.treatment_pct_2d.toFixed(2)}% (
            {formatSignedPp(codMetric.diff_pp_2d)}, OR = {codMetric.odds_ratio.toFixed(4)}, p ={' '}
            {formatPValue(codMetric.p_value)}
            {!codMetric.statistically_significant ? ' · chưa đạt α = 0.05' : ''}).{' '}
            {codMetric.evidence_note}
          </div>
          <div className="border-t border-cloudBorder pt-2 text-[11px] text-ink/75">
            <strong>Cơ cấu mẫu &amp; Cơ sở phân loại:</strong> Visitor-level (
            <code className="font-mono">{prepaidExp.randomization_unit}</code>);{' '}
            {prepaidExp.hte_sample_counts.total_checkout_visitors.toLocaleString('en-US')} checkout
            visitors gồm <strong>{prepaidExp.hte_sample_counts.new_visitors_share_pct.toFixed(2)}% New</strong>{' '}
            ({prepaidExp.hte_sample_counts.new_visitors_checkout.toLocaleString('en-US')}) và{' '}
            <strong>{prepaidExp.hte_sample_counts.returning_visitors_share_pct.toFixed(2)}% Returning</strong>{' '}
            ({prepaidExp.hte_sample_counts.returning_visitors_checkout.toLocaleString('en-US')}) —{' '}
            <code className="break-all font-mono text-[10.5px]">pre_treatment_first_exposure</code>{' '}
            (so sánh lần đầu tiếp xúc thí nghiệm với toàn bộ lịch sử <code className="font-mono">page_view</code>).
          </div>
        </div>
      </article>

      {/* Scenario 4: Data Messiness & Peak Capacity SLA (>96h) */}
      <article className="mt-6 rounded-xl border border-cloudBorder bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-800">
              <AlertTriangle className="h-4 w-4" />
              Kịch bản 4 — Data Messiness &amp; Peak Capacity SLA (&gt;96h)
            </div>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              Chặn trùng webhook, null UTM và {messiness.overloaded_capacity_months.length} tháng
              đạt/vượt ngưỡng 80% công suất (96/120 đơn sản xuất)
            </h3>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-ricePaper px-3 py-1 text-xs font-medium text-ink">
            <TrendingUp className="h-3.5 w-3.5 text-sealVermilion" />
            Cap: 120 đơn sản xuất/tháng
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-5">
          <div className="min-w-0 space-y-3 lg:col-span-2">
            <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-4">
              <div className="text-xs font-medium text-ink/70">Webhook Duplicate Retries Blocked</div>
              <div className="mt-1 font-serif text-3xl font-semibold text-ink">
                {messiness.duplicate_webhook_retries_blocked} /{' '}
                {messiness.webhook_attempts_total.toLocaleString('en-US')}
              </div>
              <div className="mt-1 text-xs font-semibold text-sealVermilion">
                {(messiness.webhook_retry_rate * 100).toFixed(2)}% retries bị idempotency key chặn lại
              </div>
            </div>

            <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-4">
              <div className="text-xs font-medium text-ink/70">Null UTM Sessions</div>
              <div className="mt-1 font-serif text-3xl font-semibold text-ink">
                {messiness.null_utm_sessions.toLocaleString('en-US')}
              </div>
              <div className="mt-1 text-xs font-semibold text-amber-800">
                {(messiness.null_utm_rate * 100).toFixed(2)}% tổng phiên thiếu gắn thẻ chiến dịch
              </div>
            </div>

            <div className="rounded-lg border border-cloudBorder bg-white p-3 text-xs text-ink/75">
              Lưu ý nghiệp vụ: Chỉ đơn cần viết/chế tác mới tính vào công suất xưởng; đơn{' '}
              <code className="font-mono">catalog</code> hàng sẵn không chiếm tải viết.
            </div>
          </div>

          <div className="min-w-0 lg:col-span-3">
            <p className="mb-2 text-xs font-medium text-ink/75">
              Đơn sản xuất đạt/vượt ngưỡng 80% (96/120 đơn/tháng) và tỷ lệ trễ SLA &gt;96h (%)
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={capacityChartData} margin={{ top: 10, right: 20, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis yAxisId="left" domain={[0, 185]} tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 45]} unit="%" tick={{ fontSize: 11, fill: COLORS.treatment }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    yAxisId="left"
                    y={120}
                    stroke={COLORS.amber}
                    strokeDasharray="4 4"
                    label={{ value: 'Cap 120', position: 'insideTopLeft', fontSize: 10, fill: COLORS.amber }}
                  />
                  <Bar yAxisId="left" dataKey="orders" name="Active Production Orders" fill={COLORS.control} radius={[4, 4, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="slaBreachPct" name="SLA Breach %" stroke={COLORS.treatment} strokeWidth={2.5} dot={{ r: 5 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
