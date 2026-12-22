import type { OrderStatus, PiiCleanupLogRecord, SandboxOrder, ServiceType } from '../../types';

export const OPS_ROLE_STORAGE_KEY = 'tp_sandbox_ops_role_v1';
export const MONTHLY_WORKSHOP_CAPACITY_CAP = 25;

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  catalog: 'Tranh sẵn (Catalog)',
  custom_text: 'Đặt viết riêng',
  blindbox_reading: 'Blind-box đọc thần thái',
  b2b_bulk: 'Đơn sự kiện B2B',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_consultation: 'Chờ tư vấn / Báo giá',
  confirmed_awaiting_payment: 'Chờ thanh toán / Xác nhận',
  deposit_paid: 'Đã cọc 30% (mô phỏng)',
  writing_started: 'Đang viết thư pháp',
  video_uploaded: 'Đã quay video nét bút',
  framed: 'Đã bồi biểu & đóng khung',
  ready_to_ship: 'Sẵn sàng giao',
  shipped: 'Đã bàn giao vận chuyển',
  delivered: 'Giao thành công',
  cancelled: 'Đã hủy',
  cod_refused: 'Từ chối nhận COD',
  returned: 'Hoàn hàng',
};

export const ORDER_STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  pending_consultation: 'border-amber-300 bg-amber-50 text-amber-900',
  confirmed_awaiting_payment: 'border-sky-300 bg-sky-50 text-sky-900',
  deposit_paid: 'border-indigo-300 bg-indigo-50 text-indigo-900',
  writing_started: 'border-purple-300 bg-purple-50 text-purple-900',
  video_uploaded: 'border-fuchsia-300 bg-fuchsia-50 text-fuchsia-900',
  framed: 'border-teal-300 bg-teal-50 text-teal-900',
  ready_to_ship: 'border-cyan-300 bg-cyan-50 text-cyan-900',
  shipped: 'border-blue-300 bg-blue-50 text-blue-900',
  delivered: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  cancelled: 'border-red-300 bg-red-50 text-red-900',
  cod_refused: 'border-red-300 bg-red-50 text-red-900',
  returned: 'border-orange-300 bg-orange-50 text-orange-900',
};

export interface WorkflowStepDef {
  from: OrderStatus;
  to: OrderStatus;
  buttonLabel: string;
  defaultNote: string;
  requiresVideoMock?: boolean;
  requiresDeliveryProofMock?: boolean;
}

/**
 * Luồng Hàng Sẵn (catalog):
 * TUYỆT ĐỐI KHÔNG chứa writing_started, video_uploaded hay framed.
 */
export const CATALOG_WORKFLOW_STEPS: WorkflowStepDef[] = [
  {
    from: 'confirmed_awaiting_payment',
    to: 'ready_to_ship',
    buttonLabel: 'Xác nhận đơn & Đóng gói sẵn sàng giao',
    defaultNote: 'Đơn Catalog hàng sẵn — bỏ qua khâu viết/quay video/đóng khung, chuyển thẳng chờ giao.',
  },
  {
    from: 'ready_to_ship',
    to: 'shipped',
    buttonLabel: 'Đã bàn giao vận chuyển',
    defaultNote: 'Bàn giao kiện hàng tranh sẵn cho đơn vị vận chuyển.',
  },
  {
    from: 'shipped',
    to: 'delivered',
    buttonLabel: 'Giao thành công & Đính kèm ảnh bàn giao giả lập',
    defaultNote: 'Hoàn tất giao đơn hàng sẵn kèm ảnh biên nhận bàn giao giả lập.',
    requiresDeliveryProofMock: true,
  },
];

/**
 * Luồng Chế Tác (custom_text, blindbox_reading, b2b_bulk):
 * Đầy đủ 7 bước từ xác nhận cọc đến giao thành công.
 */
export const PRODUCTION_WORKFLOW_STEPS: WorkflowStepDef[] = [
  {
    from: 'confirmed_awaiting_payment',
    to: 'deposit_paid',
    buttonLabel: 'Xác nhận cọc mô phỏng',
    defaultNote: 'Đã xác nhận tiền cọc mô phỏng 30%.',
  },
  {
    from: 'deposit_paid',
    to: 'writing_started',
    buttonLabel: 'Bắt đầu viết thư pháp',
    defaultNote: 'Nghệ nhân bắt đầu phác thảo bố cục và thể hiện nét bút.',
  },
  {
    from: 'writing_started',
    to: 'video_uploaded',
    buttonLabel: 'Đính kèm video quay nét bút mẫu',
    defaultNote: 'Đã hoàn tất nét bút và đính kèm tệp video quay quá trình mẫu.',
    requiresVideoMock: true,
  },
  {
    from: 'video_uploaded',
    to: 'framed',
    buttonLabel: 'Hoàn tất bồi biểu & đóng khung',
    defaultNote: 'Đã bồi biểu, lắp mặt kính và hoàn thiện khung tranh.',
  },
  {
    from: 'framed',
    to: 'ready_to_ship',
    buttonLabel: 'Sẵn sàng giao',
    defaultNote: 'Đã kiểm tra chống sốc và niêm phong tem QR, sẵn sàng giao hàng.',
  },
  {
    from: 'ready_to_ship',
    to: 'shipped',
    buttonLabel: 'Đã bàn giao vận chuyển',
    defaultNote: 'Đã bàn giao tác phẩm cho đơn vị vận chuyển.',
  },
  {
    from: 'shipped',
    to: 'delivered',
    buttonLabel: 'Giao thành công & Đính kèm ảnh bàn giao giả lập',
    defaultNote: 'Giao hàng thành công kèm tệp ảnh bàn giao giả lập.',
    requiresDeliveryProofMock: true,
  },
];

export const CLEANUP_LAYER_LABELS: Record<PiiCleanupLogRecord['cleanup_layer'], string> = {
  manual_erasure_request: 'Manual Erasure (Chủ động xóa ngay)',
  app_cron_15_30d: 'Layer 1 — App Cron (15–30 ngày)',
  r2_lifecycle_60d_verified: 'Layer 2 — R2 Lifecycle (60 ngày)',
};

const INACTIVE_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'delivered',
  'cancelled',
  'cod_refused',
  'returned',
]);

export function isActiveProductionOrder(order: SandboxOrder): boolean {
  if (order.service_type === 'catalog') return false;
  return !INACTIVE_STATUSES.has(order.order_status);
}

export function getNextStepForOrder(order: SandboxOrder): WorkflowStepDef | null {
  const steps = order.service_type === 'catalog' ? CATALOG_WORKFLOW_STEPS : PRODUCTION_WORKFLOW_STEPS;
  return steps.find((step) => step.from === order.order_status) ?? null;
}

export function formatShortDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export const SHIPPING_ZONE_LABELS: Record<SandboxOrder['shipping_zone'], string> = {
  hcm_internal: 'Nội thành TP.HCM',
  external_3pl: '3PL Đi tỉnh',
  store_pickup: 'Nhận tại tiệm',
};
