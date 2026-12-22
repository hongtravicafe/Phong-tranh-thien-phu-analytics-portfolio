import type {
  FrameColor,
  FrameStyle,
  InkColor,
  MaterialType,
  OccasionCategory,
  OrientationType,
  ServiceType,
  ShippingZone,
  SizeCode,
} from '../../types';

export const SERVICE_OPTIONS: Array<{
  id: ServiceType;
  label: string;
  badge: string;
  summary: string;
}> = [
  {
    id: 'catalog',
    label: 'Tranh & vật phẩm có sẵn',
    badge: 'Giao ngay',
    summary: '24 tác phẩm thật + vật phẩm gỗ chú tiểu & đá viết sẵn.',
  },
  {
    id: 'custom_text',
    label: 'Đặt chữ theo yêu cầu',
    badge: 'Viết tay 1-1',
    summary: 'Chọn khổ S/M/L/XL, Liễn giấy, Trục bồi hoặc kích thước riêng.',
  },
  {
    id: 'blindbox_reading',
    label: 'Nhìn người cho chữ',
    badge: '+0đ phụ phí',
    summary: 'Nghệ nhân đọc thần thái & brief để chọn chữ phù hợp nhất.',
  },
  {
    id: 'b2b_bulk',
    label: 'Sự kiện / Hợp tác B2B',
    badge: 'Báo giá riêng',
    summary: 'Đặt khung số lượng lớn (10–500 khung) kèm tư vấn mẫu.',
  },
];

export const CUSTOM_SIZE_OPTIONS: Array<{
  code: SizeCode;
  shortLabel: string;
  dimLabel: string;
  priceLabel: string;
  note?: string;
}> = [
  { code: 'S', shortLabel: 'Size S', dimLabel: '11×15 cm lọt lòng', priceLabel: '110.000đ' },
  { code: 'M', shortLabel: 'Size M', dimLabel: '26×54 cm lọt lòng', priceLabel: '500.000đ' },
  { code: 'L', shortLabel: 'Size L', dimLabel: '40×54 cm lọt lòng', priceLabel: '750.000đ' },
  { code: 'XL', shortLabel: 'Size XL', dimLabel: '40×72 cm lọt lòng', priceLabel: '1.000.000đ' },
  {
    code: 'LIEN_GIAY',
    shortLabel: 'Liễn giấy',
    dimLabel: '20×54 cm (không khung)',
    priceLabel: '50.000đ',
    note: 'Chỉ giao TP.HCM / Nhận tại tiệm',
  },
  {
    code: 'TRUC_BOI',
    shortLabel: 'Trục bồi vải',
    dimLabel: '30×80 cm (không khung)',
    priceLabel: '200.000đ',
  },
  {
    code: 'CUSTOM',
    shortLabel: 'Tự chọn cm',
    dimLabel: 'Kích thước theo yêu cầu',
    priceLabel: 'Chờ tư vấn',
    note: 'Trạng thái pending_consultation',
  },
];

export const FRAMED_MATERIAL_OPTIONS: Array<{
  id: MaterialType;
  label: string;
  note: string;
}> = [
  { id: 'giay_bo_thuong', label: 'Giấy bo thường', note: '+0đ • Nền truyền thống dễ phối' },
  { id: 'giay_bo_nhu', label: 'Giấy bo nhũ', note: '+0đ • Ánh nhũ nhẹ sang trọng' },
  { id: 'giay_xuyen_chi', label: 'Giấy xuyến chỉ', note: '+0đ • Thấm mực êm, cổ điển' },
];

export const FRAME_STYLE_OPTIONS: Array<{
  id: FrameStyle;
  label: string;
  surchargeLabel: string;
}> = [
  { id: 'classic_ornate', label: 'Cổ điển / Tân cổ điển', surchargeLabel: '+0đ' },
  { id: 'modern_wood', label: 'Trơn hiện đại / Vân gỗ', surchargeLabel: '+0đ' },
  { id: 'double_frame', label: 'Khung đôi (kép)', surchargeLabel: '+200.000đ' },
];

export const FRAME_COLOR_OPTIONS: Array<{
  id: FrameColor;
  label: string;
  swatchClass: string;
}> = [
  { id: 'vang', label: 'Vàng', swatchClass: 'bg-amber-400 border-amber-600' },
  { id: 'den', label: 'Đen', swatchClass: 'bg-zinc-900 border-zinc-700' },
  { id: 'trang', label: 'Trắng', swatchClass: 'bg-white border-cloudBorder' },
];

export const ORIENTATION_OPTIONS: Array<{ id: OrientationType; label: string }> = [
  { id: 'vertical', label: 'Dọc' },
  { id: 'horizontal', label: 'Ngang' },
  { id: 'artist_choice', label: 'Nghệ nhân tự cân' },
];

export const INK_COLOR_OPTIONS: Array<{
  id: InkColor;
  label: string;
  desc: string;
}> = [
  {
    id: 'default_red_main_black_sub',
    label: 'Mặc định: Đại tự đỏ, tiểu tự đen',
    desc: 'Chuẩn thẩm mỹ truyền thống tại Thiên Phú',
  },
  { id: 'black', label: 'Đen mực tàu', desc: 'Tối giản, trầm tĩnh' },
  { id: 'gold', label: 'Vàng nhũ', desc: 'Nổi bật trên nền giấy đỏ/nâu' },
  { id: 'red', label: 'Đỏ chu sa', desc: 'Trang trọng, hợp khai trương' },
];

export const OCCASION_OPTIONS: Array<{ id: OccasionCategory; label: string }> = [
  { id: 'tan_gia', label: 'Tân gia' },
  { id: 'khai_truong', label: 'Khai trương' },
  { id: 'trang_tri', label: 'Trang trí nhà / phòng trà' },
  { id: 'tri_an', label: 'Tri ân / Quà tặng' },
  { id: 'su_kien_b2b', label: 'Sự kiện / B2B' },
  { id: 'khac', label: 'Khác' },
];

export const SHIPPING_ZONE_OPTIONS: Array<{
  id: ShippingZone;
  label: string;
  sublabel: string;
}> = [
  {
    id: 'hcm_internal',
    label: 'Nội thành TP.HCM',
    sublabel: 'Freeship ≥ 200.000đ • dưới 200k đồng giá 30.000đ',
  },
  {
    id: 'external_3pl',
    label: 'Ngoại tỉnh (3PL)',
    sublabel: 'Freeship khi trả trước 100% • hoặc 45.000đ',
  },
  {
    id: 'store_pickup',
    label: 'Nhận tại tiệm TP.HCM',
    sublabel: 'Miễn phí 0đ • Kiểm tra trực tiếp trước khi nhận',
  },
];

export const SANDBOX_RECIPIENT_ALIASES = [
  { id: 'Guest Sandbox #01', label: 'Guest Sandbox #01 (Khách cá nhân)' },
  { id: 'Guest Sandbox #02', label: 'Guest Sandbox #02 (Quà tặng tân gia)' },
  { id: 'Doanh nghiệp Demo B2B', label: 'Doanh nghiệp Demo B2B (Đơn sự kiện)' },
];

export const SANDBOX_PROVINCES_EXTERNAL = [
  'Hà Nội (3PL đi tỉnh)',
  'Đà Nẵng (3PL đi tỉnh)',
  'Cần Thơ (3PL đi tỉnh)',
  'Hải Phòng (3PL đi tỉnh)',
  'Khánh Hòa (3PL đi tỉnh)',
  'Lâm Đồng (3PL đi tỉnh)',
];

export const SERVICE_LABEL_MAP: Record<ServiceType, string> = {
  catalog: 'Tranh/vật phẩm có sẵn',
  custom_text: 'Đặt chữ theo yêu cầu',
  blindbox_reading: 'Nhìn người cho chữ',
  b2b_bulk: 'Đặt khung B2B',
};

export const MATERIAL_LABEL_MAP: Record<MaterialType, string> = {
  giay_bo_thuong: 'Giấy bo thường',
  giay_bo_nhu: 'Giấy bo nhũ',
  giay_xuyen_chi: 'Giấy xuyến chỉ',
  lien_giay: 'Liễn giấy (không khung)',
  truc_boi_vai: 'Trục bồi vải (không khung)',
  go_chu_tieu: 'Gỗ & chú tiểu',
  da: 'Đá viết/vẽ sẵn',
  custom: 'Theo tư vấn',
};

export const FRAME_STYLE_LABEL_MAP: Record<FrameStyle, string> = {
  classic_ornate: 'Cổ điển / Tân cổ điển',
  modern_wood: 'Trơn hiện đại / Vân gỗ',
  double_frame: 'Khung đôi (+200k)',
  unframed: 'Không khung',
  custom: 'Theo tư vấn',
};

export const FRAME_COLOR_LABEL_MAP: Record<FrameColor, string> = {
  vang: 'Vàng',
  den: 'Đen',
  trang: 'Trắng',
  none: 'Không áp dụng',
  custom: 'Theo mẫu',
};

export const INK_COLOR_LABEL_MAP: Record<InkColor, string> = {
  default_red_main_black_sub: 'Đại tự đỏ, tiểu tự đen',
  black: 'Đen',
  gold: 'Vàng nhũ',
  red: 'Đỏ',
};

export const BLOCKED_EXTERNAL_SLUG_SET = new Set(['img_2658', 'img_2665']);
