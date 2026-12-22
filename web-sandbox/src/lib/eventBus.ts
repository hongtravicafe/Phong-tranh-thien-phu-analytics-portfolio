import { useSyncExternalStore } from 'react';
import type {
  DeviceType,
  EventVisualizerMode,
  ExperimentId,
  ExperimentVariant,
  ServiceType,
  VisualizerMode,
  WebEventName,
  WebEventRecord,
} from '../types';

const ANON_KEY = 'tp_sandbox_anon_user_v1';
const SESSION_KEY = 'tp_sandbox_session_id_v1';
const VARIANTS_KEY = 'tp_sandbox_ab_variants_v1';
const EVENTS_KEY = 'tp_sandbox_events_v1';

const PII_KEY_REGEX =
  /phone|sdt|tel|email|address|dia_chi|full_name|ho_ten|portrait|photo_blob|data_url/i;

export const ALL_WEB_EVENT_NAMES: readonly WebEventName[] = [
  'page_view',
  'product_view',
  'configurator_step',
  'room_visualizer_used',
  'add_to_cart',
  'begin_checkout',
  'cta_b2b_consult_click',
  'order_placed',
] as const;

export type ExperimentVariantsMap = Record<ExperimentId, ExperimentVariant>;

const DEFAULT_VARIANTS: ExperimentVariantsMap = {
  exp_visualizer_cta_v1: 'treatment',
  exp_prepaid_freeship_copy_v1: 'control',
};

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function getOrCreateStorageId(storage: Storage | null, key: string, prefix: string): string {
  if (!storage) return generateId(prefix);
  try {
    const existing = storage.getItem(key);
    if (existing) return existing;
    const created = generateId(prefix);
    storage.setItem(key, created);
    return created;
  } catch {
    return generateId(prefix);
  }
}

function loadVariants(): ExperimentVariantsMap {
  if (typeof window === 'undefined') return { ...DEFAULT_VARIANTS };
  try {
    const raw = window.sessionStorage.getItem(VARIANTS_KEY);
    if (!raw) return { ...DEFAULT_VARIANTS };
    const parsed = JSON.parse(raw) as Partial<ExperimentVariantsMap>;
    return {
      exp_visualizer_cta_v1:
        parsed.exp_visualizer_cta_v1 === 'control' ? 'control' : 'treatment',
      exp_prepaid_freeship_copy_v1:
        parsed.exp_prepaid_freeship_copy_v1 === 'treatment' ? 'treatment' : 'control',
    };
  } catch {
    return { ...DEFAULT_VARIANTS };
  }
}

function loadEvents(): WebEventRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WebEventRecord[]) : [];
  } catch {
    return [];
  }
}

function detectDeviceType(): DeviceType {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

function readUtmParams(): {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
} {
  if (typeof window === 'undefined') {
    return { utm_source: null, utm_medium: null, utm_campaign: null };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get('utm_source'),
    utm_medium: params.get('utm_medium'),
    utm_campaign: params.get('utm_campaign'),
  };
}

export interface TrackPayload {
  product_id?: string | null;
  service_type?: ServiceType | null;
  visualizer_mode?: EventVisualizerMode;
  experiment_id?: ExperimentId | null;
  variant?: ExperimentVariant | null;
  properties?: Record<string, unknown>;
}

export interface EventBusSnapshot {
  anonymousUserId: string;
  sessionId: string;
  events: WebEventRecord[];
  variants: ExperimentVariantsMap;
  lastVisualizerMode: VisualizerMode;
  isInspectorOpen: boolean;
  blockedPiiFieldAttempts: number;
  funnelCounts: Record<WebEventName, number>;
}

class SandboxEventBus {
  private anonymousUserId: string;
  private sessionId: string;
  private events: WebEventRecord[];
  private variants: ExperimentVariantsMap;
  private lastVisualizerMode: VisualizerMode = 'none';
  private isInspectorOpen = false;
  private blockedPiiFieldAttempts = 0;
  private listeners = new Set<() => void>();
  private snapshot: EventBusSnapshot;

  constructor() {
    this.anonymousUserId = getOrCreateStorageId(
      typeof window !== 'undefined' ? window.localStorage : null,
      ANON_KEY,
      'anon'
    );
    this.sessionId = getOrCreateStorageId(
      typeof window !== 'undefined' ? window.sessionStorage : null,
      SESSION_KEY,
      'sess'
    );
    this.variants = loadVariants();
    this.events = loadEvents();
    this.snapshot = this.buildSnapshot();
  }

  private buildSnapshot(): EventBusSnapshot {
    return {
      anonymousUserId: this.anonymousUserId,
      sessionId: this.sessionId,
      events: this.events,
      variants: { ...this.variants },
      lastVisualizerMode: this.lastVisualizerMode,
      isInspectorOpen: this.isInspectorOpen,
      blockedPiiFieldAttempts: this.blockedPiiFieldAttempts,
      funnelCounts: this.computeFunnelCounts(),
    };
  }

  private computeFunnelCounts(): Record<WebEventName, number> {
    const counts: Record<WebEventName, number> = {
      page_view: 0,
      product_view: 0,
      configurator_step: 0,
      room_visualizer_used: 0,
      add_to_cart: 0,
      begin_checkout: 0,
      cta_b2b_consult_click: 0,
      order_placed: 0,
    };
    for (const evt of this.events) {
      if (evt.event_name in counts) {
        counts[evt.event_name] += 1;
      }
    }
    return counts;
  }

  private persistEvents(): void {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(EVENTS_KEY, JSON.stringify(this.events.slice(-200)));
    } catch {
      // Ignore quota errors inside sandbox
    }
  }

  private persistVariants(): void {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(VARIANTS_KEY, JSON.stringify(this.variants));
    } catch {
      // Ignore quota errors inside sandbox
    }
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): EventBusSnapshot => this.snapshot;

  setVariant(expId: ExperimentId, variant: ExperimentVariant): void {
    this.variants = { ...this.variants, [expId]: variant };
    this.persistVariants();
    this.emit();
  }

  getVariant(expId: ExperimentId): ExperimentVariant {
    return this.variants[expId];
  }

  openInspector(): void {
    if (this.isInspectorOpen) return;
    this.isInspectorOpen = true;
    this.emit();
  }

  closeInspector(): void {
    if (!this.isInspectorOpen) return;
    this.isInspectorOpen = false;
    this.emit();
  }

  toggleInspector(): void {
    this.isInspectorOpen = !this.isInspectorOpen;
    this.emit();
  }

  private sanitizeProperties(raw?: Record<string, unknown>): {
    clean: Record<string, string | number | boolean | null>;
    stripped: string[];
  } {
    const clean: Record<string, string | number | boolean | null> = {};
    const stripped: string[] = [];
    if (!raw) return { clean, stripped };

    for (const [key, value] of Object.entries(raw)) {
      if (PII_KEY_REGEX.test(key)) {
        stripped.push(key);
        this.blockedPiiFieldAttempts += 1;
        continue;
      }
      if (
        value === null ||
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        if (typeof value === 'string' && value.startsWith('data:image/')) {
          stripped.push(key);
          this.blockedPiiFieldAttempts += 1;
          continue;
        }
        clean[key] = value;
      } else if (value !== undefined) {
        clean[key] = String(value);
      }
    }
    return { clean, stripped };
  }

  track(eventName: WebEventName, payload: TrackPayload = {}): WebEventRecord {
    const { clean, stripped } = this.sanitizeProperties(payload.properties);
    const utm = readUtmParams();

    if (
      eventName === 'room_visualizer_used' &&
      (payload.visualizer_mode === 'user_wall_photo' ||
        payload.visualizer_mode === 'preset_wall')
    ) {
      this.lastVisualizerMode = payload.visualizer_mode;
    }

    const activeExperimentId: ExperimentId | null = payload.experiment_id ?? null;
    const activeVariant: ExperimentVariant | null = activeExperimentId
      ? payload.variant ?? this.variants[activeExperimentId]
      : null;

    const record: WebEventRecord = {
      event_uuid: generateId('evt'),
      session_id: this.sessionId,
      anonymous_user_id: this.anonymousUserId,
      event_ts: new Date().toISOString(),
      event_name: eventName,
      product_id: payload.product_id ?? null,
      service_type: payload.service_type ?? null,
      visualizer_mode: payload.visualizer_mode ?? null,
      experiment_id: activeExperimentId,
      variant: activeVariant,
      device_type: detectDeviceType(),
      referrer_domain:
        typeof document !== 'undefined' && document.referrer
          ? (() => {
              try {
                return new URL(document.referrer).hostname;
              } catch {
                return null;
              }
            })()
          : 'sandbox.local',
      utm_source: utm.utm_source ?? 'direct',
      utm_medium: utm.utm_medium,
      utm_campaign: utm.utm_campaign,
      properties: clean,
      zeroPiiVerified: true,
      strippedPiiFields: stripped.length > 0 ? stripped : undefined,
    };

    this.events = [...this.events, record];
    this.persistEvents();
    this.emit();
    return record;
  }

  getEvents(): WebEventRecord[] {
    return this.events;
  }

  getFunnelCounts(): Record<WebEventName, number> {
    return this.snapshot.funnelCounts;
  }

  clearEvents(): void {
    this.events = [];
    this.lastVisualizerMode = 'none';
    this.persistEvents();
    this.emit();
  }
}

export const eventBus = new SandboxEventBus();

export function useEventBus() {
  const snapshot = useSyncExternalStore(
    eventBus.subscribe,
    eventBus.getSnapshot,
    eventBus.getSnapshot
  );

  return {
    ...snapshot,
    track: eventBus.track.bind(eventBus),
    setVariant: eventBus.setVariant.bind(eventBus),
    getVariant: eventBus.getVariant.bind(eventBus),
    openInspector: eventBus.openInspector.bind(eventBus),
    closeInspector: eventBus.closeInspector.bind(eventBus),
    toggleInspector: eventBus.toggleInspector.bind(eventBus),
    getEvents: eventBus.getEvents.bind(eventBus),
    getFunnelCounts: eventBus.getFunnelCounts.bind(eventBus),
    clearEvents: eventBus.clearEvents.bind(eventBus),
  };
}
