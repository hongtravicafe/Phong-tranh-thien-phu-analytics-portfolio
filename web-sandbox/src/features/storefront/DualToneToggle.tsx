import { Sparkles, Sun } from 'lucide-react';
import { useGalleryTone } from '../../lib/storage';
import { TONE_META } from './labels';

interface DualToneToggleProps {
  variant?: 'compact' | 'prominent';
  className?: string;
}

export function DualToneToggle({
  variant = 'compact',
  className = '',
}: DualToneToggleProps) {
  const [tone, setTone] = useGalleryTone();

  if (variant === 'compact') {
    return (
      <div
        role="group"
        aria-label="Chuyển đổi tông trưng bày Dual-Tone"
        className={`inline-flex items-center rounded-full border border-cloudBorder bg-ricePaper p-0.5 shadow-sm ${className}`}
      >
        <button
          type="button"
          onClick={() => setTone('bright_minimalist')}
          aria-pressed={tone === 'bright_minimalist'}
          title={TONE_META.bright_minimalist.label}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
            tone === 'bright_minimalist'
              ? 'bg-ink text-ricePaper shadow-sm'
              : 'text-ink/75 hover:text-ink'
          }`}
        >
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full border"
            style={{
              backgroundColor: TONE_META.bright_minimalist.swatch,
              borderColor:
                tone === 'bright_minimalist'
                  ? 'rgba(246,242,234,0.5)'
                  : TONE_META.bright_minimalist.border,
            }}
          />
          <span className="hidden sm:inline">Tông 1</span>
          <span className="sm:hidden">Sáng</span>
        </button>

        <button
          type="button"
          onClick={() => setTone('warm_east_asian')}
          aria-pressed={tone === 'warm_east_asian'}
          title={TONE_META.warm_east_asian.label}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
            tone === 'warm_east_asian'
              ? 'bg-[#5A3E2B] text-ricePaper shadow-sm'
              : 'text-ink/75 hover:text-ink'
          }`}
        >
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full border"
            style={{
              backgroundColor: TONE_META.warm_east_asian.swatch,
              borderColor:
                tone === 'warm_east_asian'
                  ? 'rgba(246,242,234,0.45)'
                  : TONE_META.warm_east_asian.border,
            }}
          />
          <span className="hidden sm:inline">Tông 2</span>
          <span className="sm:hidden">Trà</span>
        </button>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Chuyển đổi tông trưng bày Dual-Tone"
      className={`inline-flex flex-wrap items-center gap-1.5 rounded-2xl border border-cloudBorder bg-white/80 p-1.5 backdrop-blur ${className}`}
    >
      <button
        type="button"
        onClick={() => setTone('bright_minimalist')}
        aria-pressed={tone === 'bright_minimalist'}
        className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
          tone === 'bright_minimalist'
            ? 'bg-ink text-ricePaper shadow-sm'
            : 'text-ink/75 hover:bg-ricePaper hover:text-ink'
        }`}
      >
        <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="flex flex-col leading-tight">
          <span className="text-xs font-semibold">Tông 1 — Sáng Tối Giản</span>
          <span
            className={`text-[10px] ${
              tone === 'bright_minimalist' ? 'text-parchment' : 'text-ink/70'
            }`}
          >
            Tường kem · hiện đại
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => setTone('warm_east_asian')}
        aria-pressed={tone === 'warm_east_asian'}
        className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
          tone === 'warm_east_asian'
            ? 'bg-[#5A3E2B] text-ricePaper shadow-sm'
            : 'text-ink/75 hover:bg-ricePaper hover:text-ink'
        }`}
      >
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="flex flex-col leading-tight">
          <span className="text-xs font-semibold">Tông 2 — Phòng Trà Á Đông</span>
          <span
            className={`text-[10px] ${
              tone === 'warm_east_asian' ? 'text-parchment' : 'text-ink/70'
            }`}
          >
            Gỗ óc chó · trầm ấm
          </span>
        </span>
      </button>
    </div>
  );
}
