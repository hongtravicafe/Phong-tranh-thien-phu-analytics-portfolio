import { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import type { ArtworkItem } from '../../types';
import { resolveAssetUrl } from '../../data/brandPublicConfig';
import { formatVnd } from '../../lib/pricing';
import { formatCm, getArtworkGroupLabel } from './visualizerUtils';

interface ArtworkStripPanelProps {
  artworks: ArtworkItem[];
  selectedSlug: string;
  onSelectArtwork: (artwork: ArtworkItem) => void;
}

type GroupFilter =
  | 'all'
  | 'wide_horizontal'
  | 'mid_square_vertical'
  | 'silk_scroll'
  | 'tabletop_box';

export function ArtworkStripPanel({
  artworks,
  selectedSlug,
  onSelectArtwork,
}: ArtworkStripPanelProps) {
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');

  const counts = useMemo(() => {
    const map: Record<GroupFilter, number> = {
      all: artworks.length,
      wide_horizontal: 0,
      mid_square_vertical: 0,
      silk_scroll: 0,
      tabletop_box: 0,
    };
    for (const art of artworks) {
      if (art.display_group in map) {
        map[art.display_group as GroupFilter] += 1;
      }
    }
    return map;
  }, [artworks]);

  const filteredArtworks = useMemo(() => {
    if (groupFilter === 'all') return artworks;
    return artworks.filter((a) => a.display_group === groupFilter);
  }, [artworks, groupFilter]);

  const filterChips: Array<{ key: GroupFilter; label: string }> = [
    { key: 'all', label: `Tất cả (${counts.all})` },
    { key: 'wide_horizontal', label: `Tranh ngang (${counts.wide_horizontal})` },
    { key: 'mid_square_vertical', label: `Vuông / Đứng (${counts.mid_square_vertical})` },
    { key: 'silk_scroll', label: `Trục bồi lụa (${counts.silk_scroll})` },
    { key: 'tabletop_box', label: `Để bàn (${counts.tabletop_box})` },
  ];

  return (
    <section className="rounded-2xl border border-cloudBorder bg-white/85 p-4 shadow-sm backdrop-blur-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
              Chọn tác phẩm ướm thử
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-sealVermilion/30 bg-sealVermilion/10 px-2.5 py-0.5 text-[11px] font-semibold text-crimsonAccent">
              <Sparkles className="h-3 w-3" />
              {artworks.length}/24 tác phẩm tách nền chuẩn tỷ lệ thực
            </span>
          </div>
          <p className="mt-0.5 text-xs text-ink/65">
            Đã lọc loại trừ 2 mẫu hộp gỗ chú tiểu để bàn (
            <code className="rounded bg-ricePaper px-1 py-0.5 font-mono text-[11px]">
              img_2658
            </code>
            ,{' '}
            <code className="rounded bg-ricePaper px-1 py-0.5 font-mono text-[11px]">
              img_2665
            </code>
            ) để đảm bảo tỷ lệ treo tường chính xác.
          </p>
        </div>
      </div>

      {/* Group filter chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {filterChips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => setGroupFilter(chip.key)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              groupFilter === chip.key
                ? 'bg-ink text-ricePaper'
                : 'border border-cloudBorder bg-ricePaper/70 text-ink/80 hover:border-ink/40'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Scrollable thumbnail gallery */}
      <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
        {filteredArtworks.map((artwork) => {
          const isSelected = artwork.slug === selectedSlug;
          return (
            <button
              key={artwork.slug}
              type="button"
              onClick={() => onSelectArtwork(artwork)}
              className={`group relative flex w-40 shrink-0 flex-col overflow-hidden rounded-xl border text-left transition-[border-color,background-color,transform,box-shadow] duration-150 ease-out sm:w-44 ${
                isSelected
                  ? 'scale-[1.02] border-sealVermilion bg-parchment/25 shadow-md ring-1 ring-sealVermilion/30'
                  : 'scale-100 border-cloudBorder bg-ricePaper/60 hover:border-ink/35 hover:bg-ricePaper'
              }`}
            >
              <div className="relative flex h-28 w-full items-center justify-center bg-[radial-gradient(#d8cebe_0.8px,transparent_0.8px)] p-2.5 [background-size:10px_10px]">
                <img
                  src={resolveAssetUrl(artwork.cutout_webp)}
                  alt={artwork.display_title}
                  loading="lazy"
                  className="max-h-full max-w-full object-contain drop-shadow-[0_6px_10px_rgba(24,26,31,0.28)] transition-transform duration-300 group-hover:scale-105"
                />
                {isSelected && (
                  <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-sealVermilion text-white shadow">
                    <Check className="h-3 w-3" />
                  </span>
                )}
                <span className="absolute bottom-1.5 left-1.5 rounded bg-ink/80 px-1.5 py-0.5 text-[9px] font-medium text-ricePaper">
                  {getArtworkGroupLabel(artwork.display_group)}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-2.5">
                <p className="line-clamp-2 text-xs font-semibold leading-snug text-ink">
                  {artwork.display_title}
                </p>
                <div className="mt-2 flex items-end justify-between gap-1 text-[10px]">
                  <span className="rounded border border-cloudBorder bg-white/80 px-1.5 py-0.5 font-mono text-ink/75">
                    {formatCm(artwork.outer_est_width_cm)}×
                    {formatCm(artwork.outer_est_height_cm)}cm
                  </span>
                  <span className="font-semibold text-crimsonAccent">
                    {formatVnd(artwork.selling_price_vnd)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
