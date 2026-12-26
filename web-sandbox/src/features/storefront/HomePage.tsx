import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Clock,
  Compass,
  ExternalLink,
  Gift,
  PenTool,
  Ruler,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import manifestJson from '../../data/web_assets_manifest.json';
import {
  BRAND_PUBLIC_CONFIG,
  getArtworkWebpForTone,
} from '../../data/brandPublicConfig';
import { eventBus } from '../../lib/eventBus';
import {
  formatVnd,
  HCM_FLAT_SHIPPING_FEE_VND,
  HCM_FREESHIP_THRESHOLD_VND,
  SIZE_SPECS,
  SLA_STANDARD_LABEL,
} from '../../lib/pricing';
import { useGalleryTone } from '../../lib/storage';
import type { ArtworkItem, WebAssetsManifest } from '../../types';
import { ArtworkCard } from './ArtworkCard';
import { ArtworkDetailModal } from './ArtworkDetailModal';
import { DualToneToggle } from './DualToneToggle';
import { CrossfadeImage } from '../../components/CrossfadeImage';
import { ScrollReveal } from '../../components/ScrollReveal';

const manifest = manifestJson as unknown as WebAssetsManifest;

const HERO_SLUGS = ['tam', 'gia_hoa_van_su_hung', 'img_2654'] as const;
const HERO_SHORT_LABELS: Record<string, string> = {
  tam: 'Tâm',
  gia_hoa_van_su_hung: 'Gia Hòa',
  img_2654: 'Cha Mẹ',
};
const FEATURED_SLUGS = [
  'gia_hoa_van_su_hung',
  'tam',
  'img_2651',
  'img_2652',
  'img_2654',
  'img_2659',
  'img_2660',
  'truc_boi_lua_01_tam_do',
] as const;

const SIZE_TRANSPARENCY_ORDER = [
  'S',
  'M',
  'L',
  'XL',
  'LIEN_GIAY',
  'TRUC_BOI',
] as const;

export function HomePage() {
  const navigate = useNavigate();
  const [tone] = useGalleryTone();
  const [heroSlug, setHeroSlug] = useState<string>(HERO_SLUGS[0]);
  const [selectedArtwork, setSelectedArtwork] = useState<ArtworkItem | null>(null);
  const [activeFeaturedIndex, setActiveFeaturedIndex] = useState(0);
  const featuredTrackRef = useRef<HTMLDivElement | null>(null);
  const featuredCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const scrollEndTimerRef = useRef<number | null>(null);
  const rafScrollRef = useRef<number | null>(null);
  const pointerDownRef = useRef(false);

  const heroArtworks = useMemo(
    () =>
      HERO_SLUGS.map((slug) => manifest.artworks.find((a) => a.slug === slug)).filter(
        (a): a is ArtworkItem => Boolean(a)
      ),
    []
  );

  const activeHero =
    heroArtworks.find((a) => a.slug === heroSlug) ?? heroArtworks[0] ?? manifest.artworks[0];

  const featuredArtworks = useMemo(
    () =>
      FEATURED_SLUGS.map((slug) => manifest.artworks.find((a) => a.slug === slug)).filter(
        (a): a is ArtworkItem => Boolean(a)
      ),
    []
  );

  const findNearestFeaturedIndex = useCallback((track: HTMLDivElement): number => {
    const trackRect = track.getBoundingClientRect();
    const trackCenterX = trackRect.left + trackRect.width / 2;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    featuredCardRefs.current.forEach((card, idx) => {
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const cardCenterX = rect.left + rect.width / 2;
      const dist = Math.abs(cardCenterX - trackCenterX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, []);

  const scrollFeaturedToIndex = useCallback((idx: number) => {
    const track = featuredTrackRef.current;
    const card = featuredCardRefs.current[idx];
    if (!track || !card) return;
    const targetLeft = Math.max(
      0,
      card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2
    );
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({
      left: targetLeft,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
    setActiveFeaturedIndex(idx);
  }, []);

  const scheduleSnapLock = useCallback(() => {
    if (scrollEndTimerRef.current !== null) {
      window.clearTimeout(scrollEndTimerRef.current);
    }
    scrollEndTimerRef.current = window.setTimeout(() => {
      if (pointerDownRef.current) return;
      const track = featuredTrackRef.current;
      if (!track || window.innerWidth >= 640) return;
      const nearestIdx = findNearestFeaturedIndex(track);
      const card = featuredCardRefs.current[nearestIdx];
      setActiveFeaturedIndex(nearestIdx);
      if (card) {
        const targetLeft = Math.max(
          0,
          card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2
        );
        if (Math.abs(track.scrollLeft - targetLeft) > 2) {
          const prefersReduced =
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          track.scrollTo({
            left: targetLeft,
            behavior: prefersReduced ? 'auto' : 'smooth',
          });
        }
      }
    }, 140);
  }, [findNearestFeaturedIndex]);

  const handleFeaturedScroll = useCallback(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 640) return;
    if (rafScrollRef.current !== null) {
      window.cancelAnimationFrame(rafScrollRef.current);
    }
    rafScrollRef.current = window.requestAnimationFrame(() => {
      const track = featuredTrackRef.current;
      if (!track) return;
      setActiveFeaturedIndex(findNearestFeaturedIndex(track));
    });
    if (!pointerDownRef.current) {
      scheduleSnapLock();
    }
  }, [findNearestFeaturedIndex, scheduleSnapLock]);

  useEffect(() => {
    return () => {
      if (scrollEndTimerRef.current !== null) {
        window.clearTimeout(scrollEndTimerRef.current);
      }
      if (rafScrollRef.current !== null) {
        window.cancelAnimationFrame(rafScrollRef.current);
      }
    };
  }, []);

  const handleB2bClick = () => {
    eventBus.track('cta_b2b_consult_click', {
      service_type: 'b2b_bulk',
      properties: {
        source: 'home_b2b_card',
      },
    });
    navigate('/configure?service=b2b_bulk');
  };

  return (
    <div className="bg-rice-surface">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-cloudBorder">
        <div className="mx-auto grid max-w-7xl items-center gap-5 px-4 py-5 sm:gap-8 sm:px-6 sm:py-10 lg:grid-cols-12 lg:gap-12 lg:py-16">
          {/* Left: Story & CTAs */}
          <div className="min-w-0 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-cloudBorder bg-white/85 px-3 py-1 text-[11px] font-medium text-ink/80 shadow-sm">
              <img
                src={BRAND_PUBLIC_CONFIG.assets.sealPrinted}
                alt={`Triện ${BRAND_PUBLIC_CONFIG.sealText}`}
                width={740}
                height={705}
                decoding="async"
                className="h-4 w-4 object-contain"
              />
              <span>
                Phòng tranh số · {manifest.total_artworks} tác phẩm thật · {manifest.total_rooms}{' '}
                bối cảnh căn tỷ lệ
              </span>
            </div>

            <h1 className="mt-3 font-serif text-[30px] font-semibold leading-[1.08] tracking-tight text-ink sm:mt-5 sm:text-5xl lg:text-[54px]">
              Nét mực tĩnh tại,
              <span className="mt-1 block text-crimsonAccent">
                chuẩn tỷ lệ không gian sống.
              </span>
            </h1>

            <p className="mt-2.5 text-[13px] leading-relaxed text-ink/75 sm:mt-4 sm:text-[15px]">
              Chào mừng đến với <strong>{BRAND_PUBLIC_CONFIG.brandName}</strong>. Mỗi tác
              phẩm được số hóa trên nền giấy xuyến chỉ, đo lọt lòng chính xác sau mặt kính
              và chuyển đổi tức thì giữa hai tông trưng bày: Sáng Tối Giản & Phòng Trà Á
              Đông.
            </p>

            {/* Mobile First-Fold CTAs (< md): Primary + Secondary + Small Tertiary Link */}
            <div className="mt-4 flex flex-col gap-2 md:hidden">
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to="/catalog"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-ricePaper shadow-sm transition hover:bg-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
                >
                  Khám phá bộ sưu tập
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
                <Link
                  to="/visualizer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sealVermilion/40 bg-sealVermilion/[0.08] px-4 py-3 text-sm font-semibold text-crimsonAccent transition hover:bg-sealVermilion hover:text-ricePaper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
                >
                  <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Ướm thử 2D
                </Link>
              </div>
              <Link
                to="/configure"
                className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-ink/75 underline decoration-cloudBorder underline-offset-4 transition hover:text-sealVermilion hover:decoration-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
              >
                <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                Đặt chữ
              </Link>
            </div>

            {/* Desktop CTAs (md+): preserved spacious layout without experiment badges */}
            <div className="mt-6 hidden flex-wrap items-center gap-3 md:flex">
              <Link
                to="/catalog"
                className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-ricePaper shadow-sm transition hover:bg-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion focus-visible:ring-offset-2 focus-visible:ring-offset-ricePaper"
              >
                Khám phá bộ sưu tập
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/visualizer"
                className="inline-flex items-center gap-2 rounded-xl bg-sealVermilion px-5 py-3 text-sm font-semibold text-ricePaper shadow-sm transition hover:bg-crimsonAccent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-ricePaper"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                Ướm thử lên tường 2D
              </Link>
              <Link
                to="/configure"
                className="inline-flex items-center gap-2 rounded-xl border border-ink/25 bg-white/85 px-4 py-3 text-sm font-semibold text-ink transition hover:border-sealVermilion hover:text-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
              >
                <PenTool className="h-4 w-4" aria-hidden="true" />
                Đặt chữ &amp; Blind-box
              </Link>
            </div>

            {/* Recruiter Case Study & Public GitHub Links */}
            <div className="mt-3.5 flex flex-col gap-1.5 border-t border-cloudBorder/80 pt-3 text-xs text-ink/75 sm:mt-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2 sm:pt-4">
              <Link
                to="/insights"
                className="inline-flex items-center gap-1.5 rounded-sm font-semibold text-ink transition hover:text-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
              >
                <BarChart3 className="h-3.5 w-3.5 shrink-0 text-sealVermilion" aria-hidden="true" />
                <span>Dành cho nhà tuyển dụng · Xem case study analytics</span>
              </Link>
              <span className="hidden text-ink/40 sm:inline" aria-hidden="true">•</span>
              <a
                href={BRAND_PUBLIC_CONFIG.githubRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-sm font-medium text-ink/80 underline decoration-cloudBorder underline-offset-4 transition hover:text-sealVermilion hover:decoration-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
              >
                <span>Mã nguồn &amp; Phương pháp</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right: Dual-Tone Hero Artwork Showcase */}
          <div className="min-w-0 lg:col-span-7">
            <div className="rounded-3xl border border-cloudBorder bg-white/80 p-3 shadow-xl shadow-ink/5 transition-colors duration-300 sm:p-4">
              {/* Top Bar with Dual-Tone Control (hidden on mobile where Header already provides Sáng | Trà) */}
              <div className="mb-3 hidden flex-wrap items-center justify-between gap-2 md:flex">
                <DualToneToggle variant="prominent" />
                <span className="rounded-full bg-ricePaper px-3 py-1 text-[11px] font-medium text-ink/75">
                  Chạm để xem chi tiết
                </span>
              </div>

              {/* Main Hero Image */}
              <button
                type="button"
                onClick={() => setSelectedArtwork(activeHero)}
                aria-label={`Xem chi tiết tác phẩm ${activeHero.display_title}`}
                className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl border border-cloudBorder bg-parchment/30 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion focus-visible:ring-offset-2 focus-visible:ring-offset-white"
              >
                <CrossfadeImage
                  src={getArtworkWebpForTone(activeHero, tone, manifest.rooms)}
                  alt={activeHero.display_title}
                  width={1600}
                  height={1200}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  durationMs={210}
                  imgClassName="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-28 bg-gradient-to-t from-black/85 via-black/45 to-transparent sm:h-32" />

                {/* Mobile Overlay: strictly 2 crisp lines */}
                <div
                  key={`mobile-caption-${activeHero.slug}`}
                  className="tp-caption-fade absolute bottom-3 left-3.5 right-3.5 z-[3] text-ricePaper md:hidden"
                >
                  <p className="font-serif text-2xl font-semibold leading-tight drop-shadow-sm">
                    {HERO_SHORT_LABELS[activeHero.slug] ?? activeHero.calligraphy_text}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-ricePaper/95 drop-shadow-sm">
                    {activeHero.inner_width_cm} × {activeHero.inner_height_cm} cm ·{' '}
                    {formatVnd(activeHero.selling_price_vnd)}
                  </p>
                </div>

                {/* Desktop Overlay: full title, dimensions & price pill */}
                <div
                  key={`desktop-caption-${activeHero.slug}-${tone}`}
                  className="tp-caption-fade absolute bottom-3.5 left-4 right-4 z-[3] hidden flex-wrap items-end justify-between gap-3 text-ricePaper md:flex"
                >
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-parchment">
                      {tone === 'bright_minimalist'
                        ? 'Tông 1 — Sáng Tối Giản'
                        : 'Tông 2 — Phòng Trà Á Đông'}
                    </p>
                    <h2 className="font-serif text-2xl font-semibold leading-tight sm:text-[28px]">
                      {activeHero.display_title}
                    </h2>
                    <p className="text-xs text-ricePaper/90">
                      Lọt lòng {activeHero.inner_width_cm}×{activeHero.inner_height_cm} cm ·
                      Phủ bì ước tính {activeHero.outer_est_width_cm}×
                      {activeHero.outer_est_height_cm} cm
                    </p>
                  </div>
                  <span className="rounded-full bg-ricePaper/95 px-3 py-1 text-xs font-bold text-ink shadow">
                    {formatVnd(activeHero.selling_price_vnd)}
                  </span>
                </div>
              </button>

              {/* Hero Artwork Switcher Strip: horizontal snap swipe on Mobile, 3-col grid on Desktop */}
              <div className="mt-3 flex w-full max-w-full snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
                {heroArtworks.map((art) => {
                  const isActive = art.slug === activeHero.slug;
                  const shortLabel = HERO_SHORT_LABELS[art.slug] ?? art.calligraphy_text;
                  return (
                    <button
                      key={art.slug}
                      type="button"
                      onClick={() => setHeroSlug(art.slug)}
                      aria-pressed={isActive}
                      aria-label={`Chọn xem ${art.display_title}`}
                      className={`flex shrink-0 snap-start items-center gap-2.5 rounded-xl border p-1.5 pr-3 text-left transition-[border-color,background-color,transform,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion md:w-auto md:pr-2 ${
                        isActive
                          ? 'scale-[1.02] border-sealVermilion bg-sealVermilion/[0.06] shadow-sm'
                          : 'scale-100 border-cloudBorder bg-ricePaper/70 hover:border-ink/30'
                      }`}
                    >
                      <img
                        src={getArtworkWebpForTone(art, tone, manifest.rooms)}
                        alt={art.display_title}
                        width={1600}
                        height={1200}
                        loading="eager"
                        fetchPriority="low"
                        decoding="async"
                        className="h-16 w-[68px] shrink-0 rounded-lg object-cover md:h-11 md:w-14"
                      />
                      <div className="min-w-0">
                        <p className="whitespace-nowrap font-serif text-sm font-semibold text-ink md:truncate">
                          {shortLabel}
                        </p>
                        <p className="hidden truncate text-[10px] text-ink/70 md:block">
                          {art.inner_width_cm}×{art.inner_height_cm} cm
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-center text-[11px] font-medium text-ink/65 md:hidden">
                Chạm để xem chi tiết
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FOUR SERVICE LINES (service_type) */}
      <section className="border-b border-cloudBorder bg-white/55">
        <ScrollReveal className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sealVermilion">
                Mô hình dịch vụ · 4 luồng chuẩn hóa
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                Bốn dòng dịch vụ thư pháp Thiên Phú
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-ink/70">
              Bốn luồng đặt tranh minh bạch giúp theo dõi tiến độ viết tay, thời gian hoàn thiện và
              báo giá rõ ràng cho từng nhu cầu.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {/* 1. Ready-made */}
            <div className="flex h-full flex-col rounded-2xl border border-cloudBorder bg-ricePaper p-5 transition hover:border-ink/35 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-parchment">
                  <Store className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink/75">
                  Có sẵn
                </span>
              </div>
              <h3 className="mt-4 font-serif text-2xl font-semibold text-ink">
                Tranh & vật phẩm có sẵn
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink/75">
                Giao ngay từ <strong>24 tác phẩm thật</strong>. Không mất thời gian chờ viết mới hay
                đóng khung lại.
              </p>
              <div className="mt-auto flex flex-col gap-2 pt-5">
                <Link
                  to="/catalog"
                  className="inline-flex items-center justify-between rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-ricePaper transition hover:bg-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
                >
                  Xem bộ sưu tập
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/configure?service=catalog"
                  className="inline-flex items-center justify-center rounded-xl border border-cloudBorder bg-white px-3 py-1.5 text-[11px] font-medium text-ink/80 transition hover:border-ink/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
                >
                  Cấu hình đặt nhanh
                </Link>
              </div>
            </div>

            {/* 2. Custom calligraphy */}
            <div className="flex h-full flex-col rounded-2xl border border-cloudBorder bg-ricePaper p-5 transition hover:border-ink/35 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-crimsonAccent text-ricePaper">
                  <PenTool className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink/75">
                  Đặt viết
                </span>
              </div>
              <h3 className="mt-4 font-serif text-2xl font-semibold text-ink">
                Đặt chữ theo yêu cầu
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink/75">
                Mặc định đại tự đỏ / tiểu tự đen. Chọn size S/M/L/XL,{' '}
                <strong>Liễn giấy 50k</strong>, <strong>Trục bồi 200k</strong> hoặc tự chọn khổ
                (Cần tư vấn).
              </p>
              <div className="mt-auto pt-5">
                <Link
                  to="/configure?service=custom_text"
                  className="inline-flex w-full items-center justify-between rounded-xl bg-crimsonAccent px-3.5 py-2 text-xs font-semibold text-ricePaper transition hover:bg-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
                >
                  Soạn chữ & chọn khung
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* 3. Blind-box reading */}
            <div className="flex h-full flex-col rounded-2xl border border-cloudBorder bg-ricePaper p-5 transition hover:border-ink/35 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#5A3E2B] text-parchment">
                  <Gift className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-sealVermilion/10 px-2.5 py-0.5 text-[10px] font-semibold text-crimsonAccent">
                  +0đ · Riêng tư
                </span>
              </div>
              <h3 className="mt-4 font-serif text-2xl font-semibold text-ink">
                Nhìn người tặng chữ
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink/75">
                Chọn khung & giấy trước, trả lời 4 câu hỏi ngắn, có sẵn 3 hồ sơ mẫu và yêu cầu xác
                nhận đồng thuận minh bạch trước khi chọn ảnh cục bộ.
              </p>
              <div className="mt-auto pt-5">
                <Link
                  to="/configure?service=blindbox_reading"
                  className="inline-flex w-full items-center justify-between rounded-xl bg-[#5A3E2B] px-3.5 py-2 text-xs font-semibold text-ricePaper transition hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
                >
                  Mở trải nghiệm Blind-box
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* 4. Corporate gifts */}
            <div className="flex h-full flex-col rounded-2xl border border-cloudBorder bg-ink p-5 text-ricePaper transition hover:border-parchment/60 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-parchment text-ink">
                  <Briefcase className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-ricePaper/15 px-2.5 py-0.5 text-[11px] font-medium text-parchment">
                  Quà tặng doanh nghiệp
                </span>
              </div>
              <h3 className="mt-4 font-serif text-2xl font-semibold text-ricePaper">
                Quà tặng doanh nghiệp
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ricePaper/80">
                Đơn sự kiện, hội nghị, tri ân đối tác số lượng lớn (Cần tư vấn báo giá trọn gói theo
                yêu cầu riêng).
              </p>
              <div className="mt-auto pt-5">
                <button
                  type="button"
                  onClick={handleB2bClick}
                  className="inline-flex w-full items-center justify-between rounded-xl bg-parchment px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-ricePaper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ricePaper"
                >
                  Gửi brief tư vấn B2B
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* 3. FEATURED ARTWORKS STRIP */}
      <section className="mx-auto max-w-7xl overflow-x-clip px-4 py-14 sm:px-6 lg:py-16">
        <ScrollReveal>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sealVermilion">
              Tuyển chọn trưng bày · {featuredArtworks.length} / {manifest.total_artworks} tác
              phẩm
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-ink sm:text-4xl">
              Tác phẩm tiêu biểu
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <DualToneToggle variant="compact" />
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 rounded-full border border-ink/25 bg-white px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-sealVermilion hover:text-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
            >
              Xem tất cả 24 tác phẩm
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div
          ref={featuredTrackRef}
          onScroll={handleFeaturedScroll}
          onPointerDown={() => {
            pointerDownRef.current = true;
          }}
          onPointerUp={() => {
            pointerDownRef.current = false;
            scheduleSnapLock();
          }}
          onPointerCancel={() => {
            pointerDownRef.current = false;
            scheduleSnapLock();
          }}
          onTouchStart={() => {
            pointerDownRef.current = true;
          }}
          onTouchEnd={() => {
            pointerDownRef.current = false;
            scheduleSnapLock();
          }}
          className="mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 -mx-4 px-[max(11vw,calc(50%-150px))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4"
        >
          {featuredArtworks.map((artwork, idx) => (
            <div
              key={artwork.slug}
              ref={(el) => {
                featuredCardRefs.current[idx] = el;
              }}
              className={`w-[78vw] max-w-[300px] shrink-0 snap-center snap-always transition-[transform,opacity] duration-200 ease-out sm:w-auto sm:max-w-none sm:shrink sm:scale-100 sm:opacity-100 ${
                idx === activeFeaturedIndex
                  ? 'scale-100 opacity-100'
                  : 'scale-[0.96] opacity-85'
              }`}
            >
              <ArtworkCard
                artwork={artwork}
                rooms={manifest.rooms}
                tone={tone}
                onSelect={setSelectedArtwork}
                compact
              />
            </div>
          ))}
        </div>

        {/* Mobile dot indicators */}
        <div
          role="tablist"
          aria-label="Chọn tác phẩm tiêu biểu"
          className="mt-2 flex items-center justify-center gap-1 sm:hidden"
        >
          {featuredArtworks.map((artwork, idx) => {
            const isActive = idx === activeFeaturedIndex;
            return (
              <button
                key={artwork.slug}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Tác phẩm tiêu biểu ${idx + 1}: ${artwork.display_title}`}
                onClick={() => scrollFeaturedToIndex(idx)}
                className="inline-flex items-center justify-center rounded-full p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-200 ${
                    isActive ? 'w-5 bg-sealVermilion' : 'w-1.5 bg-ink/25 hover:bg-ink/45'
                  }`}
                />
              </button>
            );
          })}
        </div>
        </ScrollReveal>
      </section>

      {/* 4. PRICING, DIMENSION & SHIPPING TRANSPARENCY */}
      <section className="border-t border-cloudBorder bg-white/65">
        <ScrollReveal className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Left: Dimension Rule Visual */}
            <div className="rounded-3xl border border-cloudBorder bg-ricePaper p-6 lg:col-span-5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-sealVermilion/10 px-3 py-1 text-[11px] font-semibold text-crimsonAccent">
                <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                Quy tắc kích thước minh bạch
              </div>
              <h2 className="mt-3 font-serif text-3xl font-semibold text-ink">
                Đo lọt lòng sau mặt kính
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-ink/75">
                {BRAND_PUBLIC_CONFIG.dimensionRuleNote}
              </p>

              {/* Simple diagram illustrating Inner vs Outer */}
              <div className="mt-5 rounded-2xl border border-cloudBorder bg-white/80 p-4">
                <div className="mx-auto flex max-w-[260px] flex-col items-center">
                  <span className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink/70">
                    Phủ bì ước tính (+3–5cm / cạnh)
                  </span>
                  <div className="w-full rounded-xl border-4 border-ink bg-parchment/45 p-3 shadow-inner">
                    <div className="flex aspect-[54/40] flex-col items-center justify-center rounded-lg border border-dashed border-sealVermilion bg-ricePaper px-3 text-center">
                      <span className="font-serif text-2xl font-semibold text-crimsonAccent">
                        An
                      </span>
                      <span className="mt-1 text-[10px] font-semibold text-ink/80">
                        Lọt lòng: 54 × 40 cm
                      </span>
                      <span className="text-[9px] text-ink/70">
                        (Phần tranh sau mặt kính)
                      </span>
                    </div>
                  </div>
                  <span className="mt-2 text-[10px] text-ink/70">
                    Ví dụ Size L khung cổ điển → phủ bì ~60 × 46 cm
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Size Price Matrix + Shipping & SLA */}
            <div className="flex flex-col gap-5 lg:col-span-7">
              <div className="overflow-hidden rounded-3xl border border-cloudBorder bg-white">
                <div className="border-b border-cloudBorder bg-ricePaper/70 px-5 py-3.5">
                  <h3 className="font-serif text-xl font-semibold text-ink">
                    Bảng giá chuẩn theo khổ (Tham chiếu nhanh)
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-cloudBorder text-[10px] uppercase tracking-wider text-ink/70">
                        <th className="px-4 py-2.5">Mã khổ</th>
                        <th className="px-4 py-2.5">Lọt lòng (cm)</th>
                        <th className="px-4 py-2.5">Phủ bì ước tính</th>
                        <th className="px-4 py-2.5">Quy cách</th>
                        <th className="px-4 py-2.5 text-right">Giá cơ bản</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cloudBorder/60">
                      {SIZE_TRANSPARENCY_ORDER.map((code) => {
                        const spec = SIZE_SPECS[code];
                        return (
                          <tr key={code} className="hover:bg-ricePaper/50">
                            <td className="px-4 py-2.5 font-semibold text-ink">
                              {code === 'LIEN_GIAY'
                                ? 'Liễn giấy'
                                : code === 'TRUC_BOI'
                                  ? 'Trục bồi'
                                  : `Size ${code}`}
                            </td>
                            <td className="px-4 py-2.5 text-ink/80">
                              {spec.innerWidthCm} × {spec.innerHeightCm}
                            </td>
                            <td className="px-4 py-2.5 text-ink/70">
                              {spec.outerEstWidthCm} × {spec.outerEstHeightCm}
                            </td>
                            <td className="px-4 py-2.5 text-ink/75">
                              {spec.isFramed ? 'Có khung + kính' : 'Không khung'}
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold text-sealVermilion">
                              {formatVnd(spec.basePriceVnd)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 3 Policy Cards */}
              <div className="grid gap-3.5 sm:grid-cols-3">
                <div className="rounded-2xl border border-cloudBorder bg-ricePaper p-4">
                  <Truck className="h-5 w-5 text-sealVermilion" aria-hidden="true" />
                  <h4 className="mt-2 font-serif text-lg font-semibold text-ink">
                    Nội thành TP.HCM
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-ink/75">
                    Freeship đơn từ{' '}
                    <strong>{formatVnd(HCM_FREESHIP_THRESHOLD_VND)}</strong>. Dưới mức này đồng
                    giá <strong>{formatVnd(HCM_FLAT_SHIPPING_FEE_VND)}</strong>.
                  </p>
                </div>

                <div className="rounded-2xl border border-cloudBorder bg-ricePaper p-4">
                  <ShieldCheck className="h-5 w-5 text-sealVermilion" aria-hidden="true" />
                  <h4 className="mt-2 font-serif text-lg font-semibold text-ink">
                    Giao 3PL ngoại tỉnh
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-ink/75">
                    <strong>Freeship</strong> khi chọn trả trước <strong>100%</strong>. Bảo hành vỡ
                    kính/khung <strong>48h</strong>.
                  </p>
                </div>

                <div className="rounded-2xl border border-cloudBorder bg-ricePaper p-4">
                  <Clock className="h-5 w-5 text-sealVermilion" aria-hidden="true" />
                  <h4 className="mt-2 font-serif text-lg font-semibold text-ink">
                    SLA hoàn thiện
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-ink/75">
                    Tiêu chuẩn <strong>{SLA_STANDARD_LABEL}</strong> cho đơn viết mới &
                    Blind-box. Mẫu sẵn giao ngay.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      <ArtworkDetailModal
        artwork={selectedArtwork}
        rooms={manifest.rooms}
        onClose={() => setSelectedArtwork(null)}
      />
    </div>
  );
}
