import { useRef } from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { DEMO_PERSONAS } from '../../lib/storage';
import type { BlindboxBrief, DemoPersona } from '../../types';

interface BlindboxSectionProps {
  brief: BlindboxBrief;
  onBriefChange: (patch: Partial<BlindboxBrief>) => void;
  onSelectPersona: (persona: DemoPersona) => void;
  consentChecked: boolean;
  consentTimestamp: string | null;
  onConsentChange: (checked: boolean) => void;
  ramPortraitPreviewUrl: string | null;
  ramPortraitSourceLabel: string | null;
  onLocalFileSelected: (file: File) => void;
  onDeletePortrait: () => void;
}

export function BlindboxSection({
  brief,
  onBriefChange,
  onSelectPersona,
  consentChecked,
  consentTimestamp,
  onConsentChange,
  ramPortraitPreviewUrl,
  ramPortraitSourceLabel,
  onLocalFileSelected,
  onDeletePortrait,
}: BlindboxSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-sealVermilion/25 bg-sealVermilion/5 p-3.5 text-xs text-ink/85">
        <div className="flex items-center gap-2 font-semibold text-sealVermilion">
          <Sparkles className="h-4 w-4" />
          Nhìn người tặng chữ — +0đ phụ phí
        </div>
        <p className="mt-1 leading-relaxed text-ink/75">
          Nghệ nhân đọc 4 câu hỏi brief (và chân dung nếu bạn tự nguyện chọn) để đề xuất con chữ mang năng lượng phù hợp nhất. Giá tranh áp dụng đúng biểu giá v1.
        </p>
      </div>

      {/* 3 Demo Personas */}
      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">
            Thử nhanh với 3 Demo Persona (0 PII thật)
          </h3>
          <span className="text-[11px] text-ink/60">1 chạm để điền brief &amp; nạp avatar SVG vào RAM</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {DEMO_PERSONAS.map((persona) => {
            const active = brief.demo_persona_id === persona.id;
            return (
              <button
                key={persona.id}
                type="button"
                onClick={() => onSelectPersona(persona)}
                className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-sealVermilion bg-white ring-2 ring-sealVermilion/20'
                    : 'border-cloudBorder bg-white/80 hover:border-ink/40'
                }`}
              >
                <div className="flex w-full items-center gap-2.5">
                  <img
                    src={persona.avatarSvgDataUri}
                    alt={persona.label}
                    className="h-11 w-11 shrink-0 rounded-lg border border-cloudBorder object-cover"
                  />
                  <div className="min-w-0">
                    <div className="line-clamp-2 text-xs font-semibold leading-snug text-ink">
                      {persona.label}
                    </div>
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-ink/65">
                  {persona.summary}
                </p>
                {active && (
                  <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-sealVermilion">
                    <CheckCircle2 className="h-3 w-3" /> Đang áp dụng
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Brief Questions */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold text-ink">
            1. Tính cách &amp; khí chất người nhận (recipient_Trait)
          </span>
          <textarea
            rows={2}
            value={brief.recipient_Trait}
            onChange={(e) => onBriefChange({ recipient_Trait: e.target.value })}
            placeholder="Ví dụ: Điềm đạm, sâu sắc, hay gánh vác công việc..."
            className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink placeholder:text-ink/40 focus:border-sealVermilion focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-ink">
            2. Mong cầu cuộc sống / lời chúc (life_wish)
          </span>
          <textarea
            rows={2}
            value={brief.life_wish}
            onChange={(e) => onBriefChange({ life_wish: e.target.value })}
            placeholder="Ví dụ: Giữ tâm sáng, gia đình êm ấm, sự nghiệp bền bỉ..."
            className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink placeholder:text-ink/40 focus:border-sealVermilion focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-ink">
            3. Không gian treo / đặt tranh (space_context)
          </span>
          <textarea
            rows={2}
            value={brief.space_context}
            onChange={(e) => onBriefChange({ space_context: e.target.value })}
            placeholder="Ví dụ: Sau bàn làm việc gỗ sồi, tường kem sáng..."
            className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink placeholder:text-ink/40 focus:border-sealVermilion focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-ink">
            4. Điều cần tránh / lưu ý riêng (taboo_or_note)
          </span>
          <textarea
            rows={2}
            value={brief.taboo_or_note}
            onChange={(e) => onBriefChange({ taboo_or_note: e.target.value })}
            placeholder="Ví dụ: Không thích chữ quá phô trương, ưa lạc khoản gọn..."
            className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink placeholder:text-ink/40 focus:border-sealVermilion focus:outline-none"
          />
        </label>
      </div>

      {/* Mandatory Consent + RAM-only Portrait Upload */}
      <div className="rounded-xl border border-cloudBorder bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            Ảnh chân dung cục bộ (RAM-only Sandbox)
          </h4>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
            0 byte network
          </span>
        </div>

        {/* Consent Checkbox MUST appear ABOVE/BEFORE upload button and default to UNCHECKED */}
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs leading-relaxed text-emerald-950">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => onConsentChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-sealVermilion focus:ring-sealVermilion"
          />
          <span>
            <span className="font-semibold">
              Tôi đồng ý cung cấp ảnh cục bộ để trải nghiệm Blind-box.
            </span>{' '}
            Zero-PII Sandbox: ảnh chỉ đọc cục bộ trên RAM trình duyệt, 0 byte gửi đi máy chủ hay lưu vào Event Bus / localStorage.
            {consentTimestamp && (
              <span className="mt-1 block font-mono text-[10px] text-emerald-800">
                consent_timestamp: {consentTimestamp}
              </span>
            )}
          </span>
        </label>

        {/* File input disabled until consent checkbox is ticked */}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            disabled={!consentChecked}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onLocalFileSelected(file);
              }
              e.target.value = '';
            }}
            className="sr-only"
            id="blindbox-ram-portrait-input"
          />
          <label
            htmlFor={consentChecked ? 'blindbox-ram-portrait-input' : undefined}
            aria-disabled={!consentChecked}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition ${
              consentChecked
                ? 'cursor-pointer border-ink bg-ink text-ricePaper hover:bg-ink/90'
                : 'cursor-not-allowed border-cloudBorder bg-ricePaper text-ink/40'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Chọn ảnh chân dung từ máy (chỉ đọc trên RAM)
          </label>
          {!consentChecked && (
            <span className="text-[11px] text-ink/55">
              Tick ô đồng ý phía trên để mở khóa nút tải ảnh cục bộ.
            </span>
          )}
        </div>

        {/* RAM Preview & Immediate Deletion */}
        {ramPortraitPreviewUrl && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-cloudBorder bg-ricePaper/70 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <img
                src={ramPortraitPreviewUrl}
                alt="Xem trước chân dung trong RAM"
                className="h-16 w-16 shrink-0 rounded-lg border border-cloudBorder object-cover"
              />
              <div>
                <div className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                  <ShieldCheck className="h-3 w-3" />
                  RAM-only ObjectURL • 0 byte network
                </div>
                <div className="mt-1 flex items-center gap-1 text-xs font-medium text-ink">
                  <UserCircle2 className="h-3.5 w-3.5 text-ink/60" />
                  {ramPortraitSourceLabel ?? 'Ảnh chân dung cục bộ trong RAM'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onDeletePortrait}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-sealVermilion/40 bg-white px-3.5 py-2 text-xs font-semibold text-sealVermilion transition hover:bg-sealVermilion hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa ảnh chân dung ngay
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
