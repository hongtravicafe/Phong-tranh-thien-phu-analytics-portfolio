import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  ImagePlus,
  Info,
  Move,
  RotateCcw,
  Ruler,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import manifestJson from '../../data/web_assets_manifest.json';
import { BRAND_PUBLIC_CONFIG, resolveAssetUrl } from '../../data/brandPublicConfig';
import { eventBus, useEventBus } from '../../lib/eventBus';
import { formatVnd } from '../../lib/pricing';
import { useGalleryTone } from '../../lib/storage';
import type {
  ArtworkItem,
  GalleryTone,
  RoomPreset,
  WebAssetsManifest,
} from '../../types';
import { ArtworkStripPanel } from './ArtworkStripPanel';
import { CalibrationRulerOverlay } from './CalibrationRulerOverlay';
import { RoomPickerPanel } from './RoomPickerPanel';
import {
  CALIBRATION_PRESETS,
  POLICY_1A_EXCLUDED_SLUGS,
  SAMPLE_USER_WALL_ROOM_ID,
  VISUALIZER_SIZE_OPTIONS,
  clampCenterInNaturalPx,
  computeCalibratedPxPerCm,
  computeInitialCenterInNaturalPx,
  distanceInNaturalImagePx,
  formatCm,
  getCompatibleRooms,
  isArtworkSizeLocked,
  pickCompatibleRoom,
  resolveArtworkDimensions,
} from './visualizerUtils';
import type {
  ActiveVisualizerMode,
  CalibrationPoint,
  PointPx,
  VisualizerSizeOption,
} from './visualizerUtils';

const MANIFEST = manifestJson as unknown as WebAssetsManifest;
const ROOMS: RoomPreset[] = MANIFEST.rooms;
const ELIGIBLE_ARTWORKS: ArtworkItem[] = MANIFEST.artworks.filter(
  (item) => item.use_in_visualizer === 'yes'
);

const DEFAULT_POINT_A: CalibrationPoint = { nx: 0.25, ny: 0.72 };
const DEFAULT_POINT_B: CalibrationPoint = { nx: 0.75, ny: 0.72 };

function pickDefaultRoomForArtwork(
  artwork: ArtworkItem,
  preferredTone: GalleryTone
): RoomPreset {
  const compatible = getCompatibleRooms(artwork, 'ORIGINAL', ROOMS);
  return pickCompatibleRoom(artwork, 'ORIGINAL', compatible, null, preferredTone, true);
}

export function VisualizerPage() {
  const [searchParams] = useSearchParams();
  const [galleryTone, setGalleryTone] = useGalleryTone();
  const { funnelCounts, lastVisualizerMode, openInspector } = useEventBus();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const initialTrackedRef = useRef(false);

  // Resolve initial artwork from ?artwork=<slug> with strict Policy 1A guard
  const requestedSlug = searchParams.get('artwork');
  const initialSelection = useMemo(() => {
    const fallback = ELIGIBLE_ARTWORKS[0];
    if (!requestedSlug) {
      return { artwork: fallback, excludedNoticeSlug: null as string | null };
    }
    const foundEligible = ELIGIBLE_ARTWORKS.find((a) => a.slug === requestedSlug);
    if (foundEligible) {
      return { artwork: foundEligible, excludedNoticeSlug: null as string | null };
    }
    if (POLICY_1A_EXCLUDED_SLUGS.has(requestedSlug)) {
      return { artwork: fallback, excludedNoticeSlug: requestedSlug };
    }
    return { artwork: fallback, excludedNoticeSlug: null as string | null };
  }, [requestedSlug]);

  const [activeMode, setActiveMode] = useState<ActiveVisualizerMode>('preset_wall');
  const [selectedArtworkSlug, setSelectedArtworkSlug] = useState<string>(
    initialSelection.artwork.slug
  );
  const [selectedSizeKey, setSelectedSizeKey] =
    useState<VisualizerSizeOption>('ORIGINAL');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(() =>
    pickDefaultRoomForArtwork(initialSelection.artwork, galleryTone).bg_id
  );
  const [policyNoticeSlug, setPolicyNoticeSlug] = useState<string | null>(
    initialSelection.excludedNoticeSlug
  );

  // User wall photo state (100% browser RAM, 0 bytes uploaded)
  const [userPhotoObjectUrl, setUserPhotoObjectUrl] = useState<string | null>(null);
  const [userPhotoNaturalSize, setUserPhotoNaturalSize] = useState<{
    width: number;
    height: number;
  }>({ width: 1600, height: 1200 });
  const [usingSampleWallForCalibration, setUsingSampleWallForCalibration] =
    useState<boolean>(false);
  const [showRuler, setShowRuler] = useState<boolean>(true);
  const [pointA, setPointA] = useState<CalibrationPoint>(DEFAULT_POINT_A);
  const [pointB, setPointB] = useState<CalibrationPoint>(DEFAULT_POINT_B);
  const [referenceCm, setReferenceCm] = useState<number>(180);
  const [activePresetId, setActivePresetId] = useState<string>('sofa');
  const [customCmInput, setCustomCmInput] = useState<string>('180');
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Measured stage width from ResizeObserver for exact physical scale
  const [stageWidthPx, setStageWidthPx] = useState<number>(800);

  // Selected artwork & room objects
  const selectedArtwork = useMemo(
    () =>
      ELIGIBLE_ARTWORKS.find((a) => a.slug === selectedArtworkSlug) ??
      ELIGIBLE_ARTWORKS[0],
    [selectedArtworkSlug]
  );

  const sizeLocked = useMemo(
    () => isArtworkSizeLocked(selectedArtwork),
    [selectedArtwork]
  );

  const effectiveSizeKey: VisualizerSizeOption = sizeLocked
    ? 'ORIGINAL'
    : selectedSizeKey;

  const compatibleRooms = useMemo(
    () => getCompatibleRooms(selectedArtwork, effectiveSizeKey, ROOMS),
    [selectedArtwork, effectiveSizeKey]
  );

  const selectedRoom = useMemo(
    () =>
      compatibleRooms.find((r) => r.bg_id === selectedRoomId) ??
      pickCompatibleRoom(
        selectedArtwork,
        effectiveSizeKey,
        compatibleRooms,
        selectedRoomId,
        galleryTone,
        false
      ),
    [compatibleRooms, selectedRoomId, selectedArtwork, effectiveSizeKey, galleryTone]
  );

  const sampleWallRoom = useMemo(
    () => ROOMS.find((r) => r.bg_id === SAMPLE_USER_WALL_ROOM_ID) ?? ROOMS[0],
    []
  );

  const activeDimensions = useMemo(
    () => resolveArtworkDimensions(selectedArtwork, effectiveSizeKey),
    [selectedArtwork, effectiveSizeKey]
  );

  // Sync URL query param if user navigates directly to /visualizer?artwork=...
  useEffect(() => {
    const paramSlug = searchParams.get('artwork');
    if (!paramSlug) return;
    const match = ELIGIBLE_ARTWORKS.find((a) => a.slug === paramSlug);
    if (match) {
      const nextRoom = pickDefaultRoomForArtwork(match, galleryTone);
      const nextDims = resolveArtworkDimensions(match, 'ORIGINAL');
      setSelectedArtworkSlug(match.slug);
      setPolicyNoticeSlug(null);
      setSelectedSizeKey('ORIGINAL');
      setSelectedRoomId(nextRoom.bg_id);
      setCenterPosNatPx(
        computeInitialCenterInNaturalPx(nextRoom, nextDims.outerWidthCm, nextDims.outerHeightCm)
      );
    } else if (POLICY_1A_EXCLUDED_SLUGS.has(paramSlug)) {
      setSelectedArtworkSlug(ELIGIBLE_ARTWORKS[0].slug);
      setPolicyNoticeSlug(paramSlug);
    }
    // Only react to query param changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Background source & dimensions for active mode
  const hasCustomWallBackground =
    activeMode === 'user_wall_photo' &&
    Boolean(userPhotoObjectUrl || usingSampleWallForCalibration);

  const activeBgSrc = useMemo(() => {
    if (activeMode === 'preset_wall') {
      return resolveAssetUrl(selectedRoom.webp_file);
    }
    if (userPhotoObjectUrl) return userPhotoObjectUrl;
    if (usingSampleWallForCalibration) {
      return resolveAssetUrl(sampleWallRoom.webp_file);
    }
    return null;
  }, [
    activeMode,
    selectedRoom.webp_file,
    userPhotoObjectUrl,
    usingSampleWallForCalibration,
    sampleWallRoom.webp_file,
  ]);

  const activeNaturalBg = useMemo(() => {
    if (activeMode === 'preset_wall') {
      return { width: selectedRoom.width_px, height: selectedRoom.height_px };
    }
    if (userPhotoObjectUrl) {
      return userPhotoNaturalSize;
    }
    return { width: sampleWallRoom.width_px, height: sampleWallRoom.height_px };
  }, [
    activeMode,
    selectedRoom.width_px,
    selectedRoom.height_px,
    userPhotoObjectUrl,
    userPhotoNaturalSize,
    sampleWallRoom.width_px,
    sampleWallRoom.height_px,
  ]);

  const activePxPerCm = useMemo(() => {
    if (activeMode === 'preset_wall') {
      return selectedRoom.px_per_cm;
    }
    return computeCalibratedPxPerCm(
      pointA,
      pointB,
      activeNaturalBg.width,
      activeNaturalBg.height,
      referenceCm
    );
  }, [
    activeMode,
    selectedRoom.px_per_cm,
    pointA,
    pointB,
    activeNaturalBg.width,
    activeNaturalBg.height,
    referenceCm,
  ]);

  // Artwork center position in natural background pixels
  const [centerPosNatPx, setCenterPosNatPx] = useState<PointPx>(() => {
    const dims = resolveArtworkDimensions(initialSelection.artwork, 'ORIGINAL');
    const room = pickDefaultRoomForArtwork(initialSelection.artwork, galleryTone);
    return computeInitialCenterInNaturalPx(room, dims.outerWidthCm, dims.outerHeightCm);
  });

  // Track artwork dragging state
  const [isDraggingArtwork, setIsDraggingArtwork] = useState(false);
  const dragOffsetNatRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  // Reset position helper
  const resetToStandardPosition = useCallback(
    (
      overrideMode?: ActiveVisualizerMode,
      overrideRoom?: RoomPreset,
      overrideDims?: { outerWidthCm: number; outerHeightCm: number }
    ) => {
      const mode = overrideMode ?? activeMode;
      const room = overrideRoom ?? selectedRoom;
      const dims = overrideDims ?? activeDimensions;

      if (mode === 'preset_wall') {
        setCenterPosNatPx(
          computeInitialCenterInNaturalPx(room, dims.outerWidthCm, dims.outerHeightCm)
        );
      } else {
        setCenterPosNatPx({
          x: activeNaturalBg.width * 0.5,
          y: activeNaturalBg.height * 0.4,
        });
      }
    },
    [
      activeMode,
      selectedRoom,
      activeDimensions,
      activeNaturalBg.width,
      activeNaturalBg.height,
    ]
  );

  // Observe stage width via ResizeObserver so stageScale stays pixel-accurate
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setStageWidthPx(w);
    };
    updateSize();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }

    const observer = new ResizeObserver(() => updateSize());
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeMode, hasCustomWallBackground]);

  // Revoke any object URL on unmount so 0 bytes linger in browser RAM
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        try {
          URL.revokeObjectURL(objectUrlRef.current);
        } catch {
          // Ignore revoke error
        }
        objectUrlRef.current = null;
      }
    };
  }, []);

  // Telemetry helper — NEVER sends image data URIs or local filenames
  const emitVisualizerEvent = useCallback(
    (params: {
      mode: ActiveVisualizerMode;
      artworkSlug: string;
      roomId: string;
      sizeKey: VisualizerSizeOption;
      pxPerCm: number;
      action?: string;
    }) => {
      eventBus.track('room_visualizer_used', {
        product_id: params.artworkSlug,
        service_type: 'catalog',
        visualizer_mode: params.mode,
        experiment_id: 'exp_visualizer_cta_v1',
        properties: {
          room_id: params.mode === 'preset_wall' ? params.roomId : 'custom_user_wall',
          size_option: params.sizeKey,
          px_per_cm: Number(params.pxPerCm.toFixed(2)),
          ...(params.action ? { action: params.action } : {}),
        },
      });
    },
    []
  );

  // Emit once on initial load
  useEffect(() => {
    if (initialTrackedRef.current) return;
    initialTrackedRef.current = true;
    emitVisualizerEvent({
      mode: 'preset_wall',
      artworkSlug: selectedArtwork.slug,
      roomId: selectedRoom.bg_id,
      sizeKey: selectedSizeKey,
      pxPerCm: selectedRoom.px_per_cm,
      action: 'initial_load',
    });
  }, [emitVisualizerEvent, selectedArtwork.slug, selectedRoom, selectedSizeKey]);

  // Exact physical render size in CSS stage pixels
  const stageScale =
    activeNaturalBg.width > 0 ? stageWidthPx / activeNaturalBg.width : 1;
  const artworkRenderWidthPx =
    activeDimensions.outerWidthCm * activePxPerCm * stageScale;
  const artworkRenderHeightPx =
    activeDimensions.outerHeightCm * activePxPerCm * stageScale;

  const isOversizedOnStage =
    artworkRenderWidthPx > stageWidthPx * 1.15 ||
    artworkRenderHeightPx >
      stageWidthPx * (activeNaturalBg.height / activeNaturalBg.width) * 1.15;

  // Handlers
  const handleSelectMode = (nextMode: ActiveVisualizerMode) => {
    if (nextMode === activeMode) return;
    setActiveMode(nextMode);
    if (nextMode === 'preset_wall') {
      const nextPos = computeInitialCenterInNaturalPx(
        selectedRoom,
        activeDimensions.outerWidthCm,
        activeDimensions.outerHeightCm
      );
      setCenterPosNatPx(nextPos);
      emitVisualizerEvent({
        mode: 'preset_wall',
        artworkSlug: selectedArtwork.slug,
        roomId: selectedRoom.bg_id,
        sizeKey: selectedSizeKey,
        pxPerCm: selectedRoom.px_per_cm,
        action: 'switch_mode',
      });
    } else {
      const nextNat = userPhotoObjectUrl
        ? userPhotoNaturalSize
        : { width: sampleWallRoom.width_px, height: sampleWallRoom.height_px };
      setCenterPosNatPx({
        x: nextNat.width * 0.5,
        y: nextNat.height * 0.4,
      });
      const calPxPerCm = computeCalibratedPxPerCm(
        pointA,
        pointB,
        nextNat.width,
        nextNat.height,
        referenceCm
      );
      emitVisualizerEvent({
        mode: 'user_wall_photo',
        artworkSlug: selectedArtwork.slug,
        roomId: 'custom_user_wall',
        sizeKey: selectedSizeKey,
        pxPerCm: calPxPerCm,
        action: 'switch_mode',
      });
    }
  };

  const handleSelectRoom = (room: RoomPreset) => {
    setSelectedRoomId(room.bg_id);
    if (room.tone !== galleryTone) {
      setGalleryTone(room.tone);
    }
    setActiveMode('preset_wall');
    const nextPos = computeInitialCenterInNaturalPx(
      room,
      activeDimensions.outerWidthCm,
      activeDimensions.outerHeightCm
    );
    setCenterPosNatPx(nextPos);
    emitVisualizerEvent({
      mode: 'preset_wall',
      artworkSlug: selectedArtwork.slug,
      roomId: room.bg_id,
      sizeKey: selectedSizeKey,
      pxPerCm: room.px_per_cm,
      action: 'room_changed',
    });
  };

  const handleSelectArtwork = (artwork: ArtworkItem) => {
    setSelectedArtworkSlug(artwork.slug);
    setPolicyNoticeSlug(null);
    setSelectedSizeKey('ORIGINAL');
    const nextDims = resolveArtworkDimensions(artwork, 'ORIGINAL');
    const nextCompat = getCompatibleRooms(artwork, 'ORIGINAL', ROOMS);
    const nextRoom = pickCompatibleRoom(
      artwork,
      'ORIGINAL',
      nextCompat,
      selectedRoomId,
      galleryTone,
      true
    );
    if (nextRoom.bg_id !== selectedRoomId) {
      setSelectedRoomId(nextRoom.bg_id);
    }
    if (activeMode === 'preset_wall') {
      setCenterPosNatPx(
        computeInitialCenterInNaturalPx(
          nextRoom,
          nextDims.outerWidthCm,
          nextDims.outerHeightCm
        )
      );
    }
    emitVisualizerEvent({
      mode: activeMode,
      artworkSlug: artwork.slug,
      roomId: activeMode === 'preset_wall' ? nextRoom.bg_id : 'custom_user_wall',
      sizeKey: 'ORIGINAL',
      pxPerCm: activeMode === 'preset_wall' ? nextRoom.px_per_cm : activePxPerCm,
      action: 'artwork_changed',
    });
  };

  const handleSelectSize = (sizeKey: VisualizerSizeOption) => {
    if (isArtworkSizeLocked(selectedArtwork) && sizeKey !== 'ORIGINAL') {
      return;
    }
    setSelectedSizeKey(sizeKey);
    const nextDims = resolveArtworkDimensions(selectedArtwork, sizeKey);
    const nextCompat = getCompatibleRooms(selectedArtwork, sizeKey, ROOMS);
    const nextRoom = pickCompatibleRoom(
      selectedArtwork,
      sizeKey,
      nextCompat,
      selectedRoomId,
      galleryTone,
      false
    );
    const roomSwitched = nextRoom.bg_id !== selectedRoomId;
    if (roomSwitched) {
      setSelectedRoomId(nextRoom.bg_id);
    }
    if (activeMode === 'preset_wall') {
      if (roomSwitched) {
        setCenterPosNatPx(
          computeInitialCenterInNaturalPx(
            nextRoom,
            nextDims.outerWidthCm,
            nextDims.outerHeightCm
          )
        );
      } else if (nextRoom.hang_zone.mode === 'tabletop_rest') {
        const deskY =
          nextRoom.hang_zone.desk_surface_y_px ?? nextRoom.height_px * 0.78;
        const artNatH = nextDims.outerHeightCm * nextRoom.px_per_cm;
        setCenterPosNatPx((prev) => ({
          x: prev.x,
          y: deskY - artNatH / 2,
        }));
      }
    }
    emitVisualizerEvent({
      mode: activeMode,
      artworkSlug: selectedArtwork.slug,
      roomId: activeMode === 'preset_wall' ? nextRoom.bg_id : 'custom_user_wall',
      sizeKey,
      pxPerCm: activeMode === 'preset_wall' ? nextRoom.px_per_cm : activePxPerCm,
      action: 'size_changed',
    });
  };

  const handleUserFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input value so re-selecting same file works
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP...).');
      return;
    }

    setUploadError(null);
    if (objectUrlRef.current) {
      try {
        URL.revokeObjectURL(objectUrlRef.current);
      } catch {
        // Ignore revoke errors
      }
    }

    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;

    // Read natural dimensions locally inside browser RAM
    const probe = new Image();
    probe.onload = () => {
      const natW = probe.naturalWidth || 1600;
      const natH = probe.naturalHeight || 1200;
      setUserPhotoNaturalSize({ width: natW, height: natH });
      setUserPhotoObjectUrl(nextUrl);
      setUsingSampleWallForCalibration(false);
      setActiveMode('user_wall_photo');
      setShowRuler(true);
      const nextA: CalibrationPoint = { nx: 0.25, ny: 0.72 };
      const nextB: CalibrationPoint = { nx: 0.75, ny: 0.72 };
      setPointA(nextA);
      setPointB(nextB);
      setCenterPosNatPx({ x: natW * 0.5, y: natH * 0.38 });

      const calPxPerCm = computeCalibratedPxPerCm(
        nextA,
        nextB,
        natW,
        natH,
        referenceCm
      );
      emitVisualizerEvent({
        mode: 'user_wall_photo',
        artworkSlug: selectedArtwork.slug,
        roomId: 'custom_user_wall',
        sizeKey: selectedSizeKey,
        pxPerCm: calPxPerCm,
        action: 'local_photo_loaded',
      });
    };
    probe.onerror = () => {
      try {
        URL.revokeObjectURL(nextUrl);
      } catch {
        // Ignore
      }
      objectUrlRef.current = null;
      setUploadError('Không thể đọc ảnh này trong trình duyệt. Vui lòng thử ảnh khác.');
    };
    probe.src = nextUrl;
  };

  const handleClearUserPhoto = () => {
    if (objectUrlRef.current) {
      try {
        URL.revokeObjectURL(objectUrlRef.current);
      } catch {
        // Ignore revoke errors
      }
      objectUrlRef.current = null;
    }
    setUserPhotoObjectUrl(null);
    setUsingSampleWallForCalibration(false);
    setUploadError(null);
  };

  const handleTrySampleCalibrationWall = () => {
    if (objectUrlRef.current) {
      try {
        URL.revokeObjectURL(objectUrlRef.current);
      } catch {
        // Ignore
      }
      objectUrlRef.current = null;
    }
    setUserPhotoObjectUrl(null);
    setUsingSampleWallForCalibration(true);
    setUploadError(null);
    setActiveMode('user_wall_photo');
    setShowRuler(true);
    // Align handles roughly along the 220cm sofa / 180cm center segment in the sample wall
    const nextA: CalibrationPoint = { nx: 0.14, ny: 0.72 };
    const nextB: CalibrationPoint = { nx: 0.86, ny: 0.72 };
    setPointA(nextA);
    setPointB(nextB);
    setReferenceCm(200);
    setCustomCmInput('200');
    setActivePresetId('door');
    setCenterPosNatPx({
      x: sampleWallRoom.width_px * 0.5,
      y: sampleWallRoom.height_px * 0.41,
    });
    const calPxPerCm = computeCalibratedPxPerCm(
      nextA,
      nextB,
      sampleWallRoom.width_px,
      sampleWallRoom.height_px,
      200
    );
    emitVisualizerEvent({
      mode: 'user_wall_photo',
      artworkSlug: selectedArtwork.slug,
      roomId: 'custom_user_wall',
      sizeKey: selectedSizeKey,
      pxPerCm: calPxPerCm,
      action: 'sample_wall_calibration_started',
    });
  };

  const handleSelectReferencePreset = (presetId: string, cm: number) => {
    setActivePresetId(presetId);
    setReferenceCm(cm);
    setCustomCmInput(String(cm));
    const calPxPerCm = computeCalibratedPxPerCm(
      pointA,
      pointB,
      activeNaturalBg.width,
      activeNaturalBg.height,
      cm
    );
    emitVisualizerEvent({
      mode: 'user_wall_photo',
      artworkSlug: selectedArtwork.slug,
      roomId: 'custom_user_wall',
      sizeKey: selectedSizeKey,
      pxPerCm: calPxPerCm,
      action: 'ruler_preset_selected',
    });
  };

  const handleCustomCmChange = (raw: string) => {
    setCustomCmInput(raw);
    setActivePresetId('custom');
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 5 && parsed <= 500) {
      setReferenceCm(parsed);
    }
  };

  const handleCommitCustomCm = () => {
    const parsed = Number(customCmInput);
    const clamped = Number.isFinite(parsed)
      ? Math.min(Math.max(parsed, 5), 500)
      : 180;
    setReferenceCm(clamped);
    setCustomCmInput(String(clamped));
    const calPxPerCm = computeCalibratedPxPerCm(
      pointA,
      pointB,
      activeNaturalBg.width,
      activeNaturalBg.height,
      clamped
    );
    emitVisualizerEvent({
      mode: 'user_wall_photo',
      artworkSlug: selectedArtwork.slug,
      roomId: 'custom_user_wall',
      sizeKey: selectedSizeKey,
      pxPerCm: calPxPerCm,
      action: 'ruler_custom_cm_updated',
    });
  };

  // Artwork pointer dragging
  const handleArtworkPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!stageRef.current || !activeBgSrc) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);

    const rect = stageRef.current.getBoundingClientRect();
    const scale = activeNaturalBg.width / Math.max(rect.width, 1);
    const pointerNatX = (event.clientX - rect.left) * scale;
    const pointerNatY = (event.clientY - rect.top) * scale;

    dragOffsetNatRef.current = {
      dx: centerPosNatPx.x - pointerNatX,
      dy: centerPosNatPx.y - pointerNatY,
    };
    setIsDraggingArtwork(true);
  };

  const handleArtworkPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingArtwork || !stageRef.current) return;
    event.stopPropagation();
    const rect = stageRef.current.getBoundingClientRect();
    const scale = activeNaturalBg.width / Math.max(rect.width, 1);
    const pointerNatX = (event.clientX - rect.left) * scale;
    const pointerNatY = (event.clientY - rect.top) * scale;

    const artNatW = activeDimensions.outerWidthCm * activePxPerCm;
    const artNatH = activeDimensions.outerHeightCm * activePxPerCm;
    const clamped = clampCenterInNaturalPx(
      pointerNatX + dragOffsetNatRef.current.dx,
      pointerNatY + dragOffsetNatRef.current.dy,
      activeNaturalBg.width,
      activeNaturalBg.height,
      artNatW,
      artNatH
    );
    setCenterPosNatPx(clamped);
  };

  const handleArtworkPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingArtwork) return;
    event.stopPropagation();
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore
    }
    setIsDraggingArtwork(false);
    emitVisualizerEvent({
      mode: activeMode,
      artworkSlug: selectedArtwork.slug,
      roomId: activeMode === 'preset_wall' ? selectedRoom.bg_id : 'custom_user_wall',
      sizeKey: selectedSizeKey,
      pxPerCm: activePxPerCm,
      action: 'artwork_repositioned',
    });
  };

  const isTabletopPreset =
    activeMode === 'preset_wall' && selectedRoom.hang_zone.mode === 'tabletop_rest';

  const centerLeftPct = (centerPosNatPx.x / activeNaturalBg.width) * 100;
  const centerTopPct = (centerPosNatPx.y / activeNaturalBg.height) * 100;

  const configuratorUrl = `/configure?artwork=${encodeURIComponent(
    selectedArtwork.slug
  )}&size=${encodeURIComponent(
    activeDimensions.sizeCodeForConfig
  )}&visualizer_mode=${encodeURIComponent(activeMode)}`;

  const currentRulerPxDistance = distanceInNaturalImagePx(
    pointA,
    pointB,
    activeNaturalBg.width,
    activeNaturalBg.height
  );

  const showTabletopHint =
    activeMode === 'preset_wall' &&
    selectedArtwork.display_group === 'tabletop_box' &&
    selectedRoom.hang_zone.mode !== 'tabletop_rest';

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:py-10">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-cloudBorder pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sealVermilion/35 bg-sealVermilion/10 px-3 py-1 text-[11px] font-semibold text-crimsonAccent">
              <Sparkles className="h-3.5 w-3.5" />
              22/24 tác phẩm tách nền chuẩn tỷ lệ thực
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/25 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Chọn ảnh tường cục bộ · Ảnh không rời trình duyệt
            </span>
          </div>
          <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Ướm thử trên tường — Phòng tranh tỷ lệ thật
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink/75">
            Đặt tranh thư pháp lên <strong>{MANIFEST.total_rooms} không gian mẫu đã căn tỷ lệ</strong> hoặc chọn ảnh
            tường cục bộ (ảnh không rời trình duyệt) và kéo <strong>thanh căn tỷ lệ 2 giây kiểu Apple</strong>{' '}
            để kiểm chứng kích thước phủ bì thật trước khi đặt khung.
          </p>
        </div>

        {/* Live telemetry shortcut */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openInspector}
            className="inline-flex items-center gap-2 rounded-xl border border-cloudBorder bg-white px-3.5 py-2 text-xs font-semibold text-ink shadow-sm transition hover:border-ink/40 hover:bg-ricePaper"
          >
            <Activity className="h-4 w-4 text-sealVermilion" />
            <span>Mở Live Event Inspector</span>
            <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-[10px] text-ricePaper">
              {funnelCounts.room_visualizer_used}
            </span>
          </button>
        </div>
      </header>

      {/* Policy 1A Fallback Notice when user visits ?artwork=img_2658 or img_2665 */}
      {policyNoticeSlug && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-400/70 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div className="flex-1">
            <p className="font-semibold">
              Lưu ý trưng bày: Mẫu{' '}
              <span className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-xs">
                {policyNoticeSlug}
              </span>{' '}
              (hộp gỗ & chú tiểu để bàn) không đưa vào Room Visualizer 2D.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-900/90">
              Phòng tranh chỉ sử dụng{' '}
              <strong>22/24 tác phẩm treo tường tách nền chuẩn tỷ lệ</strong> để tránh sai lệch
              phối cảnh 3D của tượng chú tiểu. Hệ thống đã tự động chuyển về tác phẩm hợp lệ đầu
              tiên:{' '}
              <strong>{selectedArtwork.display_title}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPolicyNoticeSlug(null)}
            className="rounded-lg border border-amber-300 bg-white/80 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-white"
          >
            Đã hiểu
          </button>
        </div>
      )}

      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Chế độ ướm thử tranh"
          className="inline-flex rounded-2xl border border-cloudBorder bg-white/90 p-1 shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'preset_wall'}
            onClick={() => handleSelectMode('preset_wall')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              activeMode === 'preset_wall'
                ? 'bg-ink text-ricePaper shadow-sm'
                : 'text-ink/75 hover:bg-ricePaper hover:text-ink'
            }`}
          >
            {MANIFEST.total_rooms} Không gian mẫu đã căn tỷ lệ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'user_wall_photo'}
            onClick={() => handleSelectMode('user_wall_photo')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              activeMode === 'user_wall_photo'
                ? 'bg-sealVermilion text-ricePaper shadow-sm'
                : 'text-ink/75 hover:bg-ricePaper hover:text-ink'
            }`}
          >
            Chọn ảnh tường cục bộ (ảnh không rời trình duyệt)
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-ink/70">
          <span className="rounded-full border border-cloudBorder bg-white/80 px-2.5 py-1 font-mono">
            visualizer_mode: <strong className="text-ink">{activeMode}</strong>
          </span>
          <span className="hidden rounded-full border border-cloudBorder bg-white/80 px-2.5 py-1 font-mono sm:inline">
            px_per_cm: <strong className="text-ink">{activePxPerCm.toFixed(2)}</strong>
          </span>
        </div>
      </div>

      {/* Main Split Workspace: Stage (left 8 cols) + Controls (right 4 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT: Interactive 2D Stage + On-Canvas Controls */}
        <div className="space-y-4 lg:col-span-8">
          {/* Interactive Canvas Container */}
          <div className="overflow-hidden rounded-2xl border border-cloudBorder bg-white p-2 shadow-sm sm:p-3">
            {activeBgSrc ? (
              <div
                ref={stageRef}
                className="relative w-full overflow-hidden rounded-xl bg-ink/10 select-none"
                style={{
                  aspectRatio: `${activeNaturalBg.width} / ${activeNaturalBg.height}`,
                }}
              >
                {/* Background Room or Local User Wall Photo */}
                <img
                  src={activeBgSrc}
                  alt={
                    activeMode === 'preset_wall'
                      ? selectedRoom.name
                      : userPhotoObjectUrl
                        ? 'Ảnh tường cục bộ của bạn trong trình duyệt'
                        : 'Ảnh tường mẫu để thử thanh căn tỷ lệ 2 giây'
                  }
                  draggable={false}
                  className="h-full w-full object-cover"
                />

                {/* Top-left floating scale badge */}
                <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-ink/80 px-2.5 py-1 text-[10px] font-medium text-ricePaper backdrop-blur-sm sm:text-xs">
                    {activeMode === 'preset_wall'
                      ? `${selectedRoom.name} • ${selectedRoom.px_per_cm.toFixed(2)} px/cm`
                      : userPhotoObjectUrl
                        ? `Ảnh tường trong RAM • ${activePxPerCm.toFixed(2)} px/cm`
                        : `Tường mẫu demo • ${activePxPerCm.toFixed(2)} px/cm`}
                  </span>
                  {isTabletopPreset && (
                    <span className="rounded-full bg-amber-900/85 px-2.5 py-1 text-[10px] font-medium text-amber-100 backdrop-blur-sm sm:text-xs">
                      Mép đáy tựa mặt bàn
                    </span>
                  )}
                </div>

                {/* Top-right floating drag hint */}
                <div className="pointer-events-none absolute right-3 top-3 z-10 hidden items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-medium text-ink shadow-sm backdrop-blur-sm sm:inline-flex">
                  <Move className="h-3.5 w-3.5 text-sealVermilion" />
                  Kéo thả tranh trực tiếp
                </div>

                {/* Oversize notice when user calibrates extremely zoomed-in */}
                {isOversizedOnStage && (
                  <div className="pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-400 bg-amber-950/90 px-3 py-1 text-[11px] font-medium text-amber-100 shadow-lg">
                    Tranh lớn hơn khung hình hiện tại — thử chọn Size nhỏ hơn hoặc kéo thanh A–B dài hơn.
                  </div>
                )}

                {/* Draggable True-Scale Calligraphy Artwork */}
                <div
                  role="img"
                  aria-label={`${selectedArtwork.display_title} - ${formatCm(
                    activeDimensions.outerWidthCm
                  )}x${formatCm(activeDimensions.outerHeightCm)} cm phủ bì`}
                  onPointerDown={handleArtworkPointerDown}
                  onPointerMove={handleArtworkPointerMove}
                  onPointerUp={handleArtworkPointerUp}
                  onPointerCancel={handleArtworkPointerUp}
                  className={`group absolute z-10 flex -translate-x-1/2 -translate-y-1/2 touch-none justify-center transition-shadow ${
                    isTabletopPreset ? 'items-end' : 'items-center'
                  } ${
                    isDraggingArtwork
                      ? 'cursor-grabbing'
                      : 'cursor-grab'
                  }`}
                  style={{
                    left: `${centerLeftPct}%`,
                    top: `${centerTopPct}%`,
                    width: `${artworkRenderWidthPx}px`,
                    height: `${artworkRenderHeightPx}px`,
                  }}
                >
                  {/* Realistic tabletop contact shadow when resting on desk surface */}
                  {isTabletopPreset && (
                    <div
                      className="pointer-events-none absolute -bottom-1 left-1/2 h-2.5 w-[92%] -translate-x-1/2 rounded-full bg-ink/45 blur-[4px]"
                      aria-hidden="true"
                    />
                  )}
                  <img
                    src={resolveAssetUrl(selectedArtwork.cutout_webp)}
                    alt={selectedArtwork.display_title}
                    draggable={false}
                    className={`pointer-events-none max-h-full max-w-full object-contain transition-[filter] ${
                      isTabletopPreset
                        ? 'drop-shadow-[0_10px_14px_rgba(24,26,31,0.34)]'
                        : isDraggingArtwork
                          ? 'drop-shadow-[0_22px_28px_rgba(24,26,31,0.42)]'
                          : 'drop-shadow-[0_14px_18px_rgba(24,26,31,0.34)]'
                    }`}
                  />
                  {/* Subtle active hover/drag outline */}
                  <div
                    className={`pointer-events-none absolute inset-0 rounded-sm border transition-opacity ${
                      isDraggingArtwork
                        ? 'border-sealVermilion/80 opacity-100 ring-1 ring-sealVermilion/30'
                        : 'border-dashed border-ink/40 opacity-0 group-hover:opacity-100'
                    }`}
                  />
                </div>

                {/* 2-Second Apple-Style Calibration Ruler Overlay (user_wall_photo mode) */}
                {activeMode === 'user_wall_photo' && (
                  <CalibrationRulerOverlay
                    stageRef={stageRef}
                    pointA={pointA}
                    pointB={pointB}
                    naturalWidthPx={activeNaturalBg.width}
                    naturalHeightPx={activeNaturalBg.height}
                    referenceCm={referenceCm}
                    pxPerCm={activePxPerCm}
                    visible={showRuler}
                    onChangePoints={(a, b) => {
                      setPointA(a);
                      setPointB(b);
                    }}
                    onCommitPoints={(finalA, finalB) => {
                      const calPxPerCm = computeCalibratedPxPerCm(
                        finalA,
                        finalB,
                        activeNaturalBg.width,
                        activeNaturalBg.height,
                        referenceCm
                      );
                      emitVisualizerEvent({
                        mode: 'user_wall_photo',
                        artworkSlug: selectedArtwork.slug,
                        roomId: 'custom_user_wall',
                        sizeKey: selectedSizeKey,
                        pxPerCm: calPxPerCm,
                        action: 'ruler_dragged',
                      });
                    }}
                  />
                )}
              </div>
            ) : (
              /* Empty dropzone state in user_wall_photo mode */
              <div className="flex min-h-[380px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-cloudBorder bg-ricePaper/70 px-6 py-12 text-center sm:min-h-[460px]">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sealVermilion/10 text-sealVermilion">
                  <ImagePlus className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-serif text-2xl font-semibold text-ink">
                  Chọn ảnh tường cục bộ để ướm thử theo tỷ lệ thật
                </h3>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-ink/70 sm:text-sm">
                  Ảnh được mở cục bộ bằng <code className="rounded bg-white px-1 py-0.5 text-[11px]">URL.createObjectURL()</code>{' '}
                  ngay trong bộ nhớ trình duyệt. <strong>Ảnh không rời trình duyệt</strong> và không ghi tên
                  tệp vào telemetry.
                </p>

                {uploadError && (
                  <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
                    {uploadError}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-ricePaper shadow-sm transition hover:bg-ink/90 sm:text-sm"
                  >
                    <Upload className="h-4 w-4" />
                    Chọn ảnh tường từ thiết bị
                  </button>
                  <button
                    type="button"
                    onClick={handleTrySampleCalibrationWall}
                    className="inline-flex items-center gap-2 rounded-xl border border-sealVermilion/50 bg-white px-4 py-2.5 text-xs font-semibold text-crimsonAccent shadow-sm transition hover:bg-sealVermilion/5 sm:text-sm"
                  >
                    <Ruler className="h-4 w-4" />
                    Thử thanh căn tỷ lệ 2 giây trên ảnh tường mẫu
                  </button>
                </div>
              </div>
            )}

            {/* Hidden local file input shared by empty state and control panel */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUserFileChange}
              className="hidden"
              aria-label="Chọn ảnh tường từ máy tính hoặc điện thoại"
            />

            {/* Tabletop hint chip if a tabletop artwork is placed on a wide wall */}
            {showTabletopHint && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-amber-50/80 px-3 py-2 text-xs text-amber-950">
                <span>
                  Mẫu này thuộc nhóm <strong>khung để bàn</strong>. Bạn vẫn có thể kéo thử trên tường
                  hoặc chuyển nhanh sang mặt bàn đã căn tỷ lệ.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const deskRoom = ROOMS.find(
                      (r) =>
                        r.hang_zone.mode === 'tabletop_rest' &&
                        r.tone === galleryTone
                    ) ?? ROOMS.find((r) => r.hang_zone.mode === 'tabletop_rest');
                    if (deskRoom) handleSelectRoom(deskRoom);
                  }}
                  className="shrink-0 rounded-lg bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-amber-50 hover:bg-amber-800"
                >
                  Đặt thử trên mặt bàn
                </button>
              </div>
            )}

            {/* On-Canvas Size Switcher & Live Dimension Badges */}
            <div className="mt-3 flex flex-col gap-3 rounded-xl border border-cloudBorder bg-ricePaper/70 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-ink/60">
                  Đổi cỡ nhanh:
                </span>
                {VISUALIZER_SIZE_OPTIONS.map((opt) => {
                  const isActive = effectiveSizeKey === opt.key;
                  const isLockedOption = sizeLocked && opt.key !== 'ORIGINAL';
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={isLockedOption}
                      title={
                        isLockedOption
                          ? 'Trục bồi lụa cố định khổ dọc 30×80 cm'
                          : undefined
                      }
                      onClick={() => handleSelectSize(opt.key)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        isActive
                          ? 'bg-sealVermilion text-ricePaper shadow-sm'
                          : isLockedOption
                            ? 'cursor-not-allowed border border-cloudBorder/60 bg-ricePaper/50 text-ink/35'
                            : 'border border-cloudBorder bg-white text-ink/80 hover:border-ink/40'
                      }`}
                    >
                      {opt.key === 'ORIGINAL'
                        ? sizeLocked
                          ? 'Chuẩn 30×80'
                          : 'Kích thước thật'
                        : opt.label}
                    </button>
                  );
                })}
                {sizeLocked && (
                  <span className="ml-1 text-[11px] font-medium text-amber-800">
                    Trục bồi lụa cố định 30×80 cm
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => resetToStandardPosition()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-cloudBorder bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-ink/40 hover:bg-ricePaper"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Đặt lại vị trí chuẩn
              </button>
            </div>

            {/* Live Dimension Badges + Dimension Rule Notice */}
            <div className="mt-3 rounded-xl border border-cloudBorder bg-white p-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cloudBorder bg-ricePaper px-3 py-1 font-medium text-ink">
                  Lọt lòng:{' '}
                  <strong className="font-mono">
                    {formatCm(activeDimensions.innerWidthCm)}×
                    {formatCm(activeDimensions.innerHeightCm)} cm
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sealVermilion/35 bg-sealVermilion/10 px-3 py-1 font-medium text-crimsonAccent">
                  Phủ bì treo tường:{' '}
                  <strong className="font-mono">
                    {formatCm(activeDimensions.outerWidthCm)}×
                    {formatCm(activeDimensions.outerHeightCm)} cm
                  </strong>
                </span>
                {activeDimensions.orientedFromVertical && (
                  <span className="rounded-full bg-ink/5 px-2.5 py-1 text-[11px] text-ink/70">
                    Tự xoay ngang theo hướng tác phẩm
                  </span>
                )}
              </div>
              <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-ink/75">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sealVermilion" />
                <span>{BRAND_PUBLIC_CONFIG.dimensionRuleNote}</span>
              </p>
            </div>
          </div>

          {/* 22/24 Artwork Cutout Strip */}
          <ArtworkStripPanel
            artworks={ELIGIBLE_ARTWORKS}
            selectedSlug={selectedArtwork.slug}
            onSelectArtwork={handleSelectArtwork}
          />
        </div>

        {/* RIGHT: Mode-Specific Panel + Selected Artwork Summary + Deep-Link CTA */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Selected Artwork & Deep-link CTA Card */}
          <div className="rounded-2xl border border-cloudBorder bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/55">
                  Đang ướm thử
                </p>
                <h2 className="mt-0.5 font-serif text-2xl font-semibold leading-tight text-ink">
                  {selectedArtwork.display_title}
                </h2>
              </div>
              <span className="shrink-0 rounded-full border border-cloudBorder bg-ricePaper px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink/75">
                {selectedArtwork.orientation === 'horizontal' ? 'Khổ ngang' : 'Khổ đứng'}
              </span>
            </div>

            {selectedArtwork.sub_text_meaning && (
              <p className="mt-2 border-l-2 border-sealVermilion/50 pl-2.5 text-xs italic leading-relaxed text-ink/70">
                “{selectedArtwork.sub_text_meaning}”
              </p>
            )}

            <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-cloudBorder bg-ricePaper/60 p-2.5 text-xs">
              <div>
                <dt className="text-ink/55">Giá niêm yết gốc</dt>
                <dd className="mt-0.5 font-semibold text-crimsonAccent">
                  {formatVnd(selectedArtwork.selling_price_vnd)}
                </dd>
              </div>
              <div>
                <dt className="text-ink/55">Đang xem cỡ</dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {selectedSizeKey === 'ORIGINAL'
                    ? `Gốc (${selectedArtwork.size_code})`
                    : `Size ${selectedSizeKey}`}
                </dd>
              </div>
              <div>
                <dt className="text-ink/55">Tỷ lệ khung hình</dt>
                <dd className="mt-0.5 font-mono font-semibold text-ink">
                  {activePxPerCm.toFixed(2)} px/cm
                </dd>
              </div>
              <div>
                <dt className="text-ink/55">Lần dùng Visualizer</dt>
                <dd className="mt-0.5 font-mono font-semibold text-ink">
                  {funnelCounts.room_visualizer_used} ({lastVisualizerMode})
                </dd>
              </div>
            </dl>

            <div className="mt-4 space-y-2">
              <Link
                to={configuratorUrl}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sealVermilion px-4 py-3 text-center text-sm font-semibold text-ricePaper shadow-sm transition hover:bg-crimsonAccent"
              >
                <span>Đặt bức tranh này / Tùy chỉnh tiếp trong Configurator</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
              <button
                type="button"
                onClick={openInspector}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-cloudBorder bg-ricePaper/70 px-4 py-2 text-xs font-semibold text-ink transition hover:border-ink/40 hover:bg-ricePaper"
              >
                <Activity className="h-3.5 w-3.5 text-sealVermilion" />
                <span>
                  Kiểm chứng sự kiện{' '}
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">
                    room_visualizer_used
                  </code>
                </span>
              </button>
            </div>
          </div>

          {/* Conditional Right Panel: Preset Rooms vs 2-Second Calibration Controls */}
          {activeMode === 'preset_wall' ? (
            <RoomPickerPanel
              rooms={compatibleRooms}
              totalRooms={MANIFEST.total_rooms}
              selectedRoomId={selectedRoom.bg_id}
              galleryTone={galleryTone}
              onSelectRoom={handleSelectRoom}
              onChangeTone={setGalleryTone}
            />
          ) : (
            <div className="rounded-2xl border border-cloudBorder bg-white/90 p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ruler className="h-4 w-4 text-sealVermilion" />
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    Thanh căn tỷ lệ 2 giây
                  </h2>
                </div>
                {hasCustomWallBackground && (
                  <button
                    type="button"
                    onClick={() => setShowRuler((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cloudBorder bg-ricePaper px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-ink/40"
                  >
                    {showRuler ? (
                      <>
                        <EyeOff className="h-3 w-3" />
                        Ẩn thanh đo
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" />
                        Hiện thanh đo
                      </>
                    )}
                  </button>
                )}
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-ink/70">
                Bước 1: Chọn ảnh tường nhà bạn (hoặc tường mẫu). Bước 2: Kéo 2 điểm{' '}
                <strong className="text-crimsonAccent">A</strong> và{' '}
                <strong className="text-crimsonAccent">B</strong> dọc theo một vật đã biết kích
                thước. Bước 3: Chọn mốc cm bên dưới.
              </p>

              {/* Upload / Sample / Clear actions */}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-semibold text-ricePaper transition hover:bg-ink/90"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {userPhotoObjectUrl ? 'Đổi ảnh tường' : 'Chọn ảnh tường cục bộ'}
                </button>
                <button
                  type="button"
                  onClick={handleTrySampleCalibrationWall}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sealVermilion/40 bg-sealVermilion/5 px-3 py-2 text-xs font-semibold text-crimsonAccent transition hover:bg-sealVermilion/10"
                >
                  Tường mẫu
                </button>
                {(userPhotoObjectUrl || usingSampleWallForCalibration) && (
                  <button
                    type="button"
                    onClick={handleClearUserPhoto}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                    title="Giải phóng ảnh tường khỏi RAM trình duyệt"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa ảnh tường của tôi
                  </button>
                )}
              </div>

              {uploadError && (
                <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                  {uploadError}
                </p>
              )}

              {/* Quick-select reference chips */}
              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/60">
                  Mốc tham chiếu nhanh
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {CALIBRATION_PRESETS.map((preset) => {
                    const isSelected = activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          handleSelectReferencePreset(preset.id, preset.cm)
                        }
                        title={preset.hint}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                          isSelected
                            ? 'border-sealVermilion bg-sealVermilion/10 text-crimsonAccent ring-1 ring-sealVermilion/30'
                            : 'border-cloudBorder bg-ricePaper/60 text-ink hover:border-ink/40'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setActivePresetId('custom')}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                      activePresetId === 'custom'
                        ? 'border-sealVermilion bg-sealVermilion/10 text-crimsonAccent ring-1 ring-sealVermilion/30'
                        : 'border-cloudBorder bg-ricePaper/60 text-ink hover:border-ink/40'
                    }`}
                  >
                    Tùy chỉnh (cm)
                  </button>
                </div>

                {/* Custom cm numeric input */}
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-cloudBorder bg-ricePaper/60 p-2.5">
                  <label
                    htmlFor="custom-ref-cm"
                    className="shrink-0 text-xs font-medium text-ink/80"
                  >
                    Chiều dài thật (5–500 cm):
                  </label>
                  <input
                    id="custom-ref-cm"
                    type="number"
                    min={5}
                    max={500}
                    step={1}
                    value={customCmInput}
                    onChange={(e) => handleCustomCmChange(e.target.value)}
                    onBlur={handleCommitCustomCm}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCommitCustomCm();
                    }}
                    className="w-full rounded-lg border border-cloudBorder bg-white px-2.5 py-1.5 text-right font-mono text-xs font-semibold text-ink focus:border-sealVermilion focus:outline-none"
                  />
                  <span className="shrink-0 text-xs font-semibold text-ink/70">cm</span>
                </div>
              </div>

              {/* Live Formula Breakdown */}
              <div className="mt-4 rounded-xl border border-cloudBorder bg-ink p-3 text-ricePaper">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-parchment">
                  Công thức tỷ lệ trực tiếp
                </p>
                <p className="mt-1 font-mono text-xs leading-relaxed">
                  px_per_cm = {Math.round(currentRulerPxDistance)} px /{' '}
                  {formatCm(referenceCm)} cm ={' '}
                  <strong className="text-parchment">
                    {activePxPerCm.toFixed(2)} px/cm
                  </strong>
                </p>
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ricePaper/75">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  100% xử lý cục bộ trong RAM trình duyệt.
                </p>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
