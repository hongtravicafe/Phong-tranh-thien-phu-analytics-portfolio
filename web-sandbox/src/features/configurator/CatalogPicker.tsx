import { AlertTriangle, Check, PackageCheck, Sparkles } from 'lucide-react';
import { getArtworkWebpForTone } from '../../data/brandPublicConfig';
import { formatVnd, SMALL_ITEMS_CATALOG } from '../../lib/pricing';
import { useGalleryTone } from '../../lib/storage';
import type { ArtworkItem, RoomPreset } from '../../types';
import { BLOCKED_EXTERNAL_SLUG_SET } from './constants';

export type CatalogSelection =
  | { kind: 'artwork'; artwork: ArtworkItem }
  | { kind: 'small_item'; key: 'go_chu_tieu' | 'da' };

interface CatalogPickerProps {
  artworks: ArtworkItem[];
  rooms: RoomPreset[];
  selection: CatalogSelection;
  onSelect: (next: CatalogSelection) => void;
}

export function CatalogPicker({
  artworks,
  rooms,
  selection,
  onSelect,
}: CatalogPickerProps) {
  const [tone] = useGalleryTone();

  return (
    <div className="space-y-5">
      {/* Required ready-stock business rule badge */}
      <div className="flex items-start gap-3 rounded-xl border border-emerald-300/70 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
        <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <div>
          <span className="font-semibold">Quy tắc hàng có sẵn: </span>
          Tranh/vật phẩm có sẵn — bỏ qua khâu viết, quay video &amp; đóng khung; giao ngay không trừ trần công suất xưởng.
        </div>
      </div>

      {/* 24 real artworks grid */}
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">
            Chọn tác phẩm có sẵn ({artworks.length} mẫu thật)
          </h3>
          <span className="text-[11px] text-ink/60">
            Hiển thị theo tông nền hiện tại
          </span>
        </div>

        <div className="grid max-h-[460px] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
          {artworks.map((art) => {
            const isSelected =
              selection.kind === 'artwork' && selection.artwork.slug === art.slug;
            const thumbUrl = getArtworkWebpForTone(art, tone, rooms);
            const hcmOnly = BLOCKED_EXTERNAL_SLUG_SET.has(art.slug);

            return (
              <button
                key={art.slug}
                type="button"
                onClick={() => onSelect({ kind: 'artwork', artwork: art })}
                className={`group flex flex-col overflow-hidden rounded-xl border text-left transition ${
                  isSelected
                    ? 'border-sealVermilion bg-white ring-2 ring-sealVermilion/20'
                    : 'border-cloudBorder bg-white/80 hover:border-ink/40'
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-parchment/30">
                  <img
                    src={thumbUrl}
                    alt={art.display_title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  {isSelected && (
                    <span className="absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-sealVermilion text-white shadow">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                  {hcmOnly && (
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-amber-900/85 px-2 py-0.5 text-[10px] font-medium text-amber-50">
                      <AlertTriangle className="h-2.5 w-2.5" />
                      Chỉ giao TP.HCM
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <div className="line-clamp-1 font-serif text-base font-semibold text-ink">
                      {art.calligraphy_text}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[11px] text-ink/65">
                      {art.display_title}
                    </div>
                    <div className="mt-1.5 text-[10px] leading-snug text-ink/60">
                      <div>
                        Lọt lòng: <span className="font-medium text-ink">{art.inner_width_cm}×{art.inner_height_cm} cm</span>
                      </div>
                      <div>
                        Phủ bì ước tính: <span className="font-medium text-ink">{art.outer_est_width_cm}×{art.outer_est_height_cm} cm</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-cloudBorder/60 pt-2">
                    <span className="text-xs font-bold tabular-nums text-sealVermilion">
                      {formatVnd(art.selling_price_vnd)}
                    </span>
                    <span className="rounded bg-ricePaper px-1.5 py-0.5 font-mono text-[10px] text-ink/70">
                      {art.size_code}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Small ready items */}
      <div className="border-t border-cloudBorder pt-4">
        <div className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
          <Sparkles className="h-4 w-4 text-sealVermilion" />
          Hoặc chọn vật phẩm nhỏ có sẵn
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(['go_chu_tieu', 'da'] as const).map((key) => {
            const item = SMALL_ITEMS_CATALOG[key];
            const isSelected =
              selection.kind === 'small_item' && selection.key === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelect({ kind: 'small_item', key })}
                className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? 'border-sealVermilion bg-white ring-2 ring-sealVermilion/20'
                    : 'border-cloudBorder bg-white/80 hover:border-ink/40'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold text-ink">{item.label}</div>
                  <div className="mt-1 inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                    <AlertTriangle className="h-2.5 w-2.5" />
                    Chỉ giao nội thành TP.HCM / Nhận tại tiệm
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-sm font-bold tabular-nums text-sealVermilion">
                    {formatVnd(item.priceVnd)}
                  </span>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sealVermilion">
                      <Check className="h-3 w-3" /> Đang chọn
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
