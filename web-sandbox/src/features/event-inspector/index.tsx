import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ALL_WEB_EVENT_NAMES, useEventBus } from '../../lib/eventBus';
import type { ExperimentId, ExperimentVariant, WebEventName } from '../../types';

const EVENT_LABELS: Record<WebEventName, string> = {
  page_view: 'page_view',
  product_view: 'product_view',
  configurator_step: 'configurator_step',
  room_visualizer_used: 'room_visualizer_used',
  add_to_cart: 'add_to_cart',
  begin_checkout: 'begin_checkout',
  cta_b2b_consult_click: 'cta_b2b_consult_click',
  order_placed: 'order_placed',
};

const EXPERIMENT_META: Array<{
  id: ExperimentId;
  title: string;
  description: string;
}> = [
  {
    id: 'exp_visualizer_cta_v1',
    title: 'exp_visualizer_cta_v1',
    description: 'CTA ướm thử tường thật trên Catalog & Home',
  },
  {
    id: 'exp_prepaid_freeship_copy_v1',
    title: 'exp_prepaid_freeship_copy_v1',
    description: 'Thẻ so sánh freeship trả trước 100% ở Checkout',
  },
];

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('vi-VN', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function EventInspectorDrawer() {
  const {
    anonymousUserId,
    sessionId,
    events,
    variants,
    lastVisualizerMode,
    isInspectorOpen,
    blockedPiiFieldAttempts,
    funnelCounts,
    setVariant,
    closeInspector,
    toggleInspector,
    clearEvents,
  } = useEventBus();

  const [eventFilter, setEventFilter] = useState<WebEventName | 'all'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const maxCount = useMemo(() => {
    const vals = ALL_WEB_EVENT_NAMES.map((name) => funnelCounts[name] ?? 0);
    return Math.max(1, ...vals);
  }, [funnelCounts]);

  const filteredEvents = useMemo(() => {
    const list =
      eventFilter === 'all'
        ? events
        : events.filter((evt) => evt.event_name === eventFilter);
    return [...list].reverse();
  }, [events, eventFilter]);

  const handleCopy = async (id: string, payload: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1500);
    } catch {
      // Clipboard API may be restricted in some environments
    }
  };

  const handleVariantChange = (expId: ExperimentId, next: ExperimentVariant) => {
    setVariant(expId, next);
  };

  return (
    <>
      <button
        type="button"
        onClick={toggleInspector}
        aria-label="Mở Live Event Inspector"
        className="fixed bottom-4 right-4 z-40 hidden items-center gap-2.5 rounded-full border border-ink/20 bg-ink px-4 py-2.5 text-xs font-medium text-ricePaper shadow-lg transition hover:bg-ink/90 focus:outline-none focus:ring-2 focus:ring-sealVermilion/50 md:flex sm:bottom-5 sm:right-5"
      >
        <Activity className="h-4 w-4 text-parchment" />
        <span className="hidden sm:inline">Event Inspector</span>
        <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-sealVermilion px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
          {events.length}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
          <ShieldCheck className="h-3 w-3" />0 PII
        </span>
      </button>

      {isInspectorOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-[2px]"
          onClick={closeInspector}
          role="dialog"
          aria-modal="true"
          aria-label="Live Event Inspector Drawer"
        >
          <aside
            className="flex h-full w-full max-w-xl flex-col border-l border-cloudBorder bg-ricePaper text-ink shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-cloudBorder bg-white/80 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-sealVermilion" />
                  <h2 className="font-serif text-xl font-semibold leading-none text-ink">
                    Live Event Inspector
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    <ShieldCheck className="h-3 w-3" />0 PII fields
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink/60">
                  Theo dõi luồng sự kiện real-time, A/B variants và lớp chặn PII ngay trên trình duyệt.
                </p>
              </div>
              <button
                type="button"
                onClick={closeInspector}
                className="rounded-lg border border-cloudBorder p-1.5 text-ink/70 transition hover:bg-parchment/30 hover:text-ink"
                aria-label="Đóng Event Inspector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {/* Zero-PII Banner */}
              <section className="rounded-xl border border-emerald-300/70 bg-emerald-50/70 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    Zero-PII Verification: Đã xác thực (zeroPiiVerified: true)
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      blockedPiiFieldAttempts > 0
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    Blocked PII attempts: {blockedPiiFieldAttempts}
                  </span>
                </div>
                <dl className="mt-2.5 grid grid-cols-1 gap-1.5 font-mono text-[11px] text-ink/80 sm:grid-cols-2">
                  <div className="rounded-md bg-white/80 px-2.5 py-1.5">
                    <dt className="text-[10px] uppercase tracking-wider text-ink/50">
                      session_id
                    </dt>
                    <dd className="truncate font-medium">{sessionId}</dd>
                  </div>
                  <div className="rounded-md bg-white/80 px-2.5 py-1.5">
                    <dt className="text-[10px] uppercase tracking-wider text-ink/50">
                      anonymous_user_id
                    </dt>
                    <dd className="truncate font-medium">{anonymousUserId}</dd>
                  </div>
                  <div className="rounded-md bg-white/80 px-2.5 py-1.5 sm:col-span-2">
                    <dt className="text-[10px] uppercase tracking-wider text-ink/50">
                      lastVisualizerMode
                    </dt>
                    <dd className="font-medium text-sealVermilion">
                      {lastVisualizerMode}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* A/B Experiment Switcher */}
              <section className="rounded-xl border border-cloudBorder bg-white/80 p-3.5">
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <FlaskConical className="h-3.5 w-3.5 text-sealVermilion" />
                  A/B Experiment Variant Switcher
                </div>
                <div className="space-y-2.5">
                  {EXPERIMENT_META.map((exp) => {
                    const active = variants[exp.id];
                    return (
                      <div
                        key={exp.id}
                        className="flex flex-col justify-between gap-2 rounded-lg border border-cloudBorder/70 bg-ricePaper/60 p-2.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-mono text-[11px] font-semibold text-ink">
                            {exp.title}
                          </div>
                          <div className="text-[11px] text-ink/60">{exp.description}</div>
                        </div>
                        <div className="inline-flex shrink-0 rounded-lg border border-cloudBorder bg-white p-0.5 text-[11px] font-medium">
                          {(['control', 'treatment'] as ExperimentVariant[]).map(
                            (option) => (
                              <button
                                key={option}
                                type="button"
                                onClick={() => handleVariantChange(exp.id, option)}
                                className={`rounded-md px-2.5 py-1 transition ${
                                  active === option
                                    ? option === 'treatment'
                                      ? 'bg-sealVermilion text-white shadow-sm'
                                      : 'bg-ink text-ricePaper shadow-sm'
                                    : 'text-ink/60 hover:text-ink'
                                }`}
                              >
                                {option}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Live Session Funnel Counters */}
              <section className="rounded-xl border border-cloudBorder bg-white/80 p-3.5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-ink">
                    Live Session Funnel Counters ({events.length} sự kiện)
                  </h3>
                  {eventFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setEventFilter('all')}
                      className="text-[11px] font-medium text-sealVermilion hover:underline"
                    >
                      Hiện tất cả
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {ALL_WEB_EVENT_NAMES.map((name) => {
                    const count = funnelCounts[name] ?? 0;
                    const widthPct = count > 0 ? Math.max(8, Math.round((count / maxCount) * 100)) : 0;
                    const isSelected = eventFilter === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setEventFilter(isSelected ? 'all' : name)}
                        className={`rounded-lg border px-2.5 py-2 text-left transition ${
                          isSelected
                            ? 'border-sealVermilion bg-sealVermilion/5'
                            : 'border-cloudBorder/70 bg-ricePaper/40 hover:border-ink/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-[10px] font-medium text-ink/80">
                            {EVENT_LABELS[name]}
                          </span>
                          <span
                            className={`text-xs font-bold tabular-nums ${
                              count > 0 ? 'text-sealVermilion' : 'text-ink/35'
                            }`}
                          >
                            {count}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-cloudBorder/50">
                          <div
                            className="h-full rounded-full bg-sealVermilion transition-all duration-300"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Real-Time JSON Stream */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-ink">
                      JSON Stream (mới nhất trước)
                    </h3>
                    <select
                      value={eventFilter}
                      onChange={(e) =>
                        setEventFilter(e.target.value as WebEventName | 'all')
                      }
                      aria-label="Lọc theo loại sự kiện"
                      className="rounded-lg border border-cloudBorder bg-white px-2 py-1 font-mono text-[11px] text-ink focus:border-sealVermilion focus:outline-none"
                    >
                      <option value="all">all ({events.length})</option>
                      {ALL_WEB_EVENT_NAMES.map((name) => (
                        <option key={name} value={name}>
                          {name} ({funnelCounts[name] ?? 0})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy('all_events', filteredEvents)}
                      disabled={filteredEvents.length === 0}
                      className="inline-flex items-center gap-1 rounded-lg border border-cloudBorder bg-white px-2.5 py-1 text-[11px] font-medium text-ink transition hover:bg-parchment/30 disabled:opacity-40"
                    >
                      {copiedId === 'all_events' ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" />
                          Đã chép
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy all
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearEvents();
                        setEventFilter('all');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-sealVermilion/30 bg-white px-2.5 py-1 text-[11px] font-medium text-sealVermilion transition hover:bg-sealVermilion/5"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Làm mới log phiên
                    </button>
                  </div>
                </div>

                {filteredEvents.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-cloudBorder bg-white/50 p-6 text-center text-xs text-ink/55">
                    Chưa có sự kiện nào khớp bộ lọc. Hãy thao tác trên trang hoặc chuyển bộ lọc sang{' '}
                    <span className="font-mono font-semibold">all</span>.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredEvents.map((evt) => (
                      <article
                        key={evt.event_uuid}
                        className="overflow-hidden rounded-xl border border-cloudBorder bg-white shadow-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cloudBorder/60 bg-ricePaper/70 px-3 py-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-ink px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ricePaper">
                              {evt.event_name}
                            </span>
                            <span className="font-mono text-[10px] text-ink/55">
                              {formatTime(evt.event_ts)}
                            </span>
                            {evt.service_type && (
                              <span className="rounded bg-parchment/60 px-1.5 py-0.5 font-mono text-[10px] text-ink/80">
                                {evt.service_type}
                              </span>
                            )}
                            {evt.experiment_id && (
                              <span className="rounded bg-sealVermilion/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sealVermilion">
                                {evt.experiment_id}: {evt.variant}
                              </span>
                            )}
                            {evt.zeroPiiVerified && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                <ShieldCheck className="h-2.5 w-2.5" />0 PII
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(evt.event_uuid, evt)}
                            className="inline-flex items-center gap-1 rounded border border-cloudBorder bg-white px-2 py-0.5 text-[10px] font-medium text-ink/70 transition hover:text-ink"
                          >
                            {copiedId === evt.event_uuid ? (
                              <>
                                <Check className="h-2.5 w-2.5 text-emerald-700" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-2.5 w-2.5" />
                                Copy JSON
                              </>
                            )}
                          </button>
                        </div>

                        {evt.strippedPiiFields && evt.strippedPiiFields.length > 0 && (
                          <div className="flex items-center gap-1.5 border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] text-amber-800">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            Đã tự động loại bỏ trường nhạy cảm:{' '}
                            <span className="font-mono font-semibold">
                              {evt.strippedPiiFields.join(', ')}
                            </span>
                          </div>
                        )}

                        <pre className="max-h-56 overflow-auto bg-[#181A1F] p-3 font-mono text-[10.5px] leading-relaxed text-[#F6F2EA]">
                          {JSON.stringify(evt, null, 2)}
                        </pre>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
