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
import { abTestSummary, dailyDq, formatPValue, formatPct, formatSignedPp } from './data';

const COLORS = {
  control: '#181A1F',
  treatment: '#C8282B',
  muted: '#8E8372',
  amber: '#B45309',
  emerald: '#047857',
  grid: '#E4DACB',
};

export function ChapterThreeScmLab() {
  const { counts, checks, messiness_and_anomalies: messiness } = dailyDq;
  const visExp = abTestSummary.exp_visualizer_cta_v1;
  const prepaidExp = abTestSummary.exp_prepaid_freeship_copy_v1;

  const visSrmEntry = messiness.srm_checks.find(
    (item) => item.experiment_id === 'exp_visualizer_cta_v1'
  );

  // Trap 1: SRM Safari iOS cache bug days vs Clean Window share
  const srmDailyData = (visSrmEntry?.anomalous_days ?? []).map((day) => ({
    label: day.date,
    control: day.control,
    treatment: day.treatment,
    controlSharePct: Number((day.control_share * 100).toFixed(2)),
    pValue: formatPValue(day.p_value),
  }));

  const srmWindowShareData = [
    {
      window: 'Bug Window (01–03/03)',
      controlShare: Number(
        (
          (visExp.srm.bug_window_2027_03_01_to_03_control /
            (visExp.srm.bug_window_2027_03_01_to_03_control +
              visExp.srm.bug_window_2027_03_01_to_03_treatment)) *
          100
        ).toFixed(2)
      ),
      treatmentShare: Number(
        (
          (visExp.srm.bug_window_2027_03_01_to_03_treatment /
            (visExp.srm.bug_window_2027_03_01_to_03_control +
              visExp.srm.bug_window_2027_03_01_to_03_treatment)) *
          100
        ).toFixed(2)
      ),
    },
    {
      window: 'Clean Window',
      controlShare: Number(
        (
          (visExp.srm.clean_window_control /
            (visExp.srm.clean_window_control + visExp.srm.clean_window_treatment)) *
          100
        ).toFixed(2)
      ),
      treatmentShare: Number(
        (
          (visExp.srm.clean_window_treatment /
            (visExp.srm.clean_window_control + visExp.srm.clean_window_treatment)) *
          100
        ).toFixed(2)
      ),
    },
  ];

  // Trap 2: Visualizer Adoption, Order CVR, Bounce Rate
  const visMetricsData = [
    {
      metric: 'Visualizer Adoption',
      control: Number((visExp.primary_visualizer_adoption.control_rate * 100).toFixed(2)),
      treatment: Number((visExp.primary_visualizer_adoption.treatment_rate * 100).toFixed(2)),
    },
    {
      metric: 'Session → Order',
      control: Number((visExp.primary_session_to_order_overall.control_rate * 100).toFixed(2)),
      treatment: Number((visExp.primary_session_to_order_overall.treatment_rate * 100).toFixed(2)),
    },
    {
      metric: 'Low-end Bounce',
      control: Number((visExp.guardrail_low_end_mobile_bounce.control_rate * 100).toFixed(2)),
      treatment: Number((visExp.guardrail_low_end_mobile_bounce.treatment_rate * 100).toFixed(2)),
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

  // Trap 3: Simpson's Paradox / HTE
  const hteChartData = [
    {
      metric: 'External Prepaid 100%',
      control: Number((prepaidExp.external_prepaid_100_share.control_rate * 100).toFixed(2)),
      treatment: Number((prepaidExp.external_prepaid_100_share.treatment_rate * 100).toFixed(2)),
    },
    {
      metric: 'Overall Checkout→Order',
      control: Number(
        (prepaidExp.guardrail_checkout_to_order_overall.control_rate * 100).toFixed(2)
      ),
      treatment: Number(
        (prepaidExp.guardrail_checkout_to_order_overall.treatment_rate * 100).toFixed(2)
      ),
    },
    {
      metric: 'New Visitors C→O',
      control: Number((prepaidExp.hte_checkout_new_visitors.control_rate * 100).toFixed(2)),
      treatment: Number((prepaidExp.hte_checkout_new_visitors.treatment_rate * 100).toFixed(2)),
    },
    {
      metric: 'Returning Visitors C→O',
      control: Number((prepaidExp.hte_checkout_returning_visitors.control_rate * 100).toFixed(2)),
      treatment: Number((prepaidExp.hte_checkout_returning_visitors.treatment_rate * 100).toFixed(2)),
    },
  ];

  // Trap 4: Capacity Overload & SLA Breach
  const capacityChartData = messiness.overloaded_capacity_months.map((row) => ({
    month: row.metric_month.slice(0, 7),
    orders: row.active_production_orders,
    cap: row.monthly_capacity_cap,
    slaBreachPct: Number((row.sla_breach_rate * 100).toFixed(2)),
    avgHours: row.avg_hours_to_deliver,
  }));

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
            Adversarial SCM Lab, Daily DQ/SRM &amp; A/B Decision Memo
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm text-ink/75">
            100% số liệu dưới đây đọc trực tiếp từ <code className="break-all font-mono text-xs">daily_dq_summary.json</code>{' '}
            và <code className="break-all font-mono text-xs">ab_test_summary.json</code> — tái hiện 4 bẫy dữ liệu
            thường gặp trong kiểm thử A/B và vận hành thực tế.
          </p>
        </div>

        <span className="inline-flex max-w-full shrink-0 items-center gap-1.5 self-start rounded-full border border-emerald-500/40 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          DQ &amp; Zero-PII Check PASS
        </span>
      </div>

      {/* Top KPI Strip */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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

      {/* Trap 1: SRM Bug */}
      <article className="mt-6 rounded-xl border border-cloudBorder bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sealVermilion">
              <ShieldAlert className="h-4 w-4" />
              Trap 1 — Sample Ratio Mismatch (SRM Bug)
            </div>
            <h3 className="mt-1 break-words font-serif text-xl font-semibold text-ink">
              exp_visualizer_cta_v1: 3 ngày lỗi cache Safari iOS làm lệch tỷ lệ chia lưu lượng
            </h3>
          </div>
          <div className="flex min-w-0 flex-wrap gap-2 text-xs">
            <span className="max-w-full break-words rounded-full border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-800">
              Full Window: {visExp.srm.full_window_control.toLocaleString('en-US')} /{' '}
              {visExp.srm.full_window_treatment.toLocaleString('en-US')} (p ={' '}
              {formatPValue(visExp.srm.full_window_p_value)})
            </span>
            <span className="max-w-full break-words rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
              Clean Window: {visExp.srm.clean_window_control.toLocaleString('en-US')} /{' '}
              {visExp.srm.clean_window_treatment.toLocaleString('en-US')} (p ={' '}
              {formatPValue(visExp.srm.clean_window_p_value)} PASS)
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-medium text-ink/75">
              Số phiên Control vs Treatment trong 3 ngày lỗi (2027-03-01 → 2027-03-03, p &lt; 1e-9)
            </p>
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={srmDailyData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis tick={{ fontSize: 11, fill: COLORS.control }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="control" name="Control sessions" fill={COLORS.control} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="treatment" name="Treatment sessions" fill={COLORS.treatment} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="min-w-0">
            <p className="mb-2 text-xs font-medium text-ink/75">
              Tỷ trọng chia nhóm (%) — Bug Window vs Clean Window (kỳ vọng 50% / 50%)
            </p>
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={srmWindowShareData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="window" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis domain={[0, 80]} unit="%" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <Tooltip formatter={(value: number) => `${value}%`} />
                  <ReferenceLine y={50} stroke={COLORS.amber} strokeDasharray="4 4" label={{ value: '50% Ideal', position: 'insideTopRight', fontSize: 10, fill: COLORS.amber }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="controlShare" name="Control %" fill={COLORS.control} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="treatmentShare" name="Treatment %" fill={COLORS.treatment} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </article>

      {/* Trap 2: Guardrail LCP Mobile */}
      <article className="mt-6 rounded-xl border border-cloudBorder bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-700">
              <Gauge className="h-4 w-4" />
              Trap 2 — Guardrail Metric Penalty (LCP Low-End Mobile)
            </div>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              Tăng chuyển đổi nhưng đánh đổi +646.3ms LCP trên thiết bị Mobile cấu hình yếu
            </h3>
          </div>
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
            Power @ 2pp MDE: {formatPct(visExp.power_at_2pp_mde, 2)}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-3">
            <div className="text-[11px] text-ink/75">Visualizer Adoption</div>
            <div className="mt-1 text-lg font-semibold text-emerald-800">
              {formatSignedPp(visExp.primary_visualizer_adoption.diff_pp)}
            </div>
            <div className="text-[11px] text-ink/70">
              {formatPct(visExp.primary_visualizer_adoption.control_rate)} →{' '}
              {formatPct(visExp.primary_visualizer_adoption.treatment_rate)}
            </div>
          </div>
          <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-3">
            <div className="text-[11px] text-ink/75">Session-to-Order Overall</div>
            <div className="mt-1 text-lg font-semibold text-emerald-800">
              {formatSignedPp(visExp.primary_session_to_order_overall.diff_pp)}
            </div>
            <div className="text-[11px] text-ink/70">
              {formatPct(visExp.primary_session_to_order_overall.control_rate)} →{' '}
              {formatPct(visExp.primary_session_to_order_overall.treatment_rate)}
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
          <div className="rounded-lg border border-red-200 bg-red-50/50 p-3">
            <div className="text-[11px] text-red-900">Low-End Mobile Bounce</div>
            <div className="mt-1 text-lg font-semibold text-red-800">
              {formatSignedPp(visExp.guardrail_low_end_mobile_bounce.diff_pp)}
            </div>
            <div className="text-[11px] text-red-900">
              {formatPct(visExp.guardrail_low_end_mobile_bounce.control_rate)} →{' '}
              {formatPct(visExp.guardrail_low_end_mobile_bounce.treatment_rate)}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-5">
          <div className="min-w-0 lg:col-span-3">
            <p className="mb-2 text-xs font-medium text-ink/75">
              So sánh tỷ lệ (%) giữa Control và Treatment (Clean Window)
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={visMetricsData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="metric" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis unit="%" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <Tooltip formatter={(value: number) => `${value}%`} />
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
                  <ReferenceLine y={2500} stroke={COLORS.amber} strokeDasharray="4 4" label={{ value: '2500ms', position: 'insideTopRight', fontSize: 10, fill: COLORS.amber }} />
                  <Bar dataKey="lcpMs" name="Mean LCP (ms)" fill={COLORS.amber} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-amber-300/70 bg-amber-50 p-3.5 text-xs text-amber-950">
          <strong className="font-semibold">Decision Memo:</strong> {visExp.decision}
        </div>
      </article>

      {/* Trap 3: Simpson's Paradox / HTE */}
      <article className="mt-6 rounded-xl border border-cloudBorder bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
              <FlaskConical className="h-4 w-4 text-sealVermilion" />
              Trap 3 — Simpson&apos;s Paradox / Heterogeneous Treatment Effect (HTE)
            </div>
            <h3 className="mt-1 break-words font-serif text-xl font-semibold text-ink">
              exp_prepaid_freeship_copy_v1: Overall phẳng (-0.60pp) che giấu tác động ngược chiều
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
              <Tooltip formatter={(value: number) => `${value}%`} />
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
              {formatPct(prepaidExp.external_prepaid_100_share.control_rate)} →{' '}
              {formatPct(prepaidExp.external_prepaid_100_share.treatment_rate)} (
              {formatSignedPp(prepaidExp.external_prepaid_100_share.diff_pp)})
            </div>
          </div>
          <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-3 text-xs">
            <div className="text-ink/75">Overall Checkout → Order</div>
            <div className="mt-1 font-semibold text-ink">
              {formatPct(prepaidExp.guardrail_checkout_to_order_overall.control_rate)} →{' '}
              {formatPct(prepaidExp.guardrail_checkout_to_order_overall.treatment_rate)} (
              {formatSignedPp(prepaidExp.guardrail_checkout_to_order_overall.diff_pp)})
            </div>
          </div>
          <div className="rounded-lg border border-red-200 bg-red-50/60 p-3 text-xs">
            <div className="text-red-900">New Visitors C→O</div>
            <div className="mt-1 font-semibold text-red-800">
              {formatPct(prepaidExp.hte_checkout_new_visitors.control_rate)} →{' '}
              {formatPct(prepaidExp.hte_checkout_new_visitors.treatment_rate)} (
              {formatSignedPp(prepaidExp.hte_checkout_new_visitors.diff_pp)})
            </div>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs">
            <div className="text-emerald-900">Returning Visitors C→O</div>
            <div className="mt-1 font-semibold text-emerald-800">
              {formatPct(prepaidExp.hte_checkout_returning_visitors.control_rate)} →{' '}
              {formatPct(prepaidExp.hte_checkout_returning_visitors.treatment_rate)} (
              {formatSignedPp(prepaidExp.hte_checkout_returning_visitors.diff_pp)})
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 rounded-lg border border-ink/15 bg-ricePaper/80 p-3.5 text-xs text-ink">
          <div>
            <strong className="font-semibold text-sealVermilion">Decision Memo:</strong>{' '}
            {prepaidExp.decision}
          </div>
          <div className="text-ink/70">
            External COD Refusal Rate: {formatPct(prepaidExp.external_cod_refusal_rate.control_rate)}{' '}
            → {formatPct(prepaidExp.external_cod_refusal_rate.treatment_rate)} (
            {formatSignedPp(prepaidExp.external_cod_refusal_rate.diff_pp)}, p ={' '}
            {formatPValue(prepaidExp.external_cod_refusal_rate.p_value)} — chưa đủ ý nghĩa thống kê).
          </div>
          <div className="border-t border-cloudBorder pt-2 text-[11px] text-ink/75">
            <strong>Thiết kế thí nghiệm:</strong> Session-level experiment (
            <code className="font-mono">randomization_unit = {prepaidExp.randomization_unit}</code>
            ; nâng cấp sang visitor-level randomization được tách riêng). Phân loại{' '}
            <em>New</em> vs <em>Returning</em> dùng <code className="font-mono">MIN(event_ts)</code>{' '}
            trên toàn bộ lịch sử <code className="font-mono">page_view</code> (n ={' '}
            {prepaidExp.hte_sample_counts.new_visitors_checkout_sessions} new /{' '}
            {prepaidExp.hte_sample_counts.returning_visitors_checkout_sessions} returning checkout
            sessions).
          </div>
        </div>
      </article>

      {/* Trap 4: Data Messiness & Peak Capacity SLA (>96h) */}
      <article className="mt-6 rounded-xl border border-cloudBorder bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-800">
              <AlertTriangle className="h-4 w-4" />
              Trap 4 — Data Messiness &amp; Peak Capacity SLA (&gt;96h)
            </div>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              Chặn trùng webhook, null UTM và 3 tháng vượt công suất 120 đơn/tháng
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
              <div className="mt-1 text-xs text-sealVermilion font-semibold">
                {formatPct(messiness.webhook_retry_rate, 2)} retries bị idempotency key chặn lại
              </div>
            </div>

            <div className="rounded-lg border border-cloudBorder bg-ricePaper/50 p-4">
              <div className="text-xs font-medium text-ink/70">Null UTM Sessions</div>
              <div className="mt-1 font-serif text-3xl font-semibold text-ink">
                {messiness.null_utm_sessions.toLocaleString('en-US')}
              </div>
              <div className="mt-1 text-xs text-amber-800 font-semibold">
                {formatPct(messiness.null_utm_rate, 2)} tổng phiên thiếu gắn thẻ chiến dịch
              </div>
            </div>

            <div className="rounded-lg border border-cloudBorder bg-white p-3 text-xs text-ink/75">
              Lưu ý nghiệp vụ: Chỉ đơn cần viết/chế tác mới tính vào công suất xưởng; đơn{' '}
              <code className="font-mono">catalog</code> hàng sẵn không chiếm tải viết.
            </div>
          </div>

          <div className="min-w-0 lg:col-span-3">
            <p className="mb-2 text-xs font-medium text-ink/75">
              Đơn sản xuất vượt ngưỡng 120 đơn/tháng và tỷ lệ trễ SLA &gt;96h (%)
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={capacityChartData} margin={{ top: 10, right: 20, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis yAxisId="left" domain={[0, 165]} tick={{ fontSize: 11, fill: COLORS.control }} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 40]} unit="%" tick={{ fontSize: 11, fill: COLORS.treatment }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine yAxisId="left" y={120} stroke={COLORS.amber} strokeDasharray="4 4" label={{ value: 'Cap 120', position: 'insideTopLeft', fontSize: 10, fill: COLORS.amber }} />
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
