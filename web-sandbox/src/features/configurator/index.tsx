import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  Check,
  Info,
  Lock,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import manifestData from '../../data/web_assets_manifest.json';
import { BRAND_PUBLIC_CONFIG } from '../../data/brandPublicConfig';
import {
  calculatePricing,
  DOUBLE_FRAME_SURCHARGE_VND,
  formatVnd,
  SMALL_ITEMS_CATALOG,
} from '../../lib/pricing';
import { useEventBus } from '../../lib/eventBus';
import {
  createOrder,
  deleteRamPortrait,
  getRamPortrait,
  setRamPortrait,
} from '../../lib/storage';
import type {
  ArtworkItem,
  BlindboxBrief,
  DemoPersona,
  FrameColor,
  FrameStyle,
  InkColor,
  MaterialType,
  OccasionCategory,
  OrientationType,
  PaymentMethod,
  SandboxOrder,
  ServiceType,
  ShippingZone,
  SizeCode,
  VisualizerMode,
  WebAssetsManifest,
} from '../../types';
import { BlindboxSection } from './BlindboxSection';
import { CatalogPicker, type CatalogSelection } from './CatalogPicker';
import {
  CUSTOM_SIZE_OPTIONS,
  FRAME_COLOR_OPTIONS,
  FRAME_STYLE_OPTIONS,
  FRAMED_MATERIAL_OPTIONS,
  INK_COLOR_OPTIONS,
  OCCASION_OPTIONS,
  ORIENTATION_OPTIONS,
  SANDBOX_PROVINCES_EXTERNAL,
  SANDBOX_RECIPIENT_ALIASES,
  SERVICE_OPTIONS,
  SHIPPING_ZONE_OPTIONS,
} from './constants';
import { OrderConfirmation } from './OrderConfirmation';
import { OrderSummaryPanel } from './OrderSummaryPanel';

const manifest = manifestData as unknown as WebAssetsManifest;
const VALID_SERVICES: ReadonlySet<string> = new Set([
  'catalog',
  'custom_text',
  'blindbox_reading',
  'b2b_bulk',
]);
const VALID_SIZES: ReadonlySet<string> = new Set([
  'S',
  'M',
  'L',
  'XL',
  'LIEN_GIAY',
  'TRUC_BOI',
  'CUSTOM',
]);
const B2B_SIZE_OPTIONS: SizeCode[] = ['S', 'M', 'L', 'XL'];

function makeRamKey(): string {
  return `ram_sb_${Math.random().toString(36).slice(2, 10)}`;
}

function emptyBrief(): BlindboxBrief {
  return {
    recipient_Trait: '',
    life_wish: '',
    space_context: '',
    taboo_or_note: '',
  };
}

export function ConfiguratorPage() {
  const [searchParams] = useSearchParams();
  const { variants, lastVisualizerMode, track } = useEventBus();

  // Parse URL query pre-fill once on initial mount
  const initialArtwork = useMemo(() => {
    const slug = searchParams.get('artwork');
    if (slug) {
      const found = manifest.artworks.find((a) => a.slug === slug);
      if (found) return found;
    }
    return manifest.artworks[0];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const initialService: ServiceType = (() => {
    const raw = searchParams.get('service');
    if (raw && VALID_SERVICES.has(raw)) return raw as ServiceType;
    if (searchParams.get('artwork')) return 'catalog';
    return 'custom_text';
  })();

  const initialSize: SizeCode = (() => {
    const raw = searchParams.get('size');
    if (raw && VALID_SIZES.has(raw)) return raw as SizeCode;
    return 'L';
  })();

  const initialVisualizerMode: VisualizerMode = (() => {
    const raw = searchParams.get('visualizer_mode');
    if (raw === 'preset_wall' || raw === 'user_wall_photo') return raw;
    return lastVisualizerMode !== 'none' ? lastVisualizerMode : 'none';
  })();

  // Core state
  const [serviceType, setServiceType] = useState<ServiceType>(initialService);
  const [visualizerMode, setVisualizerMode] =
    useState<VisualizerMode>(initialVisualizerMode);

  // Catalog state
  const [catalogSelection, setCatalogSelection] = useState<CatalogSelection>({
    kind: 'artwork',
    artwork: initialArtwork,
  });

  // Custom / Blindbox / B2B config state
  const [sizeCode, setSizeCode] = useState<SizeCode>(
    initialService === 'b2b_bulk' && !B2B_SIZE_OPTIONS.includes(initialSize)
      ? 'M'
      : initialSize
  );
  const [customWidthCm, setCustomWidthCm] = useState<number>(60);
  const [customHeightCm, setCustomHeightCm] = useState<number>(40);
  const [material, setMaterial] = useState<MaterialType>(
    initialSize === 'LIEN_GIAY'
      ? 'lien_giay'
      : initialSize === 'TRUC_BOI'
        ? 'truc_boi_vai'
        : 'giay_bo_thuong'
  );
  const [frameStyle, setFrameStyle] = useState<FrameStyle>(
    initialSize === 'LIEN_GIAY' || initialSize === 'TRUC_BOI'
      ? 'unframed'
      : 'classic_ornate'
  );
  const [frameColor, setFrameColor] = useState<FrameColor>(
    initialSize === 'LIEN_GIAY' || initialSize === 'TRUC_BOI' ? 'none' : 'vang'
  );
  const [orientation, setOrientation] = useState<OrientationType>('vertical');
  const [inkColor, setInkColor] = useState<InkColor>('default_red_main_black_sub');
  const [calligraphyText, setCalligraphyText] = useState<string>('Tâm An');
  const [dedicationNote, setDedicationNote] = useState<string>(
    'Tâm bình thế giới bình'
  );
  const [occasionCategory, setOccasionCategory] =
    useState<OccasionCategory>('tan_gia');
  const [quantity, setQuantity] = useState<number>(
    initialService === 'b2b_bulk' ? 25 : 1
  );
  const [b2bBrief, setB2bBrief] = useState<string>(
    'Bộ quà tặng tri ân đối tác cuối năm kèm khắc logo sự kiện trên khung gỗ.'
  );

  // Blind-box state — consent MUST default to unchecked (false)!
  const [blindboxBrief, setBlindboxBrief] = useState<BlindboxBrief>(emptyBrief);
  const [consentChecked, setConsentChecked] = useState<boolean>(false);
  const [consentTimestamp, setConsentTimestamp] = useState<string | null>(null);
  const [ramPortraitKey, setRamPortraitKey] = useState<string>(() => makeRamKey());
  const [ramPortraitPreviewUrl, setRamPortraitPreviewUrl] = useState<string | null>(
    null
  );
  const [ramPortraitSourceLabel, setRamPortraitSourceLabel] = useState<
    string | null
  >(null);

  // Shipping & Payment & Zero-PII Alias state
  const [shippingZone, setShippingZone] = useState<ShippingZone>('hcm_internal');
  const [externalProvince, setExternalProvince] = useState<string>(
    SANDBOX_PROVINCES_EXTERNAL[0]
  );
  const [recipientAlias, setRecipientAlias] = useState<string>(
    SANDBOX_RECIPIENT_ALIASES[0].id
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialService === 'b2b_bulk' ? 'b2b_invoice_transfer' : 'prepaid_100'
  );

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<SandboxOrder | null>(null);

  // Track begin_checkout when checkout section becomes visible
  const checkoutSectionRef = useRef<HTMLElement | null>(null);
  const beginCheckoutFiredRef = useRef<boolean>(false);

  // Keep visualizerMode synced if user updated it earlier
  useEffect(() => {
    const raw = searchParams.get('visualizer_mode');
    if (raw === 'preset_wall' || raw === 'user_wall_photo') {
      setVisualizerMode(raw);
    } else if (lastVisualizerMode !== 'none' && visualizerMode === 'none') {
      setVisualizerMode(lastVisualizerMode);
    }
  }, [searchParams, lastVisualizerMode, visualizerMode]);

  // Re-sync if URL query changes after mount (e.g., navigation from Catalog/Visualizer)
  useEffect(() => {
    const qService = searchParams.get('service');
    const qArtwork = searchParams.get('artwork');
    const qSize = searchParams.get('size');
    if (qService && VALID_SERVICES.has(qService)) {
      const next = qService as ServiceType;
      setServiceType(next);
      if (next === 'b2b_bulk') {
        setPaymentMethod('b2b_invoice_transfer');
        setQuantity((prev) => (prev < 10 ? 25 : prev));
        setSizeCode((prev) => (B2B_SIZE_OPTIONS.includes(prev) ? prev : 'M'));
      }
    }
    if (qArtwork) {
      const found = manifest.artworks.find((a) => a.slug === qArtwork);
      if (found) {
        setCatalogSelection({ kind: 'artwork', artwork: found });
        if (!qService) {
          setServiceType('catalog');
        }
      }
    }
    if (qSize && VALID_SIZES.has(qSize)) {
      applySizeRules(qSize as SizeCode, false);
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track begin_checkout on entering checkout section
  useEffect(() => {
    if (createdOrder) return;
    const node = checkoutSectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !beginCheckoutFiredRef.current) {
          beginCheckoutFiredRef.current = true;
          track('begin_checkout', {
            service_type: serviceType,
            product_id:
              serviceType === 'catalog' && catalogSelection.kind === 'artwork'
                ? catalogSelection.artwork.slug
                : serviceType === 'catalog' && catalogSelection.kind === 'small_item'
                  ? catalogSelection.key
                  : null,
            visualizer_mode:
              visualizerMode === 'none' ? null : visualizerMode,
            experiment_id: 'exp_prepaid_freeship_copy_v1',
            properties: {
              shipping_zone: shippingZone,
              payment_method: paymentMethod,
              size_code: sizeCode,
              quantity,
            },
          });
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [
    createdOrder,
    serviceType,
    catalogSelection,
    visualizerMode,
    shippingZone,
    paymentMethod,
    sizeCode,
    quantity,
    track,
  ]);

  const activeVariant = variants.exp_prepaid_freeship_copy_v1;
  const isUnframedSize = sizeCode === 'LIEN_GIAY' || sizeCode === 'TRUC_BOI';

  const applySizeRules = (nextSize: SizeCode, emitStep = true) => {
    setSizeCode(nextSize);
    if (nextSize === 'LIEN_GIAY') {
      setMaterial('lien_giay');
      setFrameStyle('unframed');
      setFrameColor('none');
    } else if (nextSize === 'TRUC_BOI') {
      setMaterial('truc_boi_vai');
      setFrameStyle('unframed');
      setFrameColor('none');
    } else {
      setMaterial((prev) =>
        prev === 'lien_giay' || prev === 'truc_boi_vai' || prev === 'go_chu_tieu' || prev === 'da'
          ? 'giay_bo_thuong'
          : prev
      );
      setFrameStyle((prev) => (prev === 'unframed' ? 'classic_ornate' : prev));
      setFrameColor((prev) => (prev === 'none' ? 'vang' : prev));
    }
    if (emitStep) {
      track('configurator_step', {
        service_type: serviceType,
        visualizer_mode: visualizerMode === 'none' ? null : visualizerMode,
        properties: { step: 'size_selected', size_code: nextSize },
      });
    }
  };

  const handleServiceChange = (nextService: ServiceType) => {
    setServiceType(nextService);
    setSubmitError(null);
    if (nextService === 'b2b_bulk') {
      setPaymentMethod('b2b_invoice_transfer');
      if (quantity < 10) setQuantity(25);
      if (!B2B_SIZE_OPTIONS.includes(sizeCode)) applySizeRules('M', false);
      setOccasionCategory('su_kien_b2b');
      track('cta_b2b_consult_click', {
        service_type: 'b2b_bulk',
        properties: { trigger: 'service_tab_select' },
      });
    } else {
      if (paymentMethod === 'b2b_invoice_transfer') {
        setPaymentMethod('prepaid_100');
      }
      if (nextService === 'custom_text' || nextService === 'blindbox_reading') {
        if (quantity > 10) setQuantity(1);
      }
    }
    track('configurator_step', {
      service_type: nextService,
      visualizer_mode: visualizerMode === 'none' ? null : visualizerMode,
      properties: { step: 'service_selected', service_type: nextService },
    });
  };

  const handleCatalogSelect = (next: CatalogSelection) => {
    setCatalogSelection(next);
    setSubmitError(null);
    track('configurator_step', {
      service_type: 'catalog',
      product_id: next.kind === 'artwork' ? next.artwork.slug : next.key,
      visualizer_mode: visualizerMode === 'none' ? null : visualizerMode,
      properties: {
        step: 'catalog_item_selected',
        item_kind: next.kind,
        item_id: next.kind === 'artwork' ? next.artwork.slug : next.key,
      },
    });
  };

  const handleSelectPersona = (persona: DemoPersona) => {
    setBlindboxBrief({ ...persona.brief });
    setRamPortrait(ramPortraitKey, persona.avatarSvgDataUri);
    setRamPortraitPreviewUrl(getRamPortrait(ramPortraitKey));
    setRamPortraitSourceLabel(`${persona.label} (SVG inline trong RAM)`);
    track('configurator_step', {
      service_type: 'blindbox_reading',
      visualizer_mode: visualizerMode === 'none' ? null : visualizerMode,
      properties: { step: 'demo_persona_applied', persona_id: persona.id },
    });
  };

  const handleConsentChange = (checked: boolean) => {
    setConsentChecked(checked);
    const ts = checked ? new Date().toISOString() : null;
    setConsentTimestamp(ts);
    track('configurator_step', {
      service_type: 'blindbox_reading',
      properties: { step: 'consent_toggled', consent_granted: checked },
    });
  };

  const handleLocalFileSelected = (file: File) => {
    if (!consentChecked) return;
    const objectUrl = URL.createObjectURL(file);
    setRamPortrait(ramPortraitKey, objectUrl);
    setRamPortraitPreviewUrl(getRamPortrait(ramPortraitKey));
    setRamPortraitSourceLabel(`${file.name} (${Math.round(file.size / 1024)} KB • RAM)`);
    track('configurator_step', {
      service_type: 'blindbox_reading',
      properties: { step: 'local_portrait_loaded_ram', storage_scope: 'ram_only' },
    });
  };

  const handleDeletePortrait = (orderCode?: string) => {
    deleteRamPortrait(ramPortraitKey, orderCode ? {
      orderCode,
      cleanupLayer: 'manual_erasure_request',
    } : undefined);
    setRamPortraitPreviewUrl(null);
    setRamPortraitSourceLabel(null);
    track('configurator_step', {
      service_type: 'blindbox_reading',
      properties: { step: 'ram_portrait_deleted' },
    });
  };

  // Compute live v1 pricing
  const pricing = useMemo(() => {
    if (serviceType === 'catalog') {
      if (catalogSelection.kind === 'artwork') {
        const art: ArtworkItem = catalogSelection.artwork;
        return calculatePricing({
          serviceType: 'catalog',
          sizeCode: art.size_code,
          material: art.material,
          frameStyle: art.frame_style,
          shippingZone,
          paymentMethod,
          quantity,
          catalogUnitPriceVnd: art.selling_price_vnd,
          artworkSlug: art.slug,
        });
      }
      return calculatePricing({
        serviceType: 'catalog',
        sizeCode: 'ITEM',
        material: catalogSelection.key,
        frameStyle: 'unframed',
        shippingZone,
        paymentMethod,
        quantity,
        smallItemKey: catalogSelection.key,
      });
    }

    return calculatePricing({
      serviceType,
      sizeCode,
      material,
      frameStyle,
      shippingZone,
      paymentMethod:
        serviceType === 'b2b_bulk' ? 'b2b_invoice_transfer' : paymentMethod,
      quantity,
    });
  }, [serviceType, catalogSelection, sizeCode, material, frameStyle, shippingZone, paymentMethod, quantity]);

  const effectiveShippingProvinceLabel =
    shippingZone === 'hcm_internal'
      ? 'TP. Hồ Chí Minh (Nội thành)'
      : shippingZone === 'store_pickup'
        ? 'Nhận tại tiệm TP.HCM'
        : externalProvince;

  const selectedTitle = useMemo(() => {
    if (serviceType === 'catalog') {
      return catalogSelection.kind === 'artwork'
        ? catalogSelection.artwork.display_title
        : SMALL_ITEMS_CATALOG[catalogSelection.key].label;
    }
    if (serviceType === 'blindbox_reading') {
      return `Blind-box đọc thần thái — ${sizeCode}`;
    }
    if (serviceType === 'b2b_bulk') {
      return `Đơn sự kiện B2B (${quantity} khung)`;
    }
    return `Đặt chữ "${calligraphyText.trim() || 'Chưa nhập chữ'}" — ${sizeCode}`;
  }, [serviceType, catalogSelection, sizeCode, quantity, calligraphyText]);

  const sizeSummary = useMemo(() => {
    if (serviceType === 'catalog') {
      if (catalogSelection.kind === 'artwork') {
        const art = catalogSelection.artwork;
        return `Lọt lòng ${art.inner_width_cm}×${art.inner_height_cm} cm • Phủ bì ~${art.outer_est_width_cm}×${art.outer_est_height_cm} cm`;
      }
      return 'Vật phẩm nhỏ có sẵn • Chỉ giao TP.HCM / Nhận tại tiệm';
    }
    if (sizeCode === 'CUSTOM') {
      return `Kích thước tự chọn ${customWidthCm}×${customHeightCm} cm (lọt lòng)`;
    }
    return `Khổ tham chiếu ${sizeCode}`;
  }, [serviceType, catalogSelection, sizeCode, customWidthCm, customHeightCm]);

  const visualizerLink = useMemo(() => {
    if (serviceType === 'catalog' && catalogSelection.kind === 'artwork') {
      return `/visualizer?artwork=${encodeURIComponent(catalogSelection.artwork.slug)}`;
    }
    return '/visualizer';
  }, [serviceType, catalogSelection]);

  const ensureBeginCheckoutTracked = () => {
    if (beginCheckoutFiredRef.current) return;
    beginCheckoutFiredRef.current = true;
    track('begin_checkout', {
      service_type: serviceType,
      visualizer_mode: visualizerMode === 'none' ? null : visualizerMode,
      experiment_id: 'exp_prepaid_freeship_copy_v1',
      properties: { shipping_zone: shippingZone, payment_method: paymentMethod },
    });
  };

  const handleSubmitOrder = () => {
    setSubmitError(null);
    if (pricing.externalShippingBlocked) {
      setSubmitError(
        pricing.externalShippingBlockReason ??
          'Sản phẩm này không hỗ trợ gửi 3PL ngoại tỉnh.'
      );
      return;
    }

    if (serviceType === 'custom_text' && !calligraphyText.trim()) {
      setSubmitError('Vui lòng nhập nội dung đại tự muốn đặt viết.');
      return;
    }

    if (serviceType === 'b2b_bulk') {
      track('cta_b2b_consult_click', {
        service_type: 'b2b_bulk',
        properties: { trigger: 'submit_b2b_consult', quantity, size_code: sizeCode },
      });
    }

    ensureBeginCheckoutTracked();

    const isCatalogArt =
      serviceType === 'catalog' && catalogSelection.kind === 'artwork';
    const isCatalogSmall =
      serviceType === 'catalog' && catalogSelection.kind === 'small_item';

    const orderPaymentMethod: PaymentMethod =
      serviceType === 'b2b_bulk' ? 'b2b_invoice_transfer' : paymentMethod;

    const saved = createOrder({
      customer_alias: recipientAlias,
      masked_phone: BRAND_PUBLIC_CONFIG.maskedPhone,
      shipping_zone: shippingZone,
      shipping_province_label: effectiveShippingProvinceLabel,
      service_type: serviceType,
      order_status: pricing.initialOrderStatus,
      payment_method: orderPaymentMethod,
      is_custom_size:
        serviceType === 'b2b_bulk' ||
        (serviceType === 'custom_text' && sizeCode === 'CUSTOM'),
      gross_amount_vnd: pricing.grossAmountVnd,
      discount_amount_vnd: pricing.discountAmountVnd,
      shipping_fee_charged_vnd: pricing.shippingFeeChargedVnd,
      net_revenue_vnd: pricing.netRevenueVnd,
      deposit_required_vnd: pricing.depositRequiredVnd,
      deposit_paid_vnd: 0,
      cod_amount_vnd: pricing.codAmountVnd,
      artwork_slug: isCatalogArt ? catalogSelection.artwork.slug : null,
      artwork_title: selectedTitle,
      calligraphy_text: isCatalogArt
        ? catalogSelection.artwork.calligraphy_text
        : isCatalogSmall
          ? SMALL_ITEMS_CATALOG[catalogSelection.key].label
          : serviceType === 'blindbox_reading'
            ? 'Chờ nghệ nhân chọn chữ sau khi đọc Brief'
            : calligraphyText.trim() || 'Tâm An',
      sub_text_meaning: isCatalogArt
        ? catalogSelection.artwork.sub_text_meaning
        : serviceType === 'b2b_bulk'
          ? b2bBrief.trim()
          : dedicationNote.trim() || null,
      size_code: isCatalogArt
        ? catalogSelection.artwork.size_code
        : isCatalogSmall
          ? 'ITEM'
          : sizeCode,
      custom_width_cm: sizeCode === 'CUSTOM' ? customWidthCm : null,
      custom_height_cm: sizeCode === 'CUSTOM' ? customHeightCm : null,
      material: isCatalogArt
        ? catalogSelection.artwork.material
        : isCatalogSmall
          ? catalogSelection.key
          : material,
      frame_style: isCatalogArt
        ? catalogSelection.artwork.frame_style
        : isCatalogSmall
          ? 'unframed'
          : frameStyle,
      frame_color: isCatalogArt
        ? catalogSelection.artwork.frame_color
        : isCatalogSmall
          ? 'none'
          : frameColor,
      ink_color: inkColor,
      orientation,
      quantity: pricing.quantity,
      occasion_category: occasionCategory,
      blindbox_brief: serviceType === 'blindbox_reading' ? blindboxBrief : null,
      has_ram_portrait:
        serviceType === 'blindbox_reading' && Boolean(ramPortraitPreviewUrl),
      ram_portrait_key:
        serviceType === 'blindbox_reading' && ramPortraitPreviewUrl
          ? ramPortraitKey
          : null,
      consent_timestamp:
        serviceType === 'blindbox_reading' ? consentTimestamp : null,
      blindbox_photo_deleted_at: null,
      process_video_mock_name: null,
      delivery_proof_mock_name: null,
      room_visualizer_used: visualizerMode !== 'none',
      visualizer_mode: visualizerMode,
      experiment_id: 'exp_prepaid_freeship_copy_v1',
      variant: activeVariant,
      initial_note:
        serviceType === 'b2b_bulk'
          ? `Yêu cầu tư vấn B2B (${pricing.quantity} khung) — 0 byte PII.`
          : serviceType === 'blindbox_reading'
            ? 'Đơn Blind-box khởi tạo cục bộ (RAM-only portrait nếu có, 0 byte PII).'
            : 'Tạo đơn Sandbox v1 thành công (0 byte PII).',
    });

    track('order_placed', {
      product_id: isCatalogArt
        ? catalogSelection.artwork.slug
        : isCatalogSmall
          ? catalogSelection.key
          : null,
      service_type: serviceType,
      visualizer_mode: visualizerMode === 'none' ? null : visualizerMode,
      experiment_id: 'exp_prepaid_freeship_copy_v1',
      variant: activeVariant,
      properties: {
        order_code: saved.order_code,
        order_status: saved.order_status,
        size_code: saved.size_code,
        quantity: saved.quantity,
        shipping_zone: saved.shipping_zone,
        payment_method: saved.payment_method,
        net_revenue_vnd: saved.net_revenue_vnd,
        shipping_fee_charged_vnd: saved.shipping_fee_charged_vnd,
        has_ram_media: saved.has_ram_portrait,
      },
    });

    setCreatedOrder(saved);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNew = () => {
    setCreatedOrder(null);
    setSubmitError(null);
    beginCheckoutFiredRef.current = false;
    setRamPortraitKey(makeRamKey());
    setRamPortraitPreviewUrl(null);
    setRamPortraitSourceLabel(null);
    setConsentChecked(false);
    setConsentTimestamp(null);
  };

  if (createdOrder) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <OrderConfirmation
          order={createdOrder}
          hasActiveRamPortrait={Boolean(getRamPortrait(ramPortraitKey))}
          onDeleteRamPortrait={() => handleDeletePortrait(createdOrder.order_code)}
          onStartNew={handleStartNew}
        />
      </div>
    );
  }

  return (
    <div className="bg-rice-surface min-h-screen pb-24">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Page header */}
        <header className="mb-8 flex flex-col justify-between gap-4 border-b border-cloudBorder pb-6 lg:flex-row lg:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sealVermilion/25 bg-sealVermilion/5 px-3 py-1 text-[11px] font-semibold text-sealVermilion">
              <Sparkles className="h-3.5 w-3.5" />
              Cấu hình &amp; Báo giá Real-Time v1
            </div>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
              Đặt tranh thư pháp &amp; Nhìn người cho chữ
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink/70 sm:text-sm">
              Chọn 1 trong 4 luồng dịch vụ dưới đây để tính giá tức thì, kiểm tra ràng buộc vận chuyển 3PL, thử A/B experiment và tạo đơn mô phỏng sang bảng điều vận{' '}
              <span className="font-mono font-medium text-ink">/ops</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Zero-PII Sandbox
            </span>
            {visualizerMode !== 'none' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-cloudBorder bg-white px-3 py-1 font-mono text-ink/80">
                visualizer_mode: {visualizerMode}
              </span>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left main column */}
          <div className="space-y-6 lg:col-span-8">
            {/* Step 1: Service Type */}
            <section className="rounded-2xl border border-cloudBorder bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-serif text-xl font-semibold text-ink">
                1. Chọn loại dịch vụ
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SERVICE_OPTIONS.map((opt) => {
                  const active = serviceType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleServiceChange(opt.id)}
                      className={`flex flex-col rounded-xl border p-3.5 text-left transition ${
                        active
                          ? 'border-sealVermilion bg-sealVermilion/5 ring-2 ring-sealVermilion/15'
                          : 'border-cloudBorder bg-ricePaper/40 hover:border-ink/40'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">
                          {opt.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            active
                              ? 'bg-sealVermilion text-white'
                              : 'bg-white text-ink/70 border border-cloudBorder'
                          }`}
                        >
                          {opt.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-ink/65">
                        {opt.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Service-specific Configuration */}
            <section className="rounded-2xl border border-cloudBorder bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-semibold text-ink">
                  2.{' '}
                  {serviceType === 'catalog'
                    ? 'Chọn tác phẩm / vật phẩm có sẵn'
                    : serviceType === 'blindbox_reading'
                      ? 'Cấu hình khổ tranh & Brief Nhìn người cho chữ'
                      : serviceType === 'b2b_bulk'
                        ? 'Thông tin đơn sự kiện / Hợp tác B2B'
                        : 'Thông số kích thước, giấy, khung & nội dung chữ'}
                </h2>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
                  Số lượng:
                  <input
                    type="number"
                    min={serviceType === 'b2b_bulk' ? 1 : 1}
                    max={serviceType === 'b2b_bulk' ? 500 : 50}
                    value={quantity}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(500, Number(e.target.value) || 1));
                      setQuantity(val);
                    }}
                    className="w-20 rounded-lg border border-cloudBorder bg-ricePaper/60 px-2.5 py-1 text-center text-xs font-bold tabular-nums text-ink focus:border-sealVermilion focus:outline-none"
                  />
                </label>
              </div>

              {serviceType === 'catalog' && (
                <CatalogPicker
                  artworks={manifest.artworks}
                  rooms={manifest.rooms}
                  selection={catalogSelection}
                  onSelect={handleCatalogSelect}
                />
              )}

              {serviceType === 'b2b_bulk' && (
                <div className="space-y-4">
                  <div className="flex items-start gap-2.5 rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5 text-xs text-ink/80">
                    <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-sealVermilion" />
                    <div>
                      <strong className="text-ink">Chế độ báo giá tư vấn B2B:</strong>{' '}
                      Chọn nhanh số lượng (10–500 khung) và khổ tham chiếu. Đơn được ghi nhận ở trạng thái{' '}
                      <span className="font-mono font-semibold text-ink">
                        pending_consultation
                      </span>{' '}
                      để chủ xưởng lên báo giá sỉ &amp; tiến độ sản xuất.
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-semibold text-ink">
                      Mốc số lượng nhanh
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[10, 25, 50, 100, 200, 500].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setQuantity(preset)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums transition ${
                            quantity === preset
                              ? 'border-sealVermilion bg-sealVermilion text-white'
                              : 'border-cloudBorder bg-white text-ink hover:border-ink/40'
                          }`}
                        >
                          {preset} khung
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-semibold text-ink">
                      Khổ tranh tham chiếu
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {B2B_SIZE_OPTIONS.map((code) => {
                        const meta = CUSTOM_SIZE_OPTIONS.find((s) => s.code === code)!;
                        const active = sizeCode === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => applySizeRules(code)}
                            className={`rounded-xl border p-2.5 text-left transition ${
                              active
                                ? 'border-sealVermilion bg-sealVermilion/5 ring-1 ring-sealVermilion/30'
                                : 'border-cloudBorder bg-white hover:border-ink/40'
                            }`}
                          >
                            <div className="text-xs font-bold text-ink">
                              {meta.shortLabel}
                            </div>
                            <div className="text-[10px] text-ink/60">{meta.dimLabel}</div>
                            <div className="mt-1 text-[10px] font-medium text-sealVermilion">
                              Lẻ: {meta.priceLabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-semibold text-ink">
                        Dịp sự kiện / Hạng mục
                      </span>
                      <select
                        value={occasionCategory}
                        onChange={(e) =>
                          setOccasionCategory(e.target.value as OccasionCategory)
                        }
                        className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                      >
                        {OCCASION_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-semibold text-ink">
                        Chữ dự kiến (hoặc theo danh sách)
                      </span>
                      <input
                        type="text"
                        value={calligraphyText}
                        onChange={(e) => setCalligraphyText(e.target.value)}
                        placeholder="Ví dụ: Đắc Lộc / Tâm An (theo danh sách)"
                        className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-xs font-semibold text-ink">
                      Mô tả sự kiện / Yêu cầu đóng gói &amp; hóa đơn B2B
                    </span>
                    <textarea
                      rows={3}
                      value={b2bBrief}
                      onChange={(e) => setB2bBrief(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                    />
                  </label>
                </div>
              )}

              {(serviceType === 'custom_text' ||
                serviceType === 'blindbox_reading') && (
                <div className="space-y-5">
                  {/* Blind-box section appears first or right with upfront framing */}
                  {serviceType === 'blindbox_reading' && (
                    <BlindboxSection
                      brief={blindboxBrief}
                      onBriefChange={(patch) =>
                        setBlindboxBrief((prev) => ({ ...prev, ...patch }))
                      }
                      onSelectPersona={handleSelectPersona}
                      consentChecked={consentChecked}
                      consentTimestamp={consentTimestamp}
                      onConsentChange={handleConsentChange}
                      ramPortraitPreviewUrl={ramPortraitPreviewUrl}
                      ramPortraitSourceLabel={ramPortraitSourceLabel}
                      onLocalFileSelected={handleLocalFileSelected}
                      onDeletePortrait={() => handleDeletePortrait()}
                    />
                  )}

                  {/* Dimension Rule Note */}
                  <div className="flex items-start gap-2.5 rounded-xl border border-parchment bg-parchment/25 p-3 text-xs text-ink/85">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-sealVermilion" />
                    <span>
                      <strong className="text-ink">Quy chuẩn đo kích thước:</strong>{' '}
                      {BRAND_PUBLIC_CONFIG.dimensionRuleNote}
                    </span>
                  </div>

                  {/* Size Selection */}
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/70">
                      Kích thước &amp; quy cách
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {CUSTOM_SIZE_OPTIONS.map((opt) => {
                        const active = sizeCode === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => applySizeRules(opt.code)}
                            className={`flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                              active
                                ? 'border-sealVermilion bg-sealVermilion/5 ring-2 ring-sealVermilion/15'
                                : 'border-cloudBorder bg-white hover:border-ink/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-ink">
                                {opt.shortLabel}
                              </span>
                              <span className="text-xs font-bold tabular-nums text-sealVermilion">
                                {opt.priceLabel}
                              </span>
                            </div>
                            <div className="mt-1 text-[11px] text-ink/65">
                              {opt.dimLabel}
                            </div>
                            {opt.note && (
                              <div className="mt-1.5 text-[10px] font-medium text-amber-800">
                                {opt.note}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {sizeCode === 'CUSTOM' && (
                      <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                        <label className="block">
                          <span className="text-[11px] font-semibold text-ink">
                            Chiều rộng lọt lòng (cm)
                          </span>
                          <input
                            type="number"
                            min={10}
                            max={250}
                            value={customWidthCm}
                            onChange={(e) =>
                              setCustomWidthCm(Math.max(10, Number(e.target.value) || 60))
                            }
                            className="mt-1 w-full rounded-lg border border-cloudBorder bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-semibold text-ink">
                            Chiều cao lọt lòng (cm)
                          </span>
                          <input
                            type="number"
                            min={10}
                            max={250}
                            value={customHeightCm}
                            onChange={(e) =>
                              setCustomHeightCm(Math.max(10, Number(e.target.value) || 40))
                            }
                            className="mt-1 w-full rounded-lg border border-cloudBorder bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Material */}
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/70">
                      Chất liệu giấy / nền tranh
                    </h3>
                    {isUnframedSize ? (
                      <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 px-3.5 py-2.5 text-xs text-ink/80">
                        Tự động khóa theo quy cách không khung:{' '}
                        <strong className="font-mono text-sealVermilion">
                          {sizeCode === 'LIEN_GIAY' ? 'lien_giay' : 'truc_boi_vai'}
                        </strong>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {FRAMED_MATERIAL_OPTIONS.map((opt) => {
                          const active = material === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setMaterial(opt.id);
                                track('configurator_step', {
                                  service_type: serviceType,
                                  properties: { step: 'material_selected', material: opt.id },
                                });
                              }}
                              className={`rounded-xl border p-3 text-left transition ${
                                active
                                  ? 'border-sealVermilion bg-sealVermilion/5 ring-1 ring-sealVermilion/30'
                                  : 'border-cloudBorder bg-white hover:border-ink/40'
                              }`}
                            >
                              <div className="text-xs font-semibold text-ink">
                                {opt.label}
                              </div>
                              <div className="mt-0.5 text-[10px] text-ink/60">
                                {opt.note}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Frame Style & Color */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/70">
                        Kiểu khung
                      </h3>
                      {isUnframedSize ? (
                        <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 px-3.5 py-2.5 text-xs text-ink/75">
                          Không khung (không áp dụng phụ phí khung đôi{' '}
                          {formatVnd(DOUBLE_FRAME_SURCHARGE_VND)})
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {FRAME_STYLE_OPTIONS.map((opt) => {
                            const active = frameStyle === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setFrameStyle(opt.id);
                                  track('configurator_step', {
                                    service_type: serviceType,
                                    properties: { step: 'frame_selected', frame_style: opt.id },
                                  });
                                }}
                                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs transition ${
                                  active
                                    ? 'border-sealVermilion bg-sealVermilion/5 font-semibold text-ink ring-1 ring-sealVermilion/30'
                                    : 'border-cloudBorder bg-white text-ink/80 hover:border-ink/40'
                                }`}
                              >
                                <span>{opt.label}</span>
                                <span
                                  className={
                                    opt.id === 'double_frame'
                                      ? 'font-semibold text-sealVermilion'
                                      : 'text-ink/55'
                                  }
                                >
                                  {opt.surchargeLabel}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/70">
                        Màu khung
                      </h3>
                      {isUnframedSize ? (
                        <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 px-3.5 py-2.5 text-xs text-ink/75">
                          Không áp dụng màu khung cho Liễn giấy / Trục bồi.
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          {FRAME_COLOR_OPTIONS.map((opt) => {
                            const active = frameColor === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setFrameColor(opt.id)}
                                className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs transition ${
                                  active
                                    ? 'border-sealVermilion bg-sealVermilion/5 font-semibold text-ink ring-1 ring-sealVermilion/30'
                                    : 'border-cloudBorder bg-white text-ink/75 hover:border-ink/40'
                                }`}
                              >
                                <span
                                  className={`h-6 w-6 rounded-full border ${opt.swatchClass}`}
                                />
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <h3 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-ink/70">
                        Hướng tranh
                      </h3>
                      <div className="grid grid-cols-3 gap-2">
                        {ORIENTATION_OPTIONS.map((opt) => {
                          const active = orientation === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setOrientation(opt.id)}
                              className={`rounded-lg border px-2 py-2 text-[11px] font-medium transition ${
                                active
                                  ? 'border-sealVermilion bg-sealVermilion/5 font-semibold text-ink'
                                  : 'border-cloudBorder bg-white text-ink/70 hover:border-ink/40'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Ink Color */}
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/70">
                      Màu mực
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {INK_COLOR_OPTIONS.map((opt) => {
                        const active = inkColor === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setInkColor(opt.id);
                              track('configurator_step', {
                                service_type: serviceType,
                                properties: { step: 'ink_selected', ink_color: opt.id },
                              });
                            }}
                            className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                              active
                                ? 'border-sealVermilion bg-sealVermilion/5 ring-1 ring-sealVermilion/30'
                                : 'border-cloudBorder bg-white hover:border-ink/40'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-semibold text-ink">
                                {opt.label}
                              </div>
                              <div className="text-[10px] text-ink/60">{opt.desc}</div>
                            </div>
                            {active && (
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sealVermilion" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Requested Text & Occasion (custom_text shows required calligraphy text) */}
                  {serviceType === 'custom_text' && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-xs font-semibold text-ink">
                          Nội dung đại tự muốn viết <span className="text-sealVermilion">*</span>
                        </span>
                        <input
                          type="text"
                          value={calligraphyText}
                          onChange={(e) => setCalligraphyText(e.target.value)}
                          placeholder="Ví dụ: Tâm An, Gia Hòa Vạn Sự Hưng..."
                          className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs font-semibold text-ink">
                          Dịp tặng / mục đích treo
                        </span>
                        <select
                          value={occasionCategory}
                          onChange={(e) =>
                            setOccasionCategory(e.target.value as OccasionCategory)
                          }
                          className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                        >
                          {OCCASION_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block sm:col-span-2">
                        <span className="text-xs font-semibold text-ink">
                          Tiểu tự / câu đối / dòng lạc khoản
                        </span>
                        <textarea
                          rows={2}
                          value={dedicationNote}
                          onChange={(e) => setDedicationNote(e.target.value)}
                          placeholder="Ví dụ: Kính tặng ba mẹ dịp tân gia — Xuân 2027"
                          className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                        />
                      </label>
                    </div>
                  )}

                  {serviceType === 'blindbox_reading' && (
                    <label className="block">
                      <span className="text-xs font-semibold text-ink">
                        Dịp tặng / bối cảnh trao tranh
                      </span>
                      <select
                        value={occasionCategory}
                        onChange={(e) =>
                          setOccasionCategory(e.target.value as OccasionCategory)
                        }
                        className="mt-1 w-full rounded-xl border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none sm:max-w-xs"
                      >
                        {OCCASION_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}
            </section>

            {/* Step 3: Shipping, Payment & A/B Experiment */}
            <section
              ref={checkoutSectionRef}
              className="rounded-2xl border border-cloudBorder bg-white p-5 shadow-sm"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-ink">
                  <Truck className="h-5 w-5 text-sealVermilion" />
                  3. Vận chuyển, thanh toán &amp; Người nhận Sandbox
                </h2>
                <span className="rounded-full bg-ricePaper px-2.5 py-0.5 font-mono text-[10px] font-medium text-ink/70">
                  exp_prepaid_freeship_copy_v1: {activeVariant}
                </span>
              </div>

              {/* Shipping zone */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {SHIPPING_ZONE_OPTIONS.map((opt) => {
                  const active = shippingZone === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setShippingZone(opt.id);
                        setSubmitError(null);
                        ensureBeginCheckoutTracked();
                        track('configurator_step', {
                          service_type: serviceType,
                          properties: { step: 'shipping_zone_selected', shipping_zone: opt.id },
                        });
                      }}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? 'border-sealVermilion bg-sealVermilion/5 ring-2 ring-sealVermilion/15'
                          : 'border-cloudBorder bg-ricePaper/40 hover:border-ink/40'
                      }`}
                    >
                      <div className="text-xs font-semibold text-ink">{opt.label}</div>
                      <div className="mt-1 text-[10px] leading-snug text-ink/60">
                        {opt.sublabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Zero-PII Recipient Alias Selector */}
              <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-cloudBorder/80 bg-ricePaper/60 p-3.5 sm:grid-cols-2">
                <label className="block">
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-ink">
                    <Lock className="h-3 w-3 text-emerald-700" />
                    Bí danh người nhận (Zero-PII Locked)
                  </span>
                  <select
                    value={recipientAlias}
                    onChange={(e) => setRecipientAlias(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-cloudBorder bg-white px-2.5 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                  >
                    {SANDBOX_RECIPIENT_ALIASES.map((alias) => (
                      <option key={alias.id} value={alias.id}>
                        {alias.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <span className="block text-[11px] font-semibold text-ink">
                      SĐT ẩn danh
                    </span>
                    <div className="mt-1 rounded-lg border border-cloudBorder bg-white/80 px-2.5 py-2 font-mono text-xs text-ink/70">
                      {BRAND_PUBLIC_CONFIG.maskedPhone}
                    </div>
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold text-ink">
                      Tỉnh/Thành
                    </span>
                    {shippingZone === 'external_3pl' ? (
                      <select
                        value={externalProvince}
                        onChange={(e) => setExternalProvince(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-cloudBorder bg-white px-2 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                      >
                        {SANDBOX_PROVINCES_EXTERNAL.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="mt-1 truncate rounded-lg border border-cloudBorder bg-white/80 px-2.5 py-2 text-xs text-ink/70">
                        TP.HCM
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Payment method (with A/B experiment exp_prepaid_freeship_copy_v1) */}
              <div className="mt-5">
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink/70">
                  Phương thức thanh toán (mô phỏng)
                </h3>

                {serviceType === 'b2b_bulk' ? (
                  <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-3.5 text-xs text-ink/85">
                    <strong>Chuyển khoản hóa đơn B2B (b2b_invoice_transfer):</strong>{' '}
                    Áp dụng sau khi chốt báo giá và mẫu thiết kế. Không thu cọc ngay trong bước gửi yêu cầu.
                  </div>
                ) : activeVariant === 'treatment' ? (
                  /* Treatment A/B Variant: Persuasive Comparison Card */
                  <div className="rounded-2xl border-2 border-sealVermilion/40 bg-gradient-to-br from-emerald-50/80 via-white to-parchment/25 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-sealVermilion px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          A/B Treatment • Khuyên dùng
                        </span>
                        <h4 className="mt-1 text-sm font-bold text-ink">
                          Trả trước 100% — Miễn phí ship toàn quốc (Tiết kiệm 45.000đ) + Bảo hành vỡ kính/khung 48h
                        </h4>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('prepaid_100');
                          ensureBeginCheckoutTracked();
                        }}
                        className={`flex flex-col rounded-xl border-2 p-3 text-left transition ${
                          paymentMethod === 'prepaid_100'
                            ? 'border-emerald-600 bg-white shadow-sm'
                            : 'border-emerald-200 bg-white/70 hover:border-emerald-400'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-900">
                            Trả trước 100%
                          </span>
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            -45.000đ ship
                          </span>
                        </div>
                        <ul className="mt-2 space-y-1 text-[10.5px] text-ink/75">
                          <li>✓ Freeship toàn quốc 0đ</li>
                          <li>✓ Bảo hành vỡ kính/khung 48h</li>
                          <li>✓ Ưu tiên viết &amp; quay video</li>
                        </ul>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('deposit_30_cod');
                          ensureBeginCheckoutTracked();
                        }}
                        className={`flex flex-col rounded-xl border p-3 text-left transition ${
                          paymentMethod === 'deposit_30_cod'
                            ? 'border-sealVermilion bg-white shadow-sm ring-1 ring-sealVermilion/20'
                            : 'border-cloudBorder bg-white/70 hover:border-ink/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-ink">
                            Cọc 30% + COD
                          </span>
                          <span className="text-[10px] font-medium text-ink/55">
                            +45k đi tỉnh
                          </span>
                        </div>
                        <p className="mt-2 text-[10.5px] leading-snug text-ink/65">
                          Cọc trước 30% giữ lịch viết; phần còn lại thanh toán khi nhận tranh.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('cod_100');
                          ensureBeginCheckoutTracked();
                        }}
                        className={`flex flex-col rounded-xl border p-3 text-left transition ${
                          paymentMethod === 'cod_100'
                            ? 'border-sealVermilion bg-white shadow-sm ring-1 ring-sealVermilion/20'
                            : 'border-cloudBorder bg-white/70 hover:border-ink/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-ink">
                            COD 100%
                          </span>
                          <span className="text-[10px] font-medium text-ink/55">
                            +45k đi tỉnh
                          </span>
                        </div>
                        <p className="mt-2 text-[10.5px] leading-snug text-ink/65">
                          Thanh toán toàn bộ khi nhận hàng (không hưởng freeship đi tỉnh).
                        </p>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Control A/B Variant: Standard radio options */
                  <div className="space-y-2">
                    {(
                      [
                        {
                          id: 'prepaid_100',
                          title: 'Trả trước 100% (prepaid_100)',
                          desc: 'Chuyển khoản mô phỏng toàn bộ — freeship 3PL ngoại tỉnh.',
                        },
                        {
                          id: 'deposit_30_cod',
                          title: 'Cọc 30% + COD 70% (deposit_30_cod)',
                          desc: 'Cọc 30% trước khi viết; phần còn lại thu khi giao.',
                        },
                        {
                          id: 'cod_100',
                          title: 'Thanh toán khi nhận hàng (cod_100)',
                          desc: 'Thu hộ COD toàn bộ (áp phí ship tiêu chuẩn nếu đi tỉnh).',
                        },
                      ] as Array<{ id: PaymentMethod; title: string; desc: string }>
                    ).map((opt) => (
                      <label
                        key={opt.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition ${
                          paymentMethod === opt.id
                            ? 'border-sealVermilion bg-sealVermilion/5'
                            : 'border-cloudBorder bg-white hover:border-ink/40'
                        }`}
                      >
                        <input
                          type="radio"
                          name="payment_method"
                          checked={paymentMethod === opt.id}
                          onChange={() => {
                            setPaymentMethod(opt.id);
                            ensureBeginCheckoutTracked();
                          }}
                          className="mt-0.5 accent-sealVermilion"
                        />
                        <span>
                          <span className="block font-semibold text-ink">
                            {opt.title}
                          </span>
                          <span className="text-[11px] text-ink/65">{opt.desc}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Right sticky summary column */}
          <div className="lg:col-span-4">
            <OrderSummaryPanel
              serviceType={serviceType}
              selectedTitle={selectedTitle}
              sizeSummary={sizeSummary}
              pricing={pricing}
              paymentMethod={
                serviceType === 'b2b_bulk' ? 'b2b_invoice_transfer' : paymentMethod
              }
              visualizerMode={visualizerMode}
              visualizerLink={visualizerLink}
              onFixShippingToHcm={() => {
                setShippingZone('hcm_internal');
                setSubmitError(null);
              }}
              onSubmit={handleSubmitOrder}
              submitError={submitError}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
