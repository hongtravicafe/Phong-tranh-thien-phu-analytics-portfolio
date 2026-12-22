import type {
  MaterialType,
  OrderStatus,
  PricingBreakdown,
  PricingInput,
  SizeCode,
  SizeSpec,
} from '../types';

export const SIZE_SPECS: Record<SizeCode, SizeSpec> = {
  S: {
    code: 'S',
    label: 'Size S (11×15 cm lọt lòng)',
    innerWidthCm: 11,
    innerHeightCm: 15,
    outerEstWidthCm: 14,
    outerEstHeightCm: 18,
    basePriceVnd: 110_000,
    isFramed: true,
    allowExternalShipping: true,
  },
  M: {
    code: 'M',
    label: 'Size M (26×54 cm lọt lòng)',
    innerWidthCm: 26,
    innerHeightCm: 54,
    outerEstWidthCm: 32,
    outerEstHeightCm: 60,
    basePriceVnd: 500_000,
    isFramed: true,
    allowExternalShipping: true,
  },
  L: {
    code: 'L',
    label: 'Size L (40×54 cm lọt lòng)',
    innerWidthCm: 40,
    innerHeightCm: 54,
    outerEstWidthCm: 46,
    outerEstHeightCm: 60,
    basePriceVnd: 750_000,
    isFramed: true,
    allowExternalShipping: true,
  },
  XL: {
    code: 'XL',
    label: 'Size XL (40×72 cm lọt lòng)',
    innerWidthCm: 40,
    innerHeightCm: 72,
    outerEstWidthCm: 46,
    outerEstHeightCm: 78,
    basePriceVnd: 1_000_000,
    isFramed: true,
    allowExternalShipping: true,
  },
  LIEN_GIAY: {
    code: 'LIEN_GIAY',
    label: 'Liễn giấy 20×54 cm (Không khung)',
    innerWidthCm: 20,
    innerHeightCm: 54,
    outerEstWidthCm: 20,
    outerEstHeightCm: 54,
    basePriceVnd: 50_000,
    isFramed: false,
    allowExternalShipping: false,
  },
  TRUC_BOI: {
    code: 'TRUC_BOI',
    label: 'Trục bồi vải 30×80 cm (Không khung)',
    innerWidthCm: 30,
    innerHeightCm: 80,
    outerEstWidthCm: 30,
    outerEstHeightCm: 80,
    basePriceVnd: 200_000,
    isFramed: false,
    allowExternalShipping: true,
  },
  CUSTOM: {
    code: 'CUSTOM',
    label: 'Tự lựa chọn kích thước (Chờ tư vấn)',
    innerWidthCm: 60,
    innerHeightCm: 40,
    outerEstWidthCm: 66,
    outerEstHeightCm: 46,
    basePriceVnd: 0,
    isFramed: true,
    allowExternalShipping: true,
  },
  ITEM: {
    code: 'ITEM',
    label: 'Vật phẩm nhỏ (Gỗ chú tiểu / Đá)',
    innerWidthCm: 11,
    innerHeightCm: 11,
    outerEstWidthCm: 14,
    outerEstHeightCm: 14,
    basePriceVnd: 120_000,
    isFramed: false,
    allowExternalShipping: false,
  },
};

export const SMALL_ITEMS_CATALOG: Record<
  'go_chu_tieu' | 'da',
  { priceVnd: number; label: string; allowExternalShipping: boolean }
> = {
  go_chu_tieu: {
    priceVnd: 120_000,
    label: 'Gỗ & chú tiểu',
    allowExternalShipping: false,
  },
  da: {
    priceVnd: 20_000,
    label: 'Đá viết/vẽ sẵn',
    allowExternalShipping: false,
  },
};

export const DOUBLE_FRAME_SURCHARGE_VND = 200_000;
export const HCM_FREESHIP_THRESHOLD_VND = 200_000;
export const HCM_FLAT_SHIPPING_FEE_VND = 30_000;
export const EXTERNAL_STANDARD_SHIPPING_FEE_VND = 45_000;
export const SLA_STANDARD_HOURS = 96;
export const SLA_STANDARD_LABEL = '2–4 ngày (96h)';
export const DEPOSIT_RATE = 0.3;

const BLOCKED_EXTERNAL_MATERIALS: ReadonlySet<MaterialType> = new Set([
  'lien_giay',
  'go_chu_tieu',
  'da',
]);

const BLOCKED_EXTERNAL_SLUGS: ReadonlySet<string> = new Set([
  'img_2658',
  'img_2665',
]);

export function isExternalShippingAllowed(input: {
  sizeCode: SizeCode;
  material: MaterialType;
  artworkSlug?: string;
}): boolean {
  if (input.sizeCode === 'LIEN_GIAY') return false;
  if (BLOCKED_EXTERNAL_MATERIALS.has(input.material)) return false;
  if (input.artworkSlug && BLOCKED_EXTERNAL_SLUGS.has(input.artworkSlug)) return false;
  return true;
}

export function getExternalShippingBlockReason(input: {
  sizeCode: SizeCode;
  material: MaterialType;
  artworkSlug?: string;
}): string | null {
  if (input.sizeCode === 'LIEN_GIAY' || input.material === 'lien_giay') {
    return 'Liễn giấy không khung dễ nhàu/rách khi vận chuyển 3PL đi tỉnh — chỉ nhận tại tiệm hoặc giao nội thành TP.HCM.';
  }
  if (input.material === 'go_chu_tieu' || input.material === 'da') {
    return 'Vật phẩm nhỏ (Gỗ chú tiểu / Đá) dễ hư hỏng khi gửi đi tỉnh — chỉ hỗ trợ nhận tại tiệm hoặc giao nội thành TP.HCM.';
  }
  if (input.artworkSlug && BLOCKED_EXTERNAL_SLUGS.has(input.artworkSlug)) {
    return 'Mẫu decor dễ vỡ/gắn tiểu cảnh đặc thù — chỉ hỗ trợ giao nội thành TP.HCM hoặc nhận tại tiệm.';
  }
  return null;
}

export function calculatePricing(input: PricingInput): PricingBreakdown {
  const safeQty = Math.max(1, Math.floor(input.quantity || 1));
  const requiresConsultation =
    input.serviceType === 'b2b_bulk' ||
    (input.serviceType === 'custom_text' && input.sizeCode === 'CUSTOM');

  let unitBasePriceVnd = 0;
  if (input.serviceType === 'catalog' && typeof input.catalogUnitPriceVnd === 'number') {
    unitBasePriceVnd = input.catalogUnitPriceVnd;
  } else if (input.sizeCode === 'ITEM' && input.smallItemKey) {
    unitBasePriceVnd = SMALL_ITEMS_CATALOG[input.smallItemKey].priceVnd;
  } else if (requiresConsultation) {
    unitBasePriceVnd = 0;
  } else {
    unitBasePriceVnd = SIZE_SPECS[input.sizeCode]?.basePriceVnd ?? 0;
  }

  const canApplyDoubleFrame =
    input.frameStyle === 'double_frame' &&
    input.sizeCode !== 'LIEN_GIAY' &&
    input.sizeCode !== 'TRUC_BOI' &&
    input.sizeCode !== 'ITEM';

  const doubleFrameSurchargePerUnitVnd =
    input.serviceType === 'catalog' || requiresConsultation
      ? 0
      : canApplyDoubleFrame
        ? DOUBLE_FRAME_SURCHARGE_VND
        : 0;

  const unitPriceVnd = unitBasePriceVnd + doubleFrameSurchargePerUnitVnd;
  const grossAmountVnd = unitPriceVnd * safeQty;
  const discountAmountVnd = Math.min(
    Math.max(0, input.discountAmountVnd ?? 0),
    grossAmountVnd
  );
  const netRevenueVnd = Math.max(0, grossAmountVnd - discountAmountVnd);

  const allowExternal = isExternalShippingAllowed({
    sizeCode: input.sizeCode,
    material: input.material,
    artworkSlug: input.artworkSlug,
  });
  const externalShippingBlocked = input.shippingZone === 'external_3pl' && !allowExternal;
  const externalShippingBlockReason = externalShippingBlocked
    ? getExternalShippingBlockReason({
        sizeCode: input.sizeCode,
        material: input.material,
        artworkSlug: input.artworkSlug,
      })
    : null;

  let shippingFeeChargedVnd = 0;
  let shippingNote = 'Nhận trực tiếp tại tiệm TP.HCM (0đ).';

  if (requiresConsultation) {
    shippingFeeChargedVnd = 0;
    shippingNote = 'Báo giá trọn gói cùng phí vận chuyển sau khi tư vấn.';
  } else if (input.shippingZone === 'store_pickup') {
    shippingFeeChargedVnd = 0;
    shippingNote = 'Nhận trực tiếp tại tiệm TP.HCM (0đ).';
  } else if (input.shippingZone === 'hcm_internal') {
    if (netRevenueVnd >= HCM_FREESHIP_THRESHOLD_VND) {
      shippingFeeChargedVnd = 0;
      shippingNote = 'Freeship nội thành TP.HCM cho đơn từ 200.000đ.';
    } else {
      shippingFeeChargedVnd = HCM_FLAT_SHIPPING_FEE_VND;
      shippingNote = 'Phí giao nội thành TP.HCM 30.000đ (freeship từ 200.000đ).';
    }
  } else if (input.shippingZone === 'external_3pl') {
    if (externalShippingBlocked) {
      shippingFeeChargedVnd = 0;
      shippingNote = 'Sản phẩm này không hỗ trợ gửi 3PL đi tỉnh.';
    } else if (input.paymentMethod === 'prepaid_100') {
      shippingFeeChargedVnd = 0;
      shippingNote = 'Freeship đi tỉnh khi chọn chuyển khoản trước 100%.';
    } else {
      shippingFeeChargedVnd = EXTERNAL_STANDARD_SHIPPING_FEE_VND;
      shippingNote = 'Phí 3PL đi tỉnh 45.000đ (miễn phí khi trả trước 100%).';
    }
  }

  const totalPayableVnd = netRevenueVnd + shippingFeeChargedVnd;

  let depositRequiredVnd = 0;
  const depositPaidVnd = 0;
  let codAmountVnd = totalPayableVnd;

  if (requiresConsultation) {
    depositRequiredVnd = 0;
    codAmountVnd = 0;
  } else if (input.paymentMethod === 'prepaid_100') {
    depositRequiredVnd = totalPayableVnd;
    codAmountVnd = 0;
  } else if (input.paymentMethod === 'deposit_30_cod') {
    depositRequiredVnd = Math.round(netRevenueVnd * DEPOSIT_RATE);
    codAmountVnd = Math.max(0, totalPayableVnd - depositRequiredVnd);
  } else if (input.paymentMethod === 'b2b_invoice_transfer') {
    depositRequiredVnd = Math.round(netRevenueVnd * DEPOSIT_RATE);
    codAmountVnd = Math.max(0, totalPayableVnd - depositRequiredVnd);
  } else {
    depositRequiredVnd = 0;
    codAmountVnd = totalPayableVnd;
  }

  const initialOrderStatus: OrderStatus = requiresConsultation
    ? 'pending_consultation'
    : 'confirmed_awaiting_payment';

  return {
    unitBasePriceVnd,
    doubleFrameSurchargePerUnitVnd,
    unitPriceVnd,
    quantity: safeQty,
    grossAmountVnd,
    discountAmountVnd,
    shippingFeeChargedVnd,
    netRevenueVnd,
    totalPayableVnd,
    depositRequiredVnd,
    depositPaidVnd,
    codAmountVnd,
    externalShippingBlocked,
    externalShippingBlockReason,
    requiresConsultation,
    initialOrderStatus,
    slaHours: SLA_STANDARD_HOURS,
    slaLabel: SLA_STANDARD_LABEL,
    shippingNote,
  };
}

export function formatVnd(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${rounded.toLocaleString('vi-VN')}đ`;
}
