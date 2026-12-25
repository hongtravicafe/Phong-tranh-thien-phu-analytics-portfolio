import type { ArtworkItem, GalleryTone, RoomPreset, SizeCode } from '../../types';
import { SIZE_SPECS } from '../../lib/pricing';

export type VisualizerSizeOption = 'ORIGINAL' | 'S' | 'M' | 'L' | 'XL';
export type ActiveVisualizerMode = 'preset_wall' | 'user_wall_photo';

export const POLICY_1A_EXCLUDED_SLUGS: ReadonlySet<string> = new Set([
  'img_2658',
  'img_2665',
]);

export const SAMPLE_USER_WALL_ROOM_ID = 'bg_living_room_sofa';

export interface CalibrationPoint {
  /** Normalized horizontal coordinate relative to image width (0..1) */
  nx: number;
  /** Normalized vertical coordinate relative to image height (0..1) */
  ny: number;
}

export interface CalibrationPreset {
  id: string;
  label: string;
  shortLabel: string;
  cm: number;
  hint: string;
}

export const CALIBRATION_PRESETS: readonly CalibrationPreset[] = [
  {
    id: 'outlet',
    label: 'Ổ điện (~12 cm)',
    shortLabel: 'Ổ điện',
    cm: 12,
    hint: 'Chiều rộng mặt công tắc / ổ cắm đôi phổ biến tại Việt Nam',
  },
  {
    id: 'sofa',
    label: 'Sofa (~180 cm)',
    shortLabel: 'Sofa',
    cm: 180,
    hint: 'Chiều dài ghế sofa 2–3 chỗ tiêu chuẩn',
  },
  {
    id: 'door',
    label: 'Cửa (~200 cm)',
    shortLabel: 'Cửa',
    cm: 200,
    hint: 'Chiều cao lọt lòng cửa phòng ngủ / cửa chính phổ thông',
  },
] as const;

export const VISUALIZER_SIZE_OPTIONS: ReadonlyArray<{
  key: VisualizerSizeOption;
  label: string;
  shortLabel: string;
}> = [
  { key: 'ORIGINAL', label: 'Kích thước thật', shortLabel: 'Gốc' },
  { key: 'S', label: 'Size S', shortLabel: 'S' },
  { key: 'M', label: 'Size M', shortLabel: 'M' },
  { key: 'L', label: 'Size L', shortLabel: 'L' },
  { key: 'XL', label: 'Size XL', shortLabel: 'XL' },
] as const;

export interface ResolvedDimensions {
  sizeKey: VisualizerSizeOption;
  sizeCodeForConfig: SizeCode;
  label: string;
  innerWidthCm: number;
  innerHeightCm: number;
  outerWidthCm: number;
  outerHeightCm: number;
  orientedFromVertical: boolean;
}

export const SILK_SCROLL_ALLOWED_ROOM_IDS: ReadonlySet<string> = new Set([
  'bg_hallway_scroll',
  'bg_gallery_wall_clean',
  'bg_reading_nook_medium',
  'bg_tea_room_zen',
]);

export function isArtworkSizeLocked(artwork: ArtworkItem): boolean {
  return artwork.size_code === 'TRUC_BOI';
}

export function resolveArtworkDimensions(
  artwork: ArtworkItem,
  sizeOption: VisualizerSizeOption
): ResolvedDimensions {
  if (isArtworkSizeLocked(artwork)) {
    return {
      sizeKey: 'ORIGINAL',
      sizeCodeForConfig: 'TRUC_BOI',
      label: 'Kích thước chuẩn Trục bồi (30×80 cm)',
      innerWidthCm: artwork.inner_width_cm,
      innerHeightCm: artwork.inner_height_cm,
      outerWidthCm: artwork.outer_est_width_cm,
      outerHeightCm: artwork.outer_est_height_cm,
      orientedFromVertical: false,
    };
  }

  if (sizeOption === 'ORIGINAL') {
    return {
      sizeKey: 'ORIGINAL',
      sizeCodeForConfig: artwork.size_code,
      label: `Kích thước thật (${artwork.size_code})`,
      innerWidthCm: artwork.inner_width_cm,
      innerHeightCm: artwork.inner_height_cm,
      outerWidthCm: artwork.outer_est_width_cm,
      outerHeightCm: artwork.outer_est_height_cm,
      orientedFromVertical: false,
    };
  }

  const spec = SIZE_SPECS[sizeOption];
  const shouldSwapToHorizontal =
    artwork.orientation === 'horizontal' && spec.outerEstHeightCm > spec.outerEstWidthCm;
  const shouldSwapToVertical =
    artwork.orientation === 'vertical' && spec.outerEstWidthCm > spec.outerEstHeightCm;
  const shouldSwap = shouldSwapToHorizontal || shouldSwapToVertical;

  return {
    sizeKey: sizeOption,
    sizeCodeForConfig: sizeOption,
    label: `Size ${sizeOption} (${artwork.orientation === 'horizontal' ? 'ngang' : 'đứng'})`,
    innerWidthCm: shouldSwap ? spec.innerHeightCm : spec.innerWidthCm,
    innerHeightCm: shouldSwap ? spec.innerWidthCm : spec.innerHeightCm,
    outerWidthCm: shouldSwap ? spec.outerEstHeightCm : spec.outerEstWidthCm,
    outerHeightCm: shouldSwap ? spec.outerEstWidthCm : spec.outerEstHeightCm,
    orientedFromVertical: shouldSwapToHorizontal,
  };
}

/**
 * 4-tier size-aware room filter:
 * 1. TRUC_BOI (30×80): only tall/medium scroll-friendly walls (no tabletop)
 * 2. Size S (11×11, 11×15, or S button): strictly 4 tabletop_small rooms
 * 3. Size M (26×54, M button) & CUSTOM 46×46 square: strictly 3 wall_medium rooms
 * 4. Size L / XL / CUSTOM > L: wall_wide + bg_gallery_wall_clean (+ bg_hallway_scroll for vertical XL only; never horizontal >=68cm in narrow hallway)
 */
export function getCompatibleRooms(
  artwork: ArtworkItem,
  sizeOption: VisualizerSizeOption,
  rooms: RoomPreset[]
): RoomPreset[] {
  if (isArtworkSizeLocked(artwork)) {
    const scrollRooms = rooms.filter((r) => SILK_SCROLL_ALLOWED_ROOM_IDS.has(r.bg_id));
    return scrollRooms.length > 0 ? scrollRooms : rooms.filter((r) => r.hang_zone.mode === 'wall_center');
  }

  const dims = resolveArtworkDimensions(artwork, sizeOption);
  const maxInner = Math.max(dims.innerWidthCm, dims.innerHeightCm);

  // Group 1 — Size S (tabletop_small)
  const isSmallTabletop =
    sizeOption === 'S' ||
    (sizeOption === 'ORIGINAL' &&
      (artwork.size_code === 'S' ||
        artwork.size_code === 'ITEM' ||
        (dims.innerWidthCm <= 20 && dims.innerHeightCm <= 20)));

  if (isSmallTabletop) {
    const tabletop = rooms.filter((r) => r.room_category === 'tabletop_small');
    return tabletop.length > 0 ? tabletop : rooms.filter((r) => r.hang_zone.mode === 'tabletop_rest');
  }

  // Group 2 — Size M & medium square CUSTOM 46×46
  const isMediumWall =
    sizeOption === 'M' ||
    (sizeOption === 'ORIGINAL' &&
      (artwork.size_code === 'M' || (artwork.size_code === 'CUSTOM' && maxInner <= 50)));

  if (isMediumWall) {
    const medium = rooms.filter((r) => r.room_category === 'wall_medium');
    return medium.length > 0 ? medium : rooms.filter((r) => r.hang_zone.mode === 'wall_center');
  }

  // Group 3 — Size L / XL / CUSTOM > L (wall_wide + gallery wall; vertical XL may also use hallway)
  const isVerticalXl =
    (sizeOption === 'XL' || (sizeOption === 'ORIGINAL' && artwork.size_code === 'XL')) &&
    dims.innerHeightCm > dims.innerWidthCm &&
    dims.innerWidthCm < 68;

  const wide = rooms.filter(
    (r) =>
      r.room_category === 'wall_wide' ||
      r.bg_id === 'bg_gallery_wall_clean' ||
      (isVerticalXl && r.bg_id === 'bg_hallway_scroll')
  );
  return wide.length > 0 ? wide : rooms.filter((r) => r.hang_zone.mode === 'wall_center');
}

export function pickCompatibleRoom(
  artwork: ArtworkItem,
  sizeOption: VisualizerSizeOption,
  compatibleRooms: RoomPreset[],
  currentRoomId: string | null,
  preferredTone: GalleryTone,
  preferArtworkCuratedBg = false
): RoomPreset {
  if (
    !preferArtworkCuratedBg &&
    currentRoomId &&
    compatibleRooms.some((r) => r.bg_id === currentRoomId)
  ) {
    return compatibleRooms.find((r) => r.bg_id === currentRoomId)!;
  }

  if (sizeOption === 'ORIGINAL') {
    const primary = compatibleRooms.find((r) => r.bg_id === artwork.primary_bg);
    const alt = compatibleRooms.find((r) => r.bg_id === artwork.alt_bg);
    if (primary && primary.tone === preferredTone) return primary;
    if (alt && alt.tone === preferredTone) return alt;
    if (preferArtworkCuratedBg && primary) return primary;
  }

  if (currentRoomId) {
    const existing = compatibleRooms.find((r) => r.bg_id === currentRoomId);
    if (existing) return existing;
  }

  return compatibleRooms.find((r) => r.tone === preferredTone) ?? compatibleRooms[0];
}

export interface PointPx {
  x: number;
  y: number;
}

export function computeInitialCenterInNaturalPx(
  room: RoomPreset,
  outerWidthCm: number,
  outerHeightCm: number
): PointPx {
  const artNatW = outerWidthCm * room.px_per_cm;
  const artNatH = outerHeightCm * room.px_per_cm;

  if (room.hang_zone.mode === 'tabletop_rest') {
    const deskY = room.hang_zone.desk_surface_y_px ?? room.height_px * 0.78;
    return {
      x: room.hang_zone.x_center_px,
      y: deskY - artNatH / 2,
    };
  }

  const rawCenterY = room.hang_zone.y_center_px ?? room.height_px * 0.42;
  return clampCenterInNaturalPx(
    room.hang_zone.x_center_px,
    rawCenterY,
    room.width_px,
    room.height_px,
    artNatW,
    artNatH
  );
}

export function clampCenterInNaturalPx(
  x: number,
  y: number,
  bgWidthPx: number,
  bgHeightPx: number,
  artNatWidthPx: number,
  artNatHeightPx: number
): PointPx {
  // Keep at least a meaningful portion of the frame inside the stage so users never lose it
  const minMarginX = Math.min(artNatWidthPx * 0.25, bgWidthPx * 0.08);
  const minMarginY = Math.min(artNatHeightPx * 0.25, bgHeightPx * 0.08);

  const minX = Math.max(minMarginX, 24);
  const maxX = Math.max(minX, bgWidthPx - minMarginX);
  const minY = Math.max(minMarginY, 24);
  const maxY = Math.max(minY, bgHeightPx - minMarginY);

  return {
    x: Math.min(Math.max(x, minX), maxX),
    y: Math.min(Math.max(y, minY), maxY),
  };
}

export function distanceInNaturalImagePx(
  a: CalibrationPoint,
  b: CalibrationPoint,
  naturalWidthPx: number,
  naturalHeightPx: number
): number {
  const dx = (b.nx - a.nx) * naturalWidthPx;
  const dy = (b.ny - a.ny) * naturalHeightPx;
  return Math.hypot(dx, dy);
}

export function computeCalibratedPxPerCm(
  a: CalibrationPoint,
  b: CalibrationPoint,
  naturalWidthPx: number,
  naturalHeightPx: number,
  referenceCm: number
): number {
  const safeRefCm = Math.min(Math.max(Number.isFinite(referenceCm) ? referenceCm : 180, 5), 500);
  const pxDistance = distanceInNaturalImagePx(a, b, naturalWidthPx, naturalHeightPx);
  if (pxDistance < 1) return 1;
  return Math.max(0.25, pxDistance / safeRefCm);
}

export function formatCm(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export function clampNormalized(value: number): number {
  return Math.min(Math.max(value, 0.02), 0.98);
}

export function getArtworkGroupLabel(group: string): string {
  switch (group) {
    case 'wide_horizontal':
      return 'Tranh ngang';
    case 'mid_square_vertical':
      return 'Khổ vuông / đứng';
    case 'silk_scroll':
      return 'Trục bồi lụa';
    case 'tabletop_box':
      return 'Để bàn';
    default:
      return 'Tác phẩm';
  }
}

export function getRoomShortTone(tone: RoomPreset['tone']): string {
  return tone === 'bright_minimalist'
    ? 'Tông 1 — Sáng Tối Giản'
    : 'Tông 2 — Phòng Trà Á Đông';
}
