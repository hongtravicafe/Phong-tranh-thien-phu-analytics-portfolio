import { Eye, Layers, MapPin, Ruler } from 'lucide-react';
import { getArtworkWebpForTone } from '../../data/brandPublicConfig';
import { CrossfadeImage } from '../../components/CrossfadeImage';
import { formatVnd } from '../../lib/pricing';
import type { ArtworkItem, GalleryTone, RoomPreset } from '../../types';
import {
  isBlankTemplateArtwork,
  isHcmOnlyArtwork,
  OCCASION_LABELS,
  SIZE_BADGE_LABELS,
} from './labels';

interface ArtworkCardProps {
  artwork: ArtworkItem;
  rooms: RoomPreset[];
  tone: GalleryTone;
  onSelect: (artwork: ArtworkItem) => void;
  compact?: boolean;
}

export function ArtworkCard({
  artwork,
  rooms,
  tone,
  onSelect,
  compact = false,
}: ArtworkCardProps) {
  const imageUrl = getArtworkWebpForTone(artwork, tone, rooms);
  const hcmOnly = isHcmOnlyArtwork(artwork.slug);
  const isVisualizerSupported = artwork.use_in_visualizer === 'yes';
  const isBlank = isBlankTemplateArtwork(artwork);

  return (
    <article
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-cloudBorder bg-white/75 transition-all duration-300 hover:-translate-y-0.5 hover:border-ink/35 hover:bg-white hover:shadow-lg hover:shadow-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
      onClick={() => onSelect(artwork)}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(artwork);
        }
      }}
      aria-label={`Xem chi tiết tác phẩm ${artwork.display_title}`}
    >
      {/* Room Preview Image */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-parchment/30">
        <CrossfadeImage
          src={imageUrl}
          alt={`${artwork.display_title} — ${
            tone === 'bright_minimalist' ? 'Tông 1 Sáng Tối Giản' : 'Tông 2 Phòng Trà Á Đông'
          }`}
          width={1600}
          height={1200}
          loading="lazy"
          decoding="async"
          durationMs={300}
          imgClassName="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />

        {/* Subtle gradient overlay for top badges */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-16 bg-gradient-to-b from-ink/35 to-transparent" />

        {/* Top-left badges */}
        <div className="absolute left-2.5 top-2.5 z-[3] flex flex-wrap gap-1.5">
          <span className="rounded-full bg-ricePaper/95 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-ink shadow-sm">
            {SIZE_BADGE_LABELS[artwork.size_code]}
          </span>
          {isBlank && (
            <span className="rounded-full bg-ink/85 px-2.5 py-0.5 text-[10px] font-medium text-parchment shadow-sm">
              Phôi trống
            </span>
          )}
        </div>

        {/* Top-right occasion tag */}
        <span className="absolute right-2.5 top-2.5 z-[3] rounded-full bg-ink/75 px-2.5 py-0.5 text-[10px] font-medium text-ricePaper backdrop-blur-sm">
          {OCCASION_LABELS[artwork.occasion_category]}
        </span>

        {/* Bottom status badges */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 z-[3] flex items-center justify-between gap-1.5">
          <div className="flex flex-wrap gap-1.5">
            {hcmOnly && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sealVermilion px-2.5 py-0.5 text-[10px] font-semibold text-ricePaper shadow-sm">
                <MapPin className="h-2.5 w-2.5" aria-hidden="true" />
                Chỉ giao nội thành TP.HCM
              </span>
            )}
            {!isVisualizerSupported && !hcmOnly && (
              <span className="inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-0.5 text-[10px] font-medium text-ricePaper shadow-sm">
                <Layers className="h-2.5 w-2.5" aria-hidden="true" />
                Để bàn 3D
              </span>
            )}
          </div>

          <span className="inline-flex translate-y-1 items-center gap-1 rounded-full bg-ricePaper/95 px-2.5 py-1 text-[10px] font-semibold text-ink opacity-0 shadow-sm transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
            <Eye className="h-3 w-3 text-sealVermilion" aria-hidden="true" />
            Chi tiết
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className={`flex flex-1 flex-col ${compact ? 'p-3.5' : 'p-4'}`}>
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-serif text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-crimsonAccent">
            {artwork.display_title}
          </h3>
          <span className="shrink-0 rounded border border-cloudBorder bg-ricePaper px-1.5 py-0.5 text-[10px] font-medium text-ink/70">
            #{String(artwork.stt).padStart(2, '0')}
          </span>
        </div>

        {!compact && (
          <p className="mt-1 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-ink/70">
            {artwork.sub_text_meaning ?? `Đại tự: “${artwork.calligraphy_text}”`}
          </p>
        )}

        {/* Dimension metadata */}
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink/70">
          <Ruler className="h-3.5 w-3.5 shrink-0 text-sealVermilion/80" aria-hidden="true" />
          <span>
            Lọt lòng{' '}
            <strong className="font-semibold text-ink">
              {artwork.inner_width_cm}×{artwork.inner_height_cm} cm
            </strong>
          </span>
          <span className="text-ink/50" aria-hidden="true">·</span>
          <span className="text-ink/70">
            {artwork.orientation === 'horizontal' ? 'Ngang' : 'Dọc'}
          </span>
        </div>

        {/* Footer price & action hint */}
        <div className="mt-auto flex items-end justify-between border-t border-cloudBorder/70 pt-3">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-wider text-ink/70">
              Giá niêm yết
            </span>
            <span className="text-base font-bold text-ink">
              {formatVnd(artwork.selling_price_vnd)}
            </span>
          </div>

          <span className="text-xs font-medium text-sealVermilion transition-transform duration-200 group-hover:translate-x-0.5">
            {isVisualizerSupported ? 'Xem & ướm 2D →' : 'Xem mẫu →'}
          </span>
        </div>
      </div>
    </article>
  );
}
