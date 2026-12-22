import type {
  ArtworkItem,
  FrameColor,
  FrameStyle,
  GalleryTone,
  MaterialType,
  OccasionCategory,
  SizeCode,
} from '../../types';

export const HCM_ONLY_SLUGS: ReadonlySet<string> = new Set(['img_2658', 'img_2665']);

export function isHcmOnlyArtwork(slug: string): boolean {
  return HCM_ONLY_SLUGS.has(slug);
}

export const TONE_META: Record<
  GalleryTone,
  {
    id: GalleryTone;
    shortLabel: string;
    label: string;
    description: string;
    swatch: string;
    border: string;
  }
> = {
  bright_minimalist: {
    id: 'bright_minimalist',
    shortLabel: 'Tông 1 · Sáng',
    label: 'Tông 1 — Sáng Tối Giản',
    description: 'Tường kem mịn, ánh sáng tự nhiên hiện đại',
    swatch: '#F3EEE4',
    border: '#CFC4B2',
  },
  warm_east_asian: {
    id: 'warm_east_asian',
    shortLabel: 'Tông 2 · Trà',
    label: 'Tông 2 — Phòng Trà Á Đông',
    description: 'Gỗ óc chó trầm ấm, ánh đèn rọi thiền vị',
    swatch: '#8A674C',
    border: '#634732',
  },
};

export const OCCASION_LABELS: Record<OccasionCategory, string> = {
  tan_gia: 'Tân gia',
  khai_truong: 'Khai trương',
  trang_tri: 'Trang trí',
  su_kien_b2b: 'Sự kiện B2B',
  tri_an: 'Tri ân',
  khac: 'Khác',
};

export const OCCASION_FILTER_OPTIONS: Array<{
  value: 'all' | 'tan_gia' | 'khai_truong' | 'trang_tri' | 'tri_an' | 'khac';
  label: string;
}> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'tan_gia', label: 'Tân gia' },
  { value: 'khai_truong', label: 'Khai trương' },
  { value: 'trang_tri', label: 'Trang trí' },
  { value: 'tri_an', label: 'Tri ân' },
  { value: 'khac', label: 'Khác' },
];

export const SIZE_FILTER_OPTIONS: Array<{ value: 'all' | SizeCode; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'S', label: 'S' },
  { value: 'L', label: 'L' },
  { value: 'XL', label: 'XL' },
  { value: 'TRUC_BOI', label: 'Trục bồi' },
  { value: 'CUSTOM', label: 'Khổ riêng' },
  { value: 'ITEM', label: 'Vật phẩm' },
];

export const SIZE_BADGE_LABELS: Record<SizeCode, string> = {
  S: 'Size S',
  M: 'Size M',
  L: 'Size L',
  XL: 'Size XL',
  LIEN_GIAY: 'Liễn giấy',
  TRUC_BOI: 'Trục bồi',
  CUSTOM: 'Khổ riêng',
  ITEM: 'Vật phẩm',
};

export const ORIENTATION_FILTER_OPTIONS: Array<{
  value: 'all' | 'horizontal' | 'vertical';
  label: string;
}> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'horizontal', label: 'Tranh ngang' },
  { value: 'vertical', label: 'Tranh dọc' },
];

export const MATERIAL_LABELS: Record<MaterialType, string> = {
  giay_bo_thuong: 'Giấy bồi thường',
  giay_bo_nhu: 'Giấy bồi nhũ',
  giay_xuyen_chi: 'Giấy xuyến chỉ',
  lien_giay: 'Liễn giấy không khung',
  truc_boi_vai: 'Trục bồi vải lụa',
  go_chu_tieu: 'Hộp gỗ & chú tiểu',
  da: 'Đá viết/vẽ sẵn',
  custom: 'Chất liệu theo yêu cầu',
};

export const FRAME_STYLE_LABELS: Record<FrameStyle, string> = {
  classic_ornate: 'Khung cổ điển hoa văn',
  modern_wood: 'Khung gỗ hiện đại',
  double_frame: 'Khung kép (+200.000đ)',
  unframed: 'Không khung (Trục/Liễn)',
  custom: 'Khung theo yêu cầu',
};

export const FRAME_COLOR_LABELS: Record<FrameColor, string> = {
  vang: 'Vàng đồng / gỗ sáng',
  den: 'Đen tuyền',
  trang: 'Trắng tinh giản',
  none: 'Không dùng khung',
  custom: 'Phối màu theo mẫu',
};

export function matchesOccasionFilter(
  artwork: ArtworkItem,
  filter: 'all' | 'tan_gia' | 'khai_truong' | 'trang_tri' | 'tri_an' | 'khac'
): boolean {
  if (filter === 'all') return true;
  if (artwork.occasion_category === filter) return true;
  if (Array.isArray(artwork.occasion_tags) && artwork.occasion_tags.includes(filter)) {
    return true;
  }
  return false;
}

export function normalizeVietnameseSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function isBlankTemplateArtwork(artwork: ArtworkItem): boolean {
  return artwork.calligraphy_text.toLowerCase().includes('phôi trống');
}

export const NAV_ITEMS = [
  { to: '/', label: 'Trang chủ' },
  { to: '/catalog', label: 'Bộ sưu tập' },
  { to: '/configure', label: 'Đặt chữ & Blind-box' },
  { to: '/visualizer', label: 'Ướm tường 2D' },
  { to: '/insights', label: 'Portfolio 4 Chương' },
] as const;
