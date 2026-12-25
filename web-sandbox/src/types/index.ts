export type GalleryTone = 'bright_minimalist' | 'warm_east_asian';

export type RoomCategory = 'tabletop_small' | 'wall_medium' | 'wall_wide';

export interface HangZone {
  mode: 'wall_center' | 'tabletop_rest';
  x_center_px: number;
  y_center_px: number | null;
  max_w_px: number;
  max_h_px: number;
  desk_surface_y_px: number | null;
}

export interface RoomPreset {
  bg_id: string;
  tone: GalleryTone;
  tone_label: string;
  room_category: RoomCategory;
  name: string;
  webp_file: string;
  width_px: number;
  height_px: number;
  px_per_cm: number;
  reference_width_cm: number;
  hang_zone: HangZone;
  file_size_kb: number;
}

export interface RenderBox {
  px: number;
  py: number;
  w: number;
  h: number;
  px_per_cm: number;
  mode: 'wall_center' | 'tabletop_rest';
  is_closeup_crop: boolean;
  bg_rendered?: string | null;
}

export type ServiceType = 'catalog' | 'custom_text' | 'blindbox_reading' | 'b2b_bulk';

export type OccasionCategory =
  | 'tan_gia'
  | 'khai_truong'
  | 'trang_tri'
  | 'su_kien_b2b'
  | 'tri_an'
  | 'khac';

export type SizeCode =
  | 'S'
  | 'M'
  | 'L'
  | 'XL'
  | 'LIEN_GIAY'
  | 'TRUC_BOI'
  | 'CUSTOM'
  | 'ITEM';

export type MaterialType =
  | 'giay_bo_thuong'
  | 'giay_bo_nhu'
  | 'giay_xuyen_chi'
  | 'lien_giay'
  | 'truc_boi_vai'
  | 'go_chu_tieu'
  | 'da'
  | 'custom';

export type FrameStyle =
  | 'classic_ornate'
  | 'modern_wood'
  | 'double_frame'
  | 'unframed'
  | 'custom';

export type FrameColor = 'vang' | 'den' | 'trang' | 'none' | 'custom';

export type InkColor = 'default_red_main_black_sub' | 'black' | 'gold' | 'red';

export type OrientationType = 'vertical' | 'horizontal' | 'artist_choice';

export type ShippingZone = 'hcm_internal' | 'external_3pl' | 'store_pickup';

export type PaymentMethod =
  | 'prepaid_100'
  | 'deposit_30_cod'
  | 'cod_100'
  | 'b2b_invoice_transfer';

export type OrderStatus =
  | 'pending_consultation'
  | 'confirmed_awaiting_payment'
  | 'deposit_paid'
  | 'writing_started'
  | 'video_uploaded'
  | 'framed'
  | 'ready_to_ship'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'cod_refused'
  | 'returned';

export interface ArtworkItem {
  stt: number;
  slug: string;
  display_title: string;
  calligraphy_text: string;
  sub_text_meaning: string | null;
  has_question_mark: boolean;
  occasion_category: OccasionCategory;
  occasion_tags?: string[];
  orientation: 'vertical' | 'horizontal';
  size_code: SizeCode;
  inner_width_cm: number;
  inner_height_cm: number;
  outer_est_width_cm: number;
  outer_est_height_cm: number;
  material: MaterialType;
  frame_style: FrameStyle;
  frame_color: FrameColor;
  selling_price_vnd: number;
  use_in_visualizer: 'yes' | 'no' | string;
  display_group: string;
  primary_bg: string;
  alt_bg: string;
  primary_webp: string;
  alt_webp: string;
  cutout_webp: string;
  cutout_size_px: [number, number];
  sizes_kb: {
    primary: number;
    alt: number;
    cutout: number;
  };
  render_boxes: {
    primary: RenderBox;
    alt: RenderBox;
  };
}

export interface WebAssetsManifest {
  version: string;
  generated_at: string;
  dimension_rule: string;
  total_artworks: number;
  total_rooms: number;
  total_webp_files: number;
  total_bundle_mb: number;
  rooms: RoomPreset[];
  artworks: ArtworkItem[];
}

export type VisualizerMode = 'user_wall_photo' | 'preset_wall' | 'none';
export type EventVisualizerMode = 'user_wall_photo' | 'preset_wall' | null;

export type ExperimentId = 'exp_visualizer_cta_v1' | 'exp_prepaid_freeship_copy_v1';
export type ExperimentVariant = 'control' | 'treatment';
export type DeviceType = 'mobile' | 'desktop' | 'tablet';

export type WebEventName =
  | 'page_view'
  | 'product_view'
  | 'configurator_step'
  | 'room_visualizer_used'
  | 'add_to_cart'
  | 'begin_checkout'
  | 'cta_b2b_consult_click'
  | 'order_placed';

export interface WebEventRecord {
  event_uuid: string;
  session_id: string;
  anonymous_user_id: string;
  event_ts: string;
  event_name: WebEventName;
  product_id: string | null;
  service_type: ServiceType | null;
  visualizer_mode: EventVisualizerMode;
  experiment_id: ExperimentId | null;
  variant: ExperimentVariant | null;
  device_type: DeviceType;
  referrer_domain: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  properties: Record<string, string | number | boolean | null>;
  zeroPiiVerified?: boolean;
  strippedPiiFields?: string[];
}

export interface BlindboxBrief {
  recipient_Trait: string;
  life_wish: string;
  space_context: string;
  taboo_or_note: string;
  demo_persona_id?: string;
}

export interface DemoPersona {
  id: string;
  label: string;
  summary: string;
  avatarSvgDataUri: string;
  brief: BlindboxBrief;
}

export interface SizeSpec {
  code: SizeCode;
  label: string;
  innerWidthCm: number;
  innerHeightCm: number;
  outerEstWidthCm: number;
  outerEstHeightCm: number;
  basePriceVnd: number;
  isFramed: boolean;
  allowExternalShipping: boolean;
}

export interface PricingInput {
  serviceType: ServiceType;
  sizeCode: SizeCode;
  material: MaterialType;
  frameStyle: FrameStyle;
  shippingZone: ShippingZone;
  paymentMethod: PaymentMethod;
  quantity: number;
  catalogUnitPriceVnd?: number;
  artworkSlug?: string;
  smallItemKey?: 'go_chu_tieu' | 'da';
  discountAmountVnd?: number;
}

export interface PricingBreakdown {
  unitBasePriceVnd: number;
  doubleFrameSurchargePerUnitVnd: number;
  unitPriceVnd: number;
  quantity: number;
  grossAmountVnd: number;
  discountAmountVnd: number;
  shippingFeeChargedVnd: number;
  netRevenueVnd: number;
  totalPayableVnd: number;
  depositRequiredVnd: number;
  depositPaidVnd: number;
  codAmountVnd: number;
  externalShippingBlocked: boolean;
  externalShippingBlockReason: string | null;
  requiresConsultation: boolean;
  initialOrderStatus: OrderStatus;
  slaHours: number;
  slaLabel: string;
  shippingNote: string;
}

export type OpsRoleId = 'owner' | 'staff_1' | 'staff_2';

export interface OpsRoleAccount {
  id: OpsRoleId;
  label: string;
  role: 'owner' | 'staff';
}

export interface SandboxOrderStatusLog {
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  changed_at: string;
  updated_by_label: string;
  note: string;
}

export interface SandboxOrder {
  order_code: string;
  customer_alias: string;
  masked_phone: string;
  shipping_zone: ShippingZone;
  shipping_province_label: string;
  service_type: ServiceType;
  order_status: OrderStatus;
  payment_method: PaymentMethod;
  is_custom_size: boolean;
  gross_amount_vnd: number;
  discount_amount_vnd: number;
  shipping_fee_charged_vnd: number;
  net_revenue_vnd: number;
  deposit_required_vnd: number;
  deposit_paid_vnd: number;
  cod_amount_vnd: number;
  artwork_slug: string | null;
  artwork_title: string;
  calligraphy_text: string;
  sub_text_meaning: string | null;
  size_code: SizeCode;
  custom_width_cm?: number | null;
  custom_height_cm?: number | null;
  material: MaterialType;
  frame_style: FrameStyle;
  frame_color: FrameColor;
  ink_color: InkColor;
  orientation: OrientationType;
  quantity: number;
  occasion_category: OccasionCategory;
  blindbox_brief: BlindboxBrief | null;
  has_ram_portrait: boolean;
  ram_portrait_key: string | null;
  consent_timestamp: string | null;
  blindbox_photo_deleted_at: string | null;
  process_video_mock_name: string | null;
  delivery_proof_mock_name: string | null;
  room_visualizer_used: boolean;
  visualizer_mode: VisualizerMode;
  experiment_id: ExperimentId | null;
  variant: ExperimentVariant | null;
  sla_due_at: string;
  created_at: string;
  updated_at: string;
  status_logs: SandboxOrderStatusLog[];
}

export interface PiiCleanupLogRecord {
  id: string;
  order_code: string;
  cleanup_layer: 'manual_erasure_request' | 'app_cron_15_30d' | 'r2_lifecycle_60d_verified';
  deleted_at: string;
  status: 'deleted' | 'already_missing';
}
