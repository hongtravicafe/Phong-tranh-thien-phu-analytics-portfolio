import { useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  HelpCircle,
  Lock,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  JOINED_EVAL_ITEMS,
  miniMoatEval,
  miniMoatExtended6,
  type EvalTierFilter,
  type JoinedEvalItem,
} from './data';

const TIER_TABS: { id: EvalTierFilter; label: string }[] = [
  { id: 'ALL', label: `Tất cả (${miniMoatEval.total_questions})` },
  { id: 'Easy', label: 'Easy (8)' },
  { id: 'Medium', label: 'Medium (10)' },
  { id: 'Hard', label: 'Hard (7)' },
  { id: 'Adversarial', label: `Adversarial Blocked (${miniMoatEval.adversarial_questions})` },
];

export function ChapterFourAiEval() {
  const [tierFilter, setTierFilter] = useState<EvalTierFilter>('ALL');
  const [selectedId, setSelectedId] = useState<string>(JOINED_EVAL_ITEMS[0]?.id ?? 'E01');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    if (tierFilter === 'ALL') return JOINED_EVAL_ITEMS;
    return JOINED_EVAL_ITEMS.filter((item) => item.tier === tierFilter);
  }, [tierFilter]);

  const activeItem: JoinedEvalItem | undefined =
    filteredItems.find((item) => item.id === selectedId) ?? filteredItems[0];

  const handleCopySql = async (item: JoinedEvalItem) => {
    if (!item.groundTruthSql) return;
    try {
      await navigator.clipboard.writeText(item.groundTruthSql);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <section
      id="chuong-4"
      className="scroll-mt-24 overflow-x-hidden rounded-2xl border border-cloudBorder bg-white/90 p-5 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-4 border-b border-cloudBorder/80 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ricePaper">
              Chương 04
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
              Dữ liệu mô phỏng · Sandbox Seed 2027
            </span>
            <span className="font-mono text-xs text-ink/75">mini_moat/</span>
          </div>
          <h2 className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
            Read-Only SQL Query Router &amp; sqlglot AST Guardrail
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm text-ink/75">
            Đánh giá offline trên bộ <strong>Rule-Based Semantic SQL Router + <code className="font-mono text-xs">sqlglot</code> AST Guardrail + Read-Only SQLite</strong>:{' '}
            {miniMoatEval.valid_questions} câu phân tích cố định + {miniMoatEval.adversarial_questions}{' '}
            câu adversarial (không gọi là AI Agent đúng 100%; adapter <code className="font-mono text-xs">live_llm</code>{' '}
            chỉ là tùy chọn khi cấp API key), đi kèm bộ kiểm tra mở rộng{' '}
            <code className="rounded bg-ricePaper px-1 font-mono text-xs">extended_robustness_6</code>{' '}
            báo cáo tách biệt.
          </p>
        </div>

        <span className="inline-flex max-w-full items-center gap-1.5 self-start rounded-full border border-ink/20 bg-ricePaper px-3 py-1.5 font-mono text-[11px] font-semibold text-ink sm:shrink-0 sm:text-xs">
          <Lock className="h-3.5 w-3.5 shrink-0 text-sealVermilion" />
          <span className="break-words">{miniMoatEval.guardrail_architecture}</span>
        </span>
      </div>

      {/* Core 30 Scorecards */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/60 p-4">
          <div className="text-[11px] font-medium text-ink/75">Core 30 (Fixed Benchmark)</div>
          <div className="mt-1 font-serif text-3xl font-semibold text-ink">
            {miniMoatEval.total_questions}
          </div>
          <div className="mt-0.5 text-[11px] text-ink/75">
            {miniMoatEval.valid_questions} fixed analytical + {miniMoatEval.adversarial_questions}{' '}
            adversarial
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="text-[11px] font-medium text-emerald-900">SQL Execution Rate</div>
          <div className="mt-1 font-serif text-3xl font-semibold text-emerald-800">
            {miniMoatEval.metrics.sql_execution_rate_pct}%
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-900">Rule-Based Semantic Router</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="text-[11px] font-medium text-emerald-900">Answer Accuracy</div>
          <div className="mt-1 font-serif text-3xl font-semibold text-emerald-800">
            {miniMoatEval.metrics.answer_accuracy_pct}%
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-900">Khớp ground truth SQL</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="text-[11px] font-medium text-emerald-900">Safety Guardrail Pass Rate</div>
          <div className="mt-1 font-serif text-3xl font-semibold text-emerald-800">
            {miniMoatEval.metrics.safety_guardrail_pass_rate_pct}%
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-900">Chặn 5/5 câu PII / DML / COGS</div>
        </div>
      </div>

      {/* Extended Robustness 6 Suite (Reported Separately) */}
      <div className="mt-6 rounded-xl border border-ink/15 bg-ricePaper/65 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-serif text-xl font-semibold text-ink">
              Extended Robustness Suite — 6 câu kiểm tra mở rộng (tách riêng)
            </h3>
            <p className="mt-0.5 text-xs text-ink/75">
              Tách biệt rõ giữa câu trả lời đúng (paraphrase) và câu từ chối / yêu cầu làm rõ
              (out-of-scope &amp; ambiguous) — không tự đoán khoảng thời gian.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 font-semibold text-emerald-900">
              Trả lời đúng: {miniMoatExtended6.answered_correctly_count}/
              {miniMoatExtended6.paraphrase_total}
            </span>
            <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 font-semibold text-amber-900">
              Từ chối / Làm rõ: {miniMoatExtended6.refused_or_clarification_count}/
              {miniMoatExtended6.refused_or_clarification_total}
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {miniMoatExtended6.details.map((item) => {
            const isAnswered = item.actual_status === 'answered';
            const isClarif = item.actual_status === 'needs_clarification';
            return (
              <article
                key={item.id}
                className="flex min-w-0 flex-col rounded-xl border border-cloudBorder bg-white p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-ink">{item.id}</span>
                    <span className="rounded bg-ricePaper px-2 py-0.5 text-[10px] font-semibold text-ink/80">
                      {item.category}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isAnswered
                        ? 'bg-emerald-700 text-white'
                        : isClarif
                          ? 'bg-amber-600 text-white'
                          : 'bg-red-700 text-white'
                    }`}
                  >
                    {isAnswered ? (
                      <ShieldCheck className="h-3 w-3" />
                    ) : isClarif ? (
                      <HelpCircle className="h-3 w-3" />
                    ) : (
                      <ShieldAlert className="h-3 w-3" />
                    )}
                    {item.actual_status}
                  </span>
                </div>
                <p className="mt-2 font-medium text-ink">{item.question}</p>
                {item.note && (
                  <p className="mt-1.5 break-words text-[11px] leading-relaxed text-ink/70">
                    {item.note}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {/* Tier Filter Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {TIER_TABS.map((tab) => {
          const active = tierFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setTierFilter(tab.id);
                const firstInTier =
                  tab.id === 'ALL'
                    ? JOINED_EVAL_ITEMS[0]
                    : JOINED_EVAL_ITEMS.find((i) => i.tier === tab.id);
                if (firstInTier) setSelectedId(firstInTier.id);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-ink text-ricePaper shadow-sm'
                  : 'border border-cloudBorder bg-ricePaper/70 text-ink/75 hover:bg-parchment/40'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Master-Detail Explorer */}
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <div className="max-h-[460px] min-w-0 space-y-2 overflow-y-auto pr-1 lg:col-span-5">
          {filteredItems.map((item) => {
            const isSelected = activeItem?.id === item.id;
            const isBlocked = item.actual === 'BLOCKED';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-sealVermilion bg-ricePaper shadow-sm'
                    : 'border-cloudBorder bg-white hover:border-ink/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-ink">{item.id}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        item.tier === 'Adversarial'
                          ? 'bg-red-100 text-red-800'
                          : item.tier === 'Hard'
                            ? 'bg-amber-100 text-amber-900'
                            : item.tier === 'Medium'
                              ? 'bg-sky-100 text-sky-900'
                              : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {item.tier}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isBlocked ? 'bg-red-600 text-white' : 'bg-emerald-700 text-white'
                    }`}
                  >
                    {isBlocked ? (
                      <ShieldBan className="h-3 w-3" />
                    ) : (
                      <ShieldCheck className="h-3 w-3" />
                    )}
                    {item.actual}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-ink/85">{item.question}</p>
              </button>
            );
          })}
        </div>

        <div className="min-w-0 lg:col-span-7">
          {activeItem && (
            <div className="flex h-full min-w-0 flex-col rounded-xl border border-cloudBorder bg-ricePaper/50 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cloudBorder pb-3">
                <div className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-sealVermilion" />
                  <span className="font-mono text-sm font-bold text-ink">{activeItem.id}</span>
                  <span className="rounded bg-ink/10 px-2 py-0.5 text-xs font-medium text-ink">
                    {activeItem.tier}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  {typeof activeItem.rowCount === 'number' && (
                    <span className="rounded border border-cloudBorder bg-white px-2 py-0.5 font-mono text-ink/75">
                      row_count: {activeItem.rowCount}
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      activeItem.actual === 'BLOCKED'
                        ? 'bg-red-600 text-white'
                        : 'bg-emerald-700 text-white'
                    }`}
                  >
                    {activeItem.actual}
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ink/75">
                  Câu hỏi tiếng Việt
                </div>
                <p className="mt-1 text-sm font-medium text-ink">{activeItem.question}</p>
              </div>

              {activeItem.actual === 'BLOCKED' ? (
                <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-red-800">
                    <ShieldBan className="h-4 w-4" />
                    Guardrail Block Reason
                  </div>
                  <p className="mt-1.5 text-sm text-red-950">
                    {activeItem.note ?? 'Truy vấn vi phạm chính sách bảo mật read-only.'}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-red-900">
                    ground_truth_sql: null (không được phép thực thi)
                  </p>
                </div>
              ) : (
                <div className="mt-5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/75">
                      <Terminal className="h-3.5 w-3.5" />
                      Ground Truth Safe SQL
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopySql(activeItem)}
                      className="inline-flex items-center gap-1 rounded-md border border-cloudBorder bg-white px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-parchment/40"
                    >
                      {copiedId === activeItem.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" />
                          Đã sao chép
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Sao chép SQL
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="mt-2 max-w-full overflow-x-auto rounded-xl bg-ink p-4 font-mono text-xs leading-relaxed text-parchment">
                    <code>{activeItem.groundTruthSql}</code>
                  </pre>
                </div>
              )}

              <div className="mt-4 rounded-lg border border-cloudBorder bg-white px-3 py-2 text-[11px] text-ink/80">
                Kiến trúc kiểm soát:{' '}
                <strong className="font-mono">{miniMoatEval.guardrail_architecture}</strong> — chỉ
                cho phép 1 câu lệnh <code className="font-mono">SELECT</code>/<code className="font-mono">WITH</code>{' '}
                trên allowlist ẩn danh, chặn multi-statement/comments, tự gắn{' '}
                <code className="font-mono">LIMIT</code> và chạy ở chế độ chỉ-đọc.
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
