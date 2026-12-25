import { Activity, ArrowRight, Eye, Layers, Lock, ShieldCheck } from 'lucide-react';
import { useEventBus } from '../../lib/eventBus';
import { WAREHOUSE_TIERS } from './data';

export function ChapterTwoWarehouse() {
  const {
    sessionId,
    anonymousUserId,
    events,
    variants,
    blockedPiiFieldAttempts,
    openInspector,
  } = useEventBus();

  return (
    <section
      id="chuong-2"
      className="scroll-mt-24 overflow-x-hidden rounded-2xl border border-cloudBorder bg-white/90 p-5 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-4 border-b border-cloudBorder/80 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ricePaper">
              Chương 02
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
              Dữ liệu mô phỏng · Sandbox Seed 2027
            </span>
            <span className="font-mono text-xs text-ink/75">web-sandbox/ + database/</span>
          </div>
          <h2 className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
            Mặt tiền Zero-PII &amp; Kho dữ liệu PostgreSQL 3 Tầng
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm text-ink/75">
            Thiết kế tách bạch mặt tiền tương tác Zero-PII trên trình duyệt với kho dữ liệu PostgreSQL
            3 tầng tuân thủ <strong className="text-ink">chế độ Revenue-only (không lưu giá vốn hay lợi nhuận)</strong>{' '}
            và <strong className="text-ink">mô hình 1 nghệ nhân chính duy nhất</strong>. Không thu tên,
            SĐT, email, địa chỉ hay ảnh chân dung — demo chỉ lưu mã ẩn danh{' '}
            <code className="rounded bg-ricePaper px-1 font-mono text-[11px]">anonymous_user_id</code>,{' '}
            <code className="rounded bg-ricePaper px-1 font-mono text-[11px]">session_id</code> trong{' '}
            <code className="rounded bg-ricePaper px-1 font-mono text-[11px]">localStorage</code>/
            <code className="rounded bg-ricePaper px-1 font-mono text-[11px]">sessionStorage</code> để
            minh họa telemetry.
          </p>
        </div>

        <span className="inline-flex max-w-full shrink-0 items-center gap-1.5 self-start rounded-full border border-emerald-500/40 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          Deterministic Demo Pseudonymization
        </span>
      </div>

      {/* 3-Tier Architecture Cards */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {WAREHOUSE_TIERS.map((tier, idx) => (
          <div key={tier.tier} className="relative flex flex-col">
            <article className={`flex h-full flex-col rounded-xl border p-5 shadow-sm ${tier.accent}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${tier.badge}`}>
                  {idx === 0 ? 'Tầng 1' : idx === 1 ? 'Tầng 2' : 'Tầng 3'}
                </span>
                <Layers className="h-4 w-4 text-ink/70" />
              </div>
              <h3 className="mt-2.5 font-serif text-xl font-semibold text-ink">{tier.tier}</h3>
              <p className="font-mono text-[11px] text-sealVermilion">{tier.schema}</p>
              <p className="mt-2 text-xs leading-relaxed text-ink/75">{tier.description}</p>
              <ul className="mt-3 space-y-1.5 border-t border-cloudBorder/70 pt-3">
                {tier.objects.map((obj) => (
                  <li
                    key={obj}
                    className="flex min-w-0 items-start gap-2 break-words font-mono text-[11px] text-ink/85"
                  >
                    <Lock className="mt-0.5 h-3 w-3 shrink-0 text-ink/65" />
                    <span className="min-w-0 break-all">{obj}</span>
                  </li>
                ))}
              </ul>
            </article>
            {idx < WAREHOUSE_TIERS.length - 1 && (
              <div className="hidden lg:pointer-events-none lg:absolute lg:-right-3 lg:top-1/2 lg:z-10 lg:flex lg:-translate-y-1/2 lg:items-center lg:justify-center">
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-cloudBorder bg-ricePaper text-ink/70 shadow-sm">
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Live Browser Session Telemetry */}
      <div className="mt-6 rounded-xl border border-ink/15 bg-ink p-5 text-ricePaper">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-parchment">
              <Activity className="h-4 w-4" />
              Live Telemetry từ phiên trình duyệt hiện tại
            </div>
            <p className="mt-1 text-xs text-ricePaper/75">
              Salt công khai trong bộ sinh dữ liệu chỉ phục vụ tái lập <em>Seed 2027</em> giả lập; bản
              production đọc khóa bí mật ngoài repo qua <code className="font-mono">private.app_secrets</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={openInspector}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-sealVermilion px-4 py-2.5 text-xs font-semibold text-ricePaper transition hover:bg-crimsonAccent"
          >
            <Eye className="h-4 w-4" />
            Mở nhanh Live Event Inspector Drawer
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-ricePaper/15 bg-ricePaper/5 p-3">
            <div className="text-[11px] text-ricePaper/85">Sự kiện phiên hiện tại</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-parchment">
              {events.length}
            </div>
            <div className="mt-0.5 text-[10px] text-ricePaper/80">
              PII field bị chặn: {blockedPiiFieldAttempts}
            </div>
          </div>

          <div className="rounded-lg border border-ricePaper/15 bg-ricePaper/5 p-3">
            <div className="text-[11px] text-ricePaper/85">Active session_id</div>
            <div className="mt-1 truncate font-mono text-xs font-medium text-ricePaper" title={sessionId}>
              {sessionId}
            </div>
            <div className="mt-1 truncate font-mono text-[10px] text-ricePaper/80" title={anonymousUserId}>
              {anonymousUserId}
            </div>
          </div>

          <div className="rounded-lg border border-ricePaper/15 bg-ricePaper/5 p-3">
            <div className="text-[11px] text-ricePaper/85">exp_visualizer_cta_v1</div>
            <div className="mt-1.5 inline-flex items-center rounded-full bg-ricePaper/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-parchment">
              variant: {variants.exp_visualizer_cta_v1}
            </div>
            <div className="mt-1 text-[10px] text-ricePaper/80">Live session bucket</div>
          </div>

          <div className="rounded-lg border border-ricePaper/15 bg-ricePaper/5 p-3">
            <div className="text-[11px] text-ricePaper/85">exp_prepaid_freeship_copy_v1</div>
            <div className="mt-1.5 inline-flex items-center rounded-full bg-ricePaper/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-parchment">
              variant: {variants.exp_prepaid_freeship_copy_v1}
            </div>
            <div className="mt-1 text-[10px] text-ricePaper/80">Live session bucket</div>
          </div>
        </div>
      </div>
    </section>
  );
}
