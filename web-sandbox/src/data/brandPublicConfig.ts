import type { ArtworkItem, GalleryTone, RoomPreset } from '../types';

export const BRAND_PUBLIC_CONFIG = {
  brandName: 'Phòng tranh thư pháp Thiên Phú',
  shortName: 'Thiên Phú',
  sealText: 'Thiên Đức',
  maskedPhone: 'Demo phi thương mại · Không nhận đơn thật',
  maskedAddress: 'TP.HCM — Non-Commercial Sandbox',
  githubRepoUrl: 'https://github.com/hongtravicafe/Phong-tranh-thien-phu-analytics-portfolio',
  bannerText:
    'Non-Commercial Portfolio & Analytics Sandbox — Không thu tiền thật / 0 byte PII rời trình duyệt',
  dimensionRuleNote:
    'Kích thước niêm yết là lọt lòng tranh sau mặt kính (không tính bản viền khung ngoài ~3–5cm mỗi cạnh).',
  colors: {
    ricePaper: '#F6F2EA',
    ink: '#181A1F',
    sealVermilion: '#C8282B',
    crimsonAccent: '#AA202A',
    parchment: '#E9CCB2',
    cloudBorder: '#D8CEBE',
  },
  assets: {
    logoFullBlack: '/assets/brand/logo-full-black.png',
    logoFullWhite: '/assets/brand/logo-full-white.png',
    logoBlack: '/assets/brand/logo-thien-phu-black.png',
    logoWhite: '/assets/brand/logo-thien-phu-white.png',
    sealPrinted: '/assets/brand/seal-printed-clean.png',
    sealAuthenticStamp: '/assets/brand/seal-authentic-stamp.png',
  },
} as const;

export function resolveAssetUrl(manifestRelPath: string): string {
  return `/assets/${manifestRelPath.replace(/^\/+/, '')}`;
}

export function getArtworkWebpForTone(
  artwork: ArtworkItem,
  tone: GalleryTone,
  rooms: RoomPreset[]
): string {
  const primaryRoom = rooms.find((room) => room.bg_id === artwork.primary_bg);
  const altRoom = rooms.find((room) => room.bg_id === artwork.alt_bg);

  if (primaryRoom?.tone === tone) {
    return resolveAssetUrl(artwork.primary_webp);
  }
  if (altRoom?.tone === tone) {
    return resolveAssetUrl(artwork.alt_webp);
  }
  return resolveAssetUrl(artwork.primary_webp);
}
