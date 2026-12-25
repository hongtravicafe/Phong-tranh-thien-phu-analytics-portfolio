import { useMemo, useState } from 'react';
import { Check, Layers, Ruler } from 'lucide-react';
import type { GalleryTone, RoomPreset } from '../../types';
import { resolveAssetUrl } from '../../data/brandPublicConfig';
import { getRoomShortTone } from './visualizerUtils';

interface RoomPickerPanelProps {
  rooms: RoomPreset[];
  totalRooms: number;
  selectedRoomId: string;
  galleryTone: GalleryTone;
  onSelectRoom: (room: RoomPreset) => void;
  onChangeTone: (tone: GalleryTone) => void;
}

type RoomToneFilter = 'all' | GalleryTone;

export function RoomPickerPanel({
  rooms,
  totalRooms,
  selectedRoomId,
  galleryTone,
  onSelectRoom,
  onChangeTone,
}: RoomPickerPanelProps) {
  const [toneFilter, setToneFilter] = useState<RoomToneFilter>('all');

  const brightCount = useMemo(
    () => rooms.filter((r) => r.tone === 'bright_minimalist').length,
    [rooms]
  );
  const warmCount = useMemo(
    () => rooms.filter((r) => r.tone === 'warm_east_asian').length,
    [rooms]
  );

  const visibleRooms = useMemo(() => {
    if (toneFilter === 'all') return rooms;
    return rooms.filter((r) => r.tone === toneFilter);
  }, [rooms, toneFilter]);

  const handleToneFilter = (next: RoomToneFilter) => {
    setToneFilter(next);
    if (next === 'bright_minimalist' || next === 'warm_east_asian') {
      onChangeTone(next);
    }
  };

  return (
    <div className="rounded-2xl border border-cloudBorder bg-white/80 p-4 shadow-sm backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2">
          <Layers className="mt-0.5 h-4 w-4 shrink-0 text-sealVermilion" />
          <div>
            <h2 className="font-serif text-xl font-semibold leading-snug text-ink">
              {rooms.length} không gian phù hợp với cỡ tranh đang chọn
            </h2>
            <p className="text-[11px] text-ink/60">
              Lọc tự động từ {totalRooms} không gian chuẩn tỷ lệ
            </p>
          </div>
        </div>
        <span className="rounded-full border border-cloudBorder bg-ricePaper px-2.5 py-0.5 text-[11px] font-medium text-ink/70">
          Đồng bộ:{' '}
          {galleryTone === 'bright_minimalist'
            ? 'Tông 1 — Sáng Tối Giản'
            : 'Tông 2 — Phòng Trà Á Đông'}
        </span>
      </div>

      {/* Tone filter chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => handleToneFilter('all')}
          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
            toneFilter === 'all'
              ? 'bg-ink text-ricePaper'
              : 'border border-cloudBorder bg-ricePaper/70 text-ink/80 hover:border-ink/40'
          }`}
        >
          Tất cả ({rooms.length})
        </button>
        <button
          type="button"
          onClick={() => handleToneFilter('bright_minimalist')}
          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
            toneFilter === 'bright_minimalist'
              ? 'bg-ink text-ricePaper'
              : 'border border-cloudBorder bg-ricePaper/70 text-ink/80 hover:border-ink/40'
          }`}
        >
          Tông 1 — Sáng ({brightCount})
        </button>
        <button
          type="button"
          onClick={() => handleToneFilter('warm_east_asian')}
          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
            toneFilter === 'warm_east_asian'
              ? 'bg-ink text-ricePaper'
              : 'border border-cloudBorder bg-ricePaper/70 text-ink/80 hover:border-ink/40'
          }`}
        >
          Tông 2 — Phòng trà ({warmCount})
        </button>
      </div>

      {/* Room cards */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
        {visibleRooms.map((room) => {
          const isSelected = room.bg_id === selectedRoomId;
          const isTabletop = room.hang_zone.mode === 'tabletop_rest';

          return (
            <button
              key={room.bg_id}
              type="button"
              onClick={() => onSelectRoom(room)}
              className={`group flex w-full items-center gap-3 rounded-xl border p-2 text-left transition ${
                isSelected
                  ? 'border-sealVermilion bg-parchment/25 shadow-sm ring-1 ring-sealVermilion/40'
                  : 'border-cloudBorder bg-ricePaper/50 hover:border-ink/30 hover:bg-ricePaper'
              }`}
            >
              <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-cloudBorder bg-ink/5">
                <img
                  src={resolveAssetUrl(room.webp_file)}
                  alt={room.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {isSelected && (
                  <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-sealVermilion text-white shadow">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-block shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      room.tone === 'bright_minimalist'
                        ? 'bg-white text-ink border border-cloudBorder'
                        : 'bg-ink text-parchment'
                    }`}
                  >
                    {room.tone === 'bright_minimalist' ? 'Tông 1' : 'Tông 2'}
                  </span>
                  <span
                    className={`inline-block shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      isTabletop
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {isTabletop ? 'Đặt bàn' : 'Treo tường'}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-xs font-medium text-ink">
                  {room.name}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-ink/65">
                  <span className="inline-flex items-center gap-0.5">
                    <Ruler className="h-2.5 w-2.5" />
                    Chuẩn: {room.reference_width_cm} cm
                  </span>
                  <span>•</span>
                  <span className="font-mono">{room.px_per_cm.toFixed(2)} px/cm</span>
                </div>
                <span className="sr-only">{getRoomShortTone(room.tone)}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
