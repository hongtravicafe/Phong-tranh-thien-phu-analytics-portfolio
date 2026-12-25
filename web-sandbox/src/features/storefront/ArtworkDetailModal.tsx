import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Frame,
  Image as ImageIcon,
  Info,
  Layers,
  MapPin,
  PenTool,
  Ruler,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BRAND_PUBLIC_CONFIG,
  getArtworkWebpForTone,
  resolveAssetUrl,
} from '../../data/brandPublicConfig';
import { CrossfadeImage } from '../../components/CrossfadeImage';
import { eventBus } from '../../lib/eventBus';
import { formatVnd } from '../../lib/pricing';
import { useGalleryTone } from '../../lib/storage';
import type { ArtworkItem, RoomPreset } from '../../types';
import { DualToneToggle } from './DualToneToggle';
import {
  FRAME_COLOR_LABELS,
  FRAME_STYLE_LABELS,
  isHcmOnlyArtwork,
  MATERIAL_LABELS,
  OCCASION_LABELS,
  SIZE_BADGE_LABELS,
} from './labels';

interface ArtworkDetailModalProps {
  artwork: ArtworkItem | null;
  rooms: RoomPreset[];
  onClose: () => void;
}

export function ArtworkDetailModal({
  artwork,
  rooms,
  onClose,
}: ArtworkDetailModalProps) {
  const navigate = useNavigate();
  const [tone] = useGalleryTone();
  const [viewMode, setViewMode] = useState<'room' | 'cutout'>('room');
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!artwork) return;
    setViewMode('room');

    eventBus.track('product_view', {
      product_id: artwork.slug,
      service_type: 'catalog',
      experiment_id: 'exp_visualizer_cta_v1',
      properties: {
        title: artwork.display_title,
        size_code: artwork.size_code,
        selling_price_vnd: artwork.selling_price_vnd,
        tone,
      },
    });
    // Track once per opened artwork (not re-firing on view toggle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artwork?.slug]);

  useEffect(() => {
    if (!artwork) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [artwork]);

  if (!artwork) return null;

  const roomImageUrl = getArtworkWebpForTone(artwork, tone, rooms);
  const cutoutUrl = resolveAssetUrl(artwork.cutout_webp);
  const isVisualizerSupported = artwork.use_in_visualizer === 'yes';
  const hcmOnly = isHcmOnlyArtwork(artwork.slug);

  const handleOrderReadyMade = () => {
    eventBus.track('add_to_cart', {
      product_id: artwork.slug,
      service_type: 'catalog',
      properties: {
        price_vnd: artwork.selling_price_vnd,
      },
    });
    onClose();
    navigate(`/configure?artwork=${artwork.slug}&service=catalog`);
  };

  const handleOrderCustomText = () => {
    onClose();
    navigate(`/configure?artwork=${artwork.slug}&service=custom_text`);
  };

  const handleOpenVisualizer = () => {
    if (!isVisualizerSupported) return;
    onClose();
    navigate(`/visualizer?artwork=${artwork.slug}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 p-0 backdrop-blur-sm md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="artwork-modal-title"
      onClick={onClose}
    >
      <div
        className="tp-bottom-sheet-in relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl rounded-b-none border border-cloudBorder bg-ricePaper shadow-2xl md:max-h-[92vh] md:max-w-5xl md:rounded-3xl lg:flex-row"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Mobile Bottom Sheet Handle */}
        <div
          aria-hidden="true"
          className="flex shrink-0 justify-center bg-[#EDE6D8] pb-1 pt-2.5 md:hidden"
        >
          <span className="h-1 w-10 rounded-full bg-ink/25" />
        </div>

        {/* Close Button */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Đóng cửa sổ chi tiết"
          className="absolute right-3.5 top-3.5 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-cloudBorder bg-ricePaper/95 text-ink shadow-sm transition hover:bg-ink hover:text-ricePaper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion md:h-9 md:w-9"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Scrollable inner wrapper on mobile so image + details flow smoothly */}
        <div className="flex flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">

        {/* Left: Visual Preview Pane */}
        <div className="flex flex-col justify-between border-b border-cloudBorder bg-[#EDE6D8] p-4 sm:p-6 lg:w-[56%] lg:border-b-0 lg:border-r">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 pr-10 lg:pr-0">
            <div
              role="group"
              aria-label="Chế độ xem ảnh tác phẩm"
              className="inline-flex rounded-full border border-cloudBorder bg-ricePaper p-0.5 text-xs font-medium shadow-sm"
            >
              <button
                type="button"
                onClick={() => setViewMode('room')}
                aria-pressed={viewMode === 'room'}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
                  viewMode === 'room'
                    ? 'bg-ink text-ricePaper'
                    : 'text-ink/75 hover:text-ink'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Phối cảnh phòng
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cutout')}
                aria-pressed={viewMode === 'cutout'}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
                  viewMode === 'cutout'
                    ? 'bg-ink text-ricePaper'
                    : 'text-ink/75 hover:text-ink'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Ảnh tách nền
              </button>
            </div>

            {viewMode === 'room' && <DualToneToggle variant="compact" />}
          </div>

          <div
            className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-cloudBorder ${
              viewMode === 'cutout'
                ? 'bg-[radial-gradient(#cfc4b2_1px,transparent_1px)] [background-size:16px_16px] bg-ricePaper p-6'
                : 'bg-ink/5'
            }`}
          >
            {viewMode === 'room' ? (
              <CrossfadeImage
                src={roomImageUrl}
                alt={artwork.display_title}
                width={1600}
                height={1200}
                decoding="async"
                durationMs={300}
                imgClassName="h-full w-full object-cover"
              />
            ) : (
              <img
                src={cutoutUrl}
                alt={`${artwork.display_title} — ảnh tách nền`}
                width={artwork.cutout_size_px[0]}
                height={artwork.cutout_size_px[1]}
                decoding="async"
                className="max-h-full max-w-full object-contain drop-shadow-[0_14px_26px_rgba(24,26,31,0.22)]"
              />
            )}

            {hcmOnly && (
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-sealVermilion px-3 py-1 text-[11px] font-semibold text-ricePaper shadow">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                Chỉ giao nội thành TP.HCM
              </span>
            )}
          </div>

          <p className="mt-3 flex items-center justify-between text-[11px] text-ink/70">
            <span>
              {viewMode === 'room'
                ? tone === 'bright_minimalist'
                  ? 'Đang xem: Tông 1 — Sáng Tối Giản (ảnh WebP đã căn tỷ lệ cm)'
                  : 'Đang xem: Tông 2 — Phòng Trà Á Đông (ảnh WebP đã căn tỷ lệ cm)'
                : `Ảnh tách nền ${artwork.cutout_size_px[0]}×${artwork.cutout_size_px[1]} px · ${artwork.sizes_kb.cutout} KB`}
            </span>
            <span className="hidden font-medium text-ink/70 sm:inline">
              Mã: {artwork.slug}
            </span>
          </p>
        </div>

        {/* Right: Metadata & Actions Pane */}
        <div className="flex flex-1 flex-col overflow-y-auto p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-ricePaper">
              {SIZE_BADGE_LABELS[artwork.size_code]}
            </span>
            <span className="rounded-full border border-cloudBorder bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink/80">
              {OCCASION_LABELS[artwork.occasion_category]}
            </span>
            <span className="rounded-full border border-cloudBorder bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink/70">
              {artwork.orientation === 'horizontal' ? 'Khổ ngang' : 'Khổ dọc'}
            </span>
          </div>

          <h2
            id="artwork-modal-title"
            className="mt-3 font-serif text-3xl font-semibold leading-tight text-ink"
          >
            {artwork.display_title}
          </h2>

          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-2xl font-bold text-sealVermilion">
              {formatVnd(artwork.selling_price_vnd)}
            </span>
            <span className="text-xs text-ink/70">
              (giá mẫu sẵn · không tính phí tạo mẫu)
            </span>
          </div>

          {/* Calligraphy text & meaning */}
          <div className="mt-4 rounded-2xl border border-cloudBorder bg-white/80 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink/70">
              Chữ đại tự & nội dung
            </div>
            <p className="mt-1 font-serif text-2xl font-semibold text-crimsonAccent">
              {artwork.calligraphy_text}
            </p>
            {artwork.sub_text_meaning ? (
              <p className="mt-1.5 text-sm leading-relaxed text-ink/80">
                {artwork.sub_text_meaning}
              </p>
            ) : (
              <p className="mt-1 text-xs italic text-ink/70">
                Tác phẩm tối giản không kèm tiểu tự phụ.
              </p>
            )}
          </div>

          {/* Dimension Rule Callout */}
          <div className="mt-3 rounded-2xl border border-sealVermilion/25 bg-sealVermilion/[0.04] p-3.5">
            <div className="flex items-start gap-2">
              <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-sealVermilion" aria-hidden="true" />
              <div className="text-xs leading-relaxed text-ink/85">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>
                    Lọt lòng (sau kính):{' '}
                    <strong className="font-semibold text-ink">
                      {artwork.inner_width_cm} × {artwork.inner_height_cm} cm
                    </strong>
                  </span>
                  <span>
                    Phủ bì ước tính:{' '}
                    <strong className="font-semibold text-ink">
                      {artwork.outer_est_width_cm} × {artwork.outer_est_height_cm} cm
                    </strong>
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-ink/75">
                  {BRAND_PUBLIC_CONFIG.dimensionRuleNote}
                </p>
              </div>
            </div>
          </div>

          {/* Specifications Grid */}
          <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-cloudBorder bg-white/70 p-2.5">
              <dt className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-ink/70">
                <Sparkles className="h-3 w-3" aria-hidden="true" /> Chất liệu
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {MATERIAL_LABELS[artwork.material]}
              </dd>
            </div>
            <div className="rounded-xl border border-cloudBorder bg-white/70 p-2.5">
              <dt className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-ink/70">
                <Frame className="h-3 w-3" aria-hidden="true" /> Kiểu khung
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {FRAME_STYLE_LABELS[artwork.frame_style]}
              </dd>
            </div>
            <div className="rounded-xl border border-cloudBorder bg-white/70 p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-ink/70">
                Màu khung
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {FRAME_COLOR_LABELS[artwork.frame_color]}
              </dd>
            </div>
            <div className="rounded-xl border border-cloudBorder bg-white/70 p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-ink/70">
                Giao nhận
              </dt>
              <dd
                className={`mt-0.5 font-medium ${
                  hcmOnly ? 'text-crimsonAccent' : 'text-ink'
                }`}
              >
                {hcmOnly ? 'Chỉ nội thành TP.HCM' : 'Nội thành & 3PL toàn quốc'}
              </dd>
            </div>
          </dl>

          {/* CTAs */}
          <div className="mt-5 space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleOrderReadyMade}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-ricePaper shadow-sm transition hover:bg-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              Đặt bức tranh sẵn này (Configurator)
            </button>

            <button
              type="button"
              onClick={handleOrderCustomText}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink/25 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-sealVermilion hover:text-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
            >
              <PenTool className="h-4 w-4" aria-hidden="true" />
              Đặt viết nội dung riêng theo mẫu này
            </button>

            {isVisualizerSupported ? (
              <button
                type="button"
                onClick={handleOpenVisualizer}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-sealVermilion/40 bg-sealVermilion/5 px-4 py-2.5 text-sm font-semibold text-crimsonAccent transition hover:bg-sealVermilion hover:text-ricePaper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Ướm thử lên tường 2D
              </button>
            ) : (
              <div className="rounded-xl border border-cloudBorder bg-[#EFE9DD] p-3">
                <button
                  type="button"
                  disabled
                  className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-ink/10 px-3 py-2 text-xs font-semibold text-ink/70"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Ướm thử lên tường 2D (Không khả dụng)
                </button>
                <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink/75">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sealVermilion" aria-hidden="true" />
                  Lưu ý trưng bày: Hộp gỗ chú tiểu để bàn 3D không áp dụng ướm phẳng 2D lên tường.
                </p>
              </div>
            )}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
