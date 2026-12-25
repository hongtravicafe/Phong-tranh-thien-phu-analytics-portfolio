import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Info,
  RotateCcw,
  Ruler,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import manifestJson from '../../data/web_assets_manifest.json';
import { BRAND_PUBLIC_CONFIG } from '../../data/brandPublicConfig';
import { useGalleryTone } from '../../lib/storage';
import type { ArtworkItem, SizeCode, WebAssetsManifest } from '../../types';
import { ArtworkCard } from './ArtworkCard';
import { ArtworkDetailModal } from './ArtworkDetailModal';
import { DualToneToggle } from './DualToneToggle';
import { ScrollReveal } from '../../components/ScrollReveal';
import {
  matchesOccasionFilter,
  normalizeVietnameseSearch,
  OCCASION_FILTER_OPTIONS,
  ORIENTATION_FILTER_OPTIONS,
  SIZE_FILTER_OPTIONS,
} from './labels';

const manifest = manifestJson as unknown as WebAssetsManifest;

type OccasionFilter = 'all' | 'tan_gia' | 'khai_truong' | 'trang_tri' | 'tri_an' | 'khac';
type OrientationFilter = 'all' | 'horizontal' | 'vertical';

export function CatalogPage() {
  const [tone] = useGalleryTone();
  const [occasionFilter, setOccasionFilter] = useState<OccasionFilter>('all');
  const [sizeFilter, setSizeFilter] = useState<'all' | SizeCode>('all');
  const [orientationFilter, setOrientationFilter] = useState<OrientationFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArtwork, setSelectedArtwork] = useState<ArtworkItem | null>(null);

  const filteredArtworks = useMemo(() => {
    const q = normalizeVietnameseSearch(searchQuery.trim());

    return manifest.artworks.filter((artwork) => {
      if (!matchesOccasionFilter(artwork, occasionFilter)) return false;
      if (sizeFilter !== 'all' && artwork.size_code !== sizeFilter) return false;
      if (orientationFilter !== 'all' && artwork.orientation !== orientationFilter) {
        return false;
      }
      if (q) {
        const haystack = normalizeVietnameseSearch(
          `${artwork.display_title} ${artwork.calligraphy_text} ${artwork.sub_text_meaning ?? ''} ${artwork.slug}`
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [occasionFilter, sizeFilter, orientationFilter, searchQuery]);

  const hasActiveFilters =
    occasionFilter !== 'all' ||
    sizeFilter !== 'all' ||
    orientationFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setOccasionFilter('all');
    setSizeFilter('all');
    setOrientationFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="bg-rice-surface pb-16">
      {/* Page Header */}
      <section className="border-b border-cloudBorder bg-white/55">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sealVermilion">
                Tuyển chọn phòng tranh · 100% ảnh chụp tác phẩm thật
              </p>
              <h1 className="mt-1 font-serif text-4xl font-semibold text-ink sm:text-5xl">
                Bộ sưu tập 24 tác phẩm
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/70">
                Toàn bộ {manifest.artworks.length} tác phẩm đã tách nền sạch và phối cảnh vào{' '}
                {manifest.total_rooms} không gian chuẩn tỷ lệ cm. Chạm bất kỳ tác phẩm nào để xem ý
                nghĩa câu đối, ảnh tách nền hoặc chuyển sang ướm thử tường 2D.
              </p>
            </div>

            <div className="shrink-0">
              <DualToneToggle variant="prominent" />
            </div>
          </div>

          {/* Info strip: Policy 2A + Dimension rule */}
          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-2xl border border-sealVermilion/25 bg-sealVermilion/[0.04] p-3.5 text-xs leading-relaxed text-ink/85">
              <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-sealVermilion" />
              <p>
                <strong>Quy tắc kích thước:</strong>{' '}
                {BRAND_PUBLIC_CONFIG.dimensionRuleNote} Mỗi thẻ tác phẩm hiển thị{' '}
                <strong>lọt lòng cm</strong>; chi tiết phủ bì ước tính hiển thị trong cửa sổ
                tác phẩm.
              </p>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-2xl border border-cloudBorder bg-ricePaper p-3.5 text-xs leading-relaxed text-ink/80 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink/70" aria-hidden="true" />
                <p>
                  <strong>Liễn giấy 20×54 không khung (50.000đ)</strong> và vật phẩm nhỏ chưa có
                  ảnh riêng được cấu hình trực tiếp trong mục đặt chữ.
                </p>
              </div>
              <Link
                to="/configure?service=custom_text"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-[11px] font-semibold text-ricePaper transition hover:bg-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
              >
                Đặt liễn giấy
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="rounded-2xl border border-cloudBorder bg-white/85 p-4 shadow-sm backdrop-blur">
          <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
            {/* Search input */}
            <div className="lg:col-span-4">
              <label
                htmlFor="catalog-search"
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/70"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                Tìm kiếm tác phẩm
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/60"
                  aria-hidden="true"
                />
                <input
                  id="catalog-search"
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Tên tranh, chữ đại tự, câu đối..."
                  className="w-full rounded-xl border border-cloudBorder bg-ricePaper/60 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink/65 focus:border-sealVermilion focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
                />
              </div>
            </div>

            {/* Occasion filter */}
            <div className="lg:col-span-5">
              <span
                id="occasion-filter-label"
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/70"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Danh mục dịp tặng
              </span>
              <div
                role="group"
                aria-labelledby="occasion-filter-label"
                className="flex flex-wrap gap-1.5"
              >
                {OCCASION_FILTER_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setOccasionFilter(option.value)}
                    aria-pressed={occasionFilter === option.value}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
                      occasionFilter === option.value
                        ? 'bg-ink text-ricePaper shadow-sm'
                        : 'border border-cloudBorder bg-ricePaper/70 text-ink/75 hover:border-ink/35 hover:text-ink'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Orientation filter */}
            <div className="lg:col-span-3">
              <span
                id="orientation-filter-label"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-ink/70"
              >
                Hướng tranh
              </span>
              <div
                role="group"
                aria-labelledby="orientation-filter-label"
                className="flex flex-wrap gap-1.5"
              >
                {ORIENTATION_FILTER_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setOrientationFilter(option.value)}
                    aria-pressed={orientationFilter === option.value}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
                      orientationFilter === option.value
                        ? 'bg-sealVermilion text-ricePaper shadow-sm'
                        : 'border border-cloudBorder bg-ricePaper/70 text-ink/75 hover:border-ink/35 hover:text-ink'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Second row: Size pills + live count + reset */}
          <div className="mt-4 flex flex-col gap-3 border-t border-cloudBorder/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-labelledby="size-filter-label"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span
                id="size-filter-label"
                className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-ink/70"
              >
                Kích thước:
              </span>
              {SIZE_FILTER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSizeFilter(option.value)}
                  aria-pressed={sizeFilter === option.value}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
                    sizeFilter === option.value
                      ? 'bg-ink text-ricePaper'
                      : 'border border-cloudBorder bg-ricePaper/60 text-ink/75 hover:border-ink/35 hover:text-ink'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span aria-live="polite" className="font-medium text-ink/75">
                Hiển thị{' '}
                <strong className="font-bold text-ink">{filteredArtworks.length}</strong> /{' '}
                {manifest.artworks.length} tác phẩm thật
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-cloudBorder bg-ricePaper px-2.5 py-1 font-medium text-sealVermilion transition hover:border-sealVermilion hover:bg-sealVermilion/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Đặt lại
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Gallery Grid */}
      <section
        aria-labelledby="catalog-grid-heading"
        className="mx-auto max-w-7xl px-4 pt-7 sm:px-6"
      >
        <h2 id="catalog-grid-heading" className="sr-only">
          Danh sách tác phẩm trưng bày
        </h2>
        {filteredArtworks.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-cloudBorder bg-white/75 px-6 py-16 text-center">
            <p className="font-serif text-2xl font-semibold text-ink">
              Không tìm thấy tác phẩm phù hợp
            </p>
            <p className="mt-2 text-sm text-ink/70">
              Thử nới lỏng bộ lọc danh mục, kích thước hoặc từ khóa tìm kiếm.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-ricePaper transition hover:bg-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Hiện lại tất cả 24 tác phẩm
            </button>
          </div>
        ) : (
          <ScrollReveal>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredArtworks.map((artwork) => (
                <ArtworkCard
                  key={artwork.slug}
                  artwork={artwork}
                  rooms={manifest.rooms}
                  tone={tone}
                  onSelect={setSelectedArtwork}
                />
              ))}
            </div>
          </ScrollReveal>
        )}
      </section>

      <ArtworkDetailModal
        artwork={selectedArtwork}
        rooms={manifest.rooms}
        onClose={() => setSelectedArtwork(null)}
      />
    </div>
  );
}
