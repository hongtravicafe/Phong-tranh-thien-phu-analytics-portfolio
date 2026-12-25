import { useEffect, useState } from 'react';
import type {
  DemoPersona,
  GalleryTone,
  OpsRoleAccount,
  OrderStatus,
  PiiCleanupLogRecord,
  SandboxOrder,
} from '../types';
import { SLA_STANDARD_HOURS } from './pricing';

const ORDERS_STORAGE_KEY = 'tp_sandbox_orders_v1';
const CLEANUP_LOGS_STORAGE_KEY = 'tp_sandbox_cleanup_logs_v1';
const TONE_STORAGE_KEY = 'tp_sandbox_gallery_tone_v1';

const TONE_EVENT_NAME = 'tp:gallery-tone-change';
const ORDERS_EVENT_NAME = 'tp:sandbox-orders-change';
const CLEANUP_EVENT_NAME = 'tp:sandbox-cleanup-change';

export const OPS_ACCOUNTS: OpsRoleAccount[] = [
  { id: 'owner', label: 'Admin / Chủ xưởng', role: 'owner' },
  { id: 'staff_1', label: 'Thành viên 1', role: 'staff' },
  { id: 'staff_2', label: 'Thành viên 2', role: 'staff' },
];

function makeAvatarSvg(bg: string, accent: string, monogram: string, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="18" fill="${bg}"/><circle cx="80" cy="60" r="28" fill="${accent}" fill-opacity="0.22"/><circle cx="80" cy="56" r="18" fill="${accent}" fill-opacity="0.85"/><path d="M40 128c4-26 22-40 40-40s36 14 40 40" fill="${accent}" fill-opacity="0.72"/><rect x="12" y="128" width="136" height="22" rx="8" fill="#181A1F" fill-opacity="0.8"/><text x="80" y="143" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#F6F2EA">${monogram} · ${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    id: 'persona_founder',
    label: 'Persona #1 — Nhà sáng lập trầm tĩnh',
    summary: 'Ưu tiên nội lực bền vững, treo sau bàn làm việc sáng tối giản.',
    avatarSvgDataUri: makeAvatarSvg('#F2E9DB', '#C8282B', 'P1', 'Sáng lập'),
    brief: {
      recipient_Trait: 'Bình tĩnh, suy nghĩ sâu, gánh nhiều trách nhiệm và ít chia sẻ áp lực.',
      life_wish: 'Giữ tâm sáng, quyết đoán đúng thời điểm và đi đường dài bền bỉ.',
      space_context: 'Tường kem mịn phía sau bàn làm việc gỗ sồi sáng, ánh sáng tự nhiên.',
      taboo_or_note: 'Tránh chữ quá khoa trương; thích nhịp bút khoan thai và lạc khoản gọn.',
      demo_persona_id: 'persona_founder',
    },
  },
  {
    id: 'persona_tea_lover',
    label: 'Persona #2 — Gia chủ yêu trà & tĩnh tại',
    summary: 'Tân gia phòng trà gỗ ấm, tìm một chữ mang năng lượng an nhiên.',
    avatarSvgDataUri: makeAvatarSvg('#E8D7C2', '#8B4513', 'P2', 'Phòng trà'),
    brief: {
      recipient_Trait: 'Trân trọng nếp nhà, thích đón bạn bè uống trà cuối tuần.',
      life_wish: 'Gia đình sum vầy êm ấm, bớt vội vã và giữ được khoảng lặng riêng.',
      space_context: 'Góc phòng trà Á Đông gỗ óc chó trầm ấm, tường vữa ấm có đèn rọi.',
      taboo_or_note: 'Ưa giấy bồi sắc ấm hoặc trục bồi vải; không thích màu khung quá chói.',
      demo_persona_id: 'persona_tea_lover',
    },
  },
  {
    id: 'persona_mentor',
    label: 'Persona #3 — Người thầy / Mentor tận tâm',
    summary: 'Quà tri ân dịp 20/11 hoặc kỷ niệm 10 năm đồng hành.',
    avatarSvgDataUri: makeAvatarSvg('#E6EAE6', '#2D5A4C', 'P3', 'Tri ân'),
    brief: {
      recipient_Trait: 'Kiên nhẫn nâng đỡ thế hệ trẻ, sống giản dị và trọng chữ tín.',
      life_wish: 'Sức khỏe dẻo dai và luôn giữ niềm vui khi gieo mầm tri thức.',
      space_context: 'Phòng đọc sách tại gia cạnh kệ gỗ và ánh đèn vàng nhẹ.',
      taboo_or_note: 'Mong muốn có dòng lạc khoản nhỏ tri ân, không cần quá phô trương.',
      demo_persona_id: 'persona_mentor',
    },
  },
];

// RAM-only portrait storage (never serialized to localStorage or network)
const ramPortraitStore = new Map<string, string>();

export function setRamPortrait(key: string, url: string): void {
  const existing = ramPortraitStore.get(key);
  if (existing && existing !== url && existing.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(existing);
    } catch {
      // Ignore revoke failures
    }
  }
  ramPortraitStore.set(key, url);
}

export function getRamPortrait(key: string): string | null {
  return ramPortraitStore.get(key) ?? null;
}

export function hasRamPortrait(key: string): boolean {
  return ramPortraitStore.has(key);
}

export function clearRamPortraitKeys(): string[] {
  return Array.from(ramPortraitStore.keys());
}

function loadCleanupLogs(): PiiCleanupLogRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CLEANUP_LOGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PiiCleanupLogRecord[]) : [];
  } catch {
    return [];
  }
}

function saveCleanupLogs(logs: PiiCleanupLogRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLEANUP_LOGS_STORAGE_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(CLEANUP_EVENT_NAME));
}

export function getCleanupLogs(): PiiCleanupLogRecord[] {
  return loadCleanupLogs();
}

export function appendCleanupLog(
  entry: Omit<PiiCleanupLogRecord, 'id' | 'deleted_at'> & { deleted_at?: string }
): PiiCleanupLogRecord {
  const record: PiiCleanupLogRecord = {
    id: `cln_${Math.random().toString(36).slice(2, 9)}`,
    order_code: entry.order_code,
    cleanup_layer: entry.cleanup_layer,
    deleted_at: entry.deleted_at ?? new Date().toISOString(),
    status: entry.status,
  };
  saveCleanupLogs([record, ...loadCleanupLogs()]);
  return record;
}

export function deleteRamPortrait(
  key: string,
  options?: {
    orderCode?: string;
    cleanupLayer?: PiiCleanupLogRecord['cleanup_layer'];
  }
): boolean {
  const existing = ramPortraitStore.get(key);
  let deleted = false;
  if (existing) {
    if (existing.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(existing);
      } catch {
        // Ignore revoke errors
      }
    }
    ramPortraitStore.delete(key);
    deleted = true;
  }

  const nowIso = new Date().toISOString();
  if (options?.orderCode) {
    appendCleanupLog({
      order_code: options.orderCode,
      cleanup_layer: options.cleanupLayer ?? 'manual_erasure_request',
      deleted_at: nowIso,
      status: deleted ? 'deleted' : 'already_missing',
    });

    const orders = loadOrders();
    const target = orders.find((o) => o.order_code === options.orderCode);
    if (target) {
      updateOrder(target.order_code, {
        has_ram_portrait: false,
        blindbox_photo_deleted_at: nowIso,
      });
    }
  }
  return deleted;
}

function buildSeedOrders(): SandboxOrder[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
  const hoursAhead = (h: number) => new Date(now + h * 3600_000).toISOString();

  return [
    {
      order_code: 'TP-DEMO-01',
      customer_alias: 'Guest Sandbox #01',
      masked_phone: 'Demo phi thương mại · Không nhận đơn thật',
      shipping_zone: 'hcm_internal',
      shipping_province_label: 'TP. Hồ Chí Minh (Nội thành)',
      service_type: 'catalog',
      order_status: 'ready_to_ship',
      payment_method: 'prepaid_100',
      is_custom_size: false,
      gross_amount_vnd: 700_000,
      discount_amount_vnd: 0,
      shipping_fee_charged_vnd: 0,
      net_revenue_vnd: 700_000,
      deposit_required_vnd: 700_000,
      deposit_paid_vnd: 700_000,
      cod_amount_vnd: 0,
      artwork_slug: 'img_2651',
      artwork_title: 'Mẫu tranh thư pháp có sẵn — Size L',
      calligraphy_text: 'An Nhiên',
      sub_text_meaning: 'Tâm bình thế giới bình',
      size_code: 'L',
      material: 'giay_bo_thuong',
      frame_style: 'classic_ornate',
      frame_color: 'vang',
      ink_color: 'default_red_main_black_sub',
      orientation: 'vertical',
      quantity: 1,
      occasion_category: 'tan_gia',
      blindbox_brief: null,
      has_ram_portrait: false,
      ram_portrait_key: null,
      consent_timestamp: null,
      blindbox_photo_deleted_at: null,
      process_video_mock_name: null,
      delivery_proof_mock_name: null,
      room_visualizer_used: true,
      visualizer_mode: 'preset_wall',
      experiment_id: 'exp_visualizer_cta_v1',
      variant: 'treatment',
      sla_due_at: hoursAhead(72),
      created_at: hoursAgo(20),
      updated_at: hoursAgo(2),
      status_logs: [
        {
          from_status: null,
          to_status: 'confirmed_awaiting_payment',
          changed_at: hoursAgo(20),
          updated_by_label: 'Hệ thống Sandbox',
          note: 'Tạo đơn Catalog có sẵn.',
        },
        {
          from_status: 'confirmed_awaiting_payment',
          to_status: 'ready_to_ship',
          changed_at: hoursAgo(2),
          updated_by_label: 'Thành viên 1',
          note: 'Hàng sẵn đã kiểm khung, chờ giao nội thành.',
        },
      ],
    },
    {
      order_code: 'TP-DEMO-02',
      customer_alias: 'Guest Sandbox #02',
      masked_phone: 'Demo phi thương mại · Không nhận đơn thật',
      shipping_zone: 'external_3pl',
      shipping_province_label: 'Hà Nội (3PL đi tỉnh)',
      service_type: 'custom_text',
      order_status: 'writing_started',
      payment_method: 'deposit_30_cod',
      is_custom_size: false,
      gross_amount_vnd: 950_000,
      discount_amount_vnd: 0,
      shipping_fee_charged_vnd: 45_000,
      net_revenue_vnd: 950_000,
      deposit_required_vnd: 285_000,
      deposit_paid_vnd: 285_000,
      cod_amount_vnd: 710_000,
      artwork_slug: null,
      artwork_title: 'Đặt viết riêng — Khung kép',
      calligraphy_text: 'Tri Ân',
      sub_text_meaning: 'Uống nước nhớ nguồn — 2026',
      size_code: 'L',
      material: 'giay_bo_nhu',
      frame_style: 'double_frame',
      frame_color: 'den',
      ink_color: 'default_red_main_black_sub',
      orientation: 'vertical',
      quantity: 1,
      occasion_category: 'tri_an',
      blindbox_brief: null,
      has_ram_portrait: false,
      ram_portrait_key: null,
      consent_timestamp: null,
      blindbox_photo_deleted_at: null,
      process_video_mock_name: null,
      delivery_proof_mock_name: null,
      room_visualizer_used: false,
      visualizer_mode: 'none',
      experiment_id: 'exp_prepaid_freeship_copy_v1',
      variant: 'control',
      sla_due_at: hoursAhead(56),
      created_at: hoursAgo(38),
      updated_at: hoursAgo(4),
      status_logs: [
        {
          from_status: null,
          to_status: 'confirmed_awaiting_payment',
          changed_at: hoursAgo(38),
          updated_by_label: 'Hệ thống Sandbox',
          note: 'Đơn đặt viết riêng kèm khung kép (+200k).',
        },
        {
          from_status: 'confirmed_awaiting_payment',
          to_status: 'deposit_paid',
          changed_at: hoursAgo(30),
          updated_by_label: 'Admin / Chủ xưởng',
          note: 'Xác nhận cọc mô phỏng 30%.',
        },
        {
          from_status: 'deposit_paid',
          to_status: 'writing_started',
          changed_at: hoursAgo(4),
          updated_by_label: 'Admin / Chủ xưởng',
          note: 'Bắt đầu phác thảo bố cục và nét chữ.',
        },
      ],
    },
    {
      order_code: 'TP-DEMO-03',
      customer_alias: 'Persona Demo #1',
      masked_phone: 'Demo phi thương mại · Không nhận đơn thật',
      shipping_zone: 'hcm_internal',
      shipping_province_label: 'TP. Hồ Chí Minh (Nội thành)',
      service_type: 'blindbox_reading',
      order_status: 'deposit_paid',
      payment_method: 'deposit_30_cod',
      is_custom_size: false,
      gross_amount_vnd: 1_000_000,
      discount_amount_vnd: 0,
      shipping_fee_charged_vnd: 0,
      net_revenue_vnd: 1_000_000,
      deposit_required_vnd: 300_000,
      deposit_paid_vnd: 300_000,
      cod_amount_vnd: 700_000,
      artwork_slug: null,
      artwork_title: 'Blind-box đọc thần thái — Size XL',
      calligraphy_text: 'Chờ nghệ nhân chọn chữ sau khi đọc Brief',
      sub_text_meaning: 'Giữ bí mật đến khi bàn giao video',
      size_code: 'XL',
      material: 'giay_xuyen_chi',
      frame_style: 'modern_wood',
      frame_color: 'den',
      ink_color: 'default_red_main_black_sub',
      orientation: 'artist_choice',
      quantity: 1,
      occasion_category: 'tan_gia',
      blindbox_brief: DEMO_PERSONAS[0].brief,
      has_ram_portrait: false,
      ram_portrait_key: 'ram_demo_tp03',
      consent_timestamp: hoursAgo(12),
      blindbox_photo_deleted_at: null,
      process_video_mock_name: null,
      delivery_proof_mock_name: null,
      room_visualizer_used: true,
      visualizer_mode: 'user_wall_photo',
      experiment_id: 'exp_visualizer_cta_v1',
      variant: 'treatment',
      sla_due_at: hoursAhead(84),
      created_at: hoursAgo(12),
      updated_at: hoursAgo(6),
      status_logs: [
        {
          from_status: null,
          to_status: 'confirmed_awaiting_payment',
          changed_at: hoursAgo(12),
          updated_by_label: 'Hệ thống Sandbox',
          note: 'Đơn Blind-box dùng Persona Demo #1 (0 byte PII lưu trữ).',
        },
        {
          from_status: 'confirmed_awaiting_payment',
          to_status: 'deposit_paid',
          changed_at: hoursAgo(6),
          updated_by_label: 'Thành viên 2',
          note: 'Đã nhận cọc mô phỏng 30%, chờ nghệ nhân chọn chữ.',
        },
      ],
    },
    {
      order_code: 'TP-DEMO-04',
      customer_alias: 'Doanh nghiệp Demo B2B',
      masked_phone: 'Demo phi thương mại · Không nhận đơn thật',
      shipping_zone: 'hcm_internal',
      shipping_province_label: 'TP. Hồ Chí Minh (Nội thành)',
      service_type: 'b2b_bulk',
      order_status: 'pending_consultation',
      payment_method: 'b2b_invoice_transfer',
      is_custom_size: true,
      gross_amount_vnd: 0,
      discount_amount_vnd: 0,
      shipping_fee_charged_vnd: 0,
      net_revenue_vnd: 0,
      deposit_required_vnd: 0,
      deposit_paid_vnd: 0,
      cod_amount_vnd: 0,
      artwork_slug: null,
      artwork_title: 'Đơn sự kiện B2B (25 khung quà tặng)',
      calligraphy_text: 'Đắc Lộc / Tâm An (theo danh sách)',
      sub_text_meaning: 'Kèm khắc logo sự kiện',
      size_code: 'M',
      material: 'giay_bo_thuong',
      frame_style: 'modern_wood',
      frame_color: 'vang',
      ink_color: 'default_red_main_black_sub',
      orientation: 'vertical',
      quantity: 25,
      occasion_category: 'su_kien_b2b',
      blindbox_brief: null,
      has_ram_portrait: false,
      ram_portrait_key: null,
      consent_timestamp: null,
      blindbox_photo_deleted_at: null,
      process_video_mock_name: null,
      delivery_proof_mock_name: null,
      room_visualizer_used: false,
      visualizer_mode: 'none',
      experiment_id: null,
      variant: null,
      sla_due_at: hoursAhead(SLA_STANDARD_HOURS),
      created_at: hoursAgo(5),
      updated_at: hoursAgo(5),
      status_logs: [
        {
          from_status: null,
          to_status: 'pending_consultation',
          changed_at: hoursAgo(5),
          updated_by_label: 'Hệ thống Sandbox',
          note: 'Yêu cầu báo giá B2B — chờ chủ xưởng tư vấn.',
        },
      ],
    },
  ];
}

function loadOrders(): SandboxOrder[] {
  if (typeof window === 'undefined') return buildSeedOrders();
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) {
      const seeded = buildSeedOrders();
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return buildSeedOrders();
    return (parsed as SandboxOrder[]).map((o) => ({
      ...o,
      masked_phone:
        typeof o.masked_phone === 'string' && o.masked_phone.toLowerCase().includes('demo phi')
          ? o.masked_phone
          : 'Demo phi thương mại · Không nhận đơn thật',
    }));
  } catch {
    return buildSeedOrders();
  }
}

function saveOrders(orders: SandboxOrder[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(ORDERS_EVENT_NAME));
}

export function getOrders(): SandboxOrder[] {
  return loadOrders();
}

export function createOrder(
  input: Omit<
    SandboxOrder,
    'order_code' | 'created_at' | 'updated_at' | 'sla_due_at' | 'status_logs'
  > & {
    order_code?: string;
    initial_note?: string;
    updated_by_label?: string;
  }
): SandboxOrder {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const code =
    input.order_code ??
    `TP-SB-${Math.floor(1000 + Math.random() * 9000)}`;

  const order: SandboxOrder = {
    ...input,
    order_code: code,
    masked_phone: 'Demo phi thương mại · Không nhận đơn thật',
    sla_due_at: new Date(now + SLA_STANDARD_HOURS * 3600_000).toISOString(),
    created_at: nowIso,
    updated_at: nowIso,
    status_logs: [
      {
        from_status: null,
        to_status: input.order_status,
        changed_at: nowIso,
        updated_by_label: input.updated_by_label ?? 'Khách hàng Sandbox',
        note: input.initial_note ?? 'Tạo đơn mô phỏng thành công (0 byte PII).',
      },
    ],
  };

  const next = [order, ...loadOrders()];
  saveOrders(next);
  return order;
}

export function updateOrder(
  orderCode: string,
  patch: Partial<SandboxOrder>
): SandboxOrder | null {
  const orders = loadOrders();
  const idx = orders.findIndex((o) => o.order_code === orderCode);
  if (idx === -1) return null;

  const updated: SandboxOrder = {
    ...orders[idx],
    ...patch,
    updated_at: new Date().toISOString(),
  };
  const next = [...orders];
  next[idx] = updated;
  saveOrders(next);
  return updated;
}

export function advanceOrderStatus(
  orderCode: string,
  toStatus: OrderStatus,
  updatedByLabel: string,
  note: string
): SandboxOrder | null {
  const orders = loadOrders();
  const idx = orders.findIndex((o) => o.order_code === orderCode);
  if (idx === -1) return null;

  const current = orders[idx];
  const nowIso = new Date().toISOString();
  const updated: SandboxOrder = {
    ...current,
    order_status: toStatus,
    updated_at: nowIso,
    status_logs: [
      ...current.status_logs,
      {
        from_status: current.order_status,
        to_status: toStatus,
        changed_at: nowIso,
        updated_by_label: updatedByLabel,
        note,
      },
    ],
  };
  const next = [...orders];
  next[idx] = updated;
  saveOrders(next);
  return updated;
}

export function resetDemoOrders(): SandboxOrder[] {
  const seeded = buildSeedOrders();
  saveOrders(seeded);
  saveCleanupLogs([]);
  return seeded;
}

export function useSandboxOrders() {
  const [orders, setOrders] = useState<SandboxOrder[]>(() => loadOrders());

  useEffect(() => {
    const sync = () => setOrders(loadOrders());
    window.addEventListener(ORDERS_EVENT_NAME, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ORDERS_EVENT_NAME, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return orders;
}

export function useCleanupLogs() {
  const [logs, setLogs] = useState<PiiCleanupLogRecord[]>(() => loadCleanupLogs());

  useEffect(() => {
    const sync = () => setLogs(loadCleanupLogs());
    window.addEventListener(CLEANUP_EVENT_NAME, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CLEANUP_EVENT_NAME, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return logs;
}

export function getGalleryTone(): GalleryTone {
  if (typeof window === 'undefined') return 'bright_minimalist';
  try {
    const saved = window.localStorage.getItem(TONE_STORAGE_KEY);
    return saved === 'warm_east_asian' ? 'warm_east_asian' : 'bright_minimalist';
  } catch {
    return 'bright_minimalist';
  }
}

export function setGalleryTone(tone: GalleryTone): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TONE_STORAGE_KEY, tone);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent<GalleryTone>(TONE_EVENT_NAME, { detail: tone }));
}

export function useGalleryTone(): [GalleryTone, (tone: GalleryTone) => void] {
  const [tone, setToneState] = useState<GalleryTone>(() => getGalleryTone());

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<GalleryTone>;
      setToneState(custom.detail ?? getGalleryTone());
    };
    const storageHandler = () => setToneState(getGalleryTone());
    window.addEventListener(TONE_EVENT_NAME, handler);
    window.addEventListener('storage', storageHandler);
    return () => {
      window.removeEventListener(TONE_EVENT_NAME, handler);
      window.removeEventListener('storage', storageHandler);
    };
  }, []);

  return [tone, setGalleryTone];
}
