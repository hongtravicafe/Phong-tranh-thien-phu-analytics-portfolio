import { useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Film,
  History,
  ImageOff,
  Package,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { OpsRoleAccount, OrderStatus, SandboxOrder } from '../../types';
import { formatVnd } from '../../lib/pricing';
import {
  DEMO_PERSONAS,
  advanceOrderStatus,
  deleteRamPortrait,
  getRamPortrait,
  updateOrder,
} from '../../lib/storage';
import {
  CATALOG_WORKFLOW_STEPS,
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  PRODUCTION_WORKFLOW_STEPS,
  SERVICE_TYPE_LABELS,
  SHIPPING_ZONE_LABELS,
  formatShortDateTime,
  getNextStepForOrder,
} from './constants';

interface OrderCardProps {
  order: SandboxOrder;
  activeOperator: OpsRoleAccount;
  isHighlighted: boolean;
}

export function OrderCard({ order, activeOperator, isHighlighted }: OrderCardProps) {
  const isCatalog = order.service_type === 'catalog';
  const nextStep = getNextStepForOrder(order);
  const idPrefix = `order-${order.order_code}`;

  const [operatorNote, setOperatorNote] = useState('');
  const [quoteInput, setQuoteInput] = useState(
    order.gross_amount_vnd > 0 ? String(order.gross_amount_vnd) : ''
  );
  const [videoMockName, setVideoMockName] = useState(
    order.process_video_mock_name ?? `${order.order_code.toLowerCase()}_net_but_sample.mp4`
  );
  const [deliveryProofName, setDeliveryProofName] = useState(
    order.delivery_proof_mock_name ?? `${order.order_code.toLowerCase()}_delivery_proof.jpg`
  );
  const [showLogs, setShowLogs] = useState(isHighlighted);
  const [erasureTick, setErasureTick] = useState(0);

  // Check RAM portrait or Demo Persona preview
  const ramPortraitUrl =
    erasureTick >= 0 && order.ram_portrait_key ? getRamPortrait(order.ram_portrait_key) : null;
  const demoPersona = order.blindbox_brief?.demo_persona_id
    ? DEMO_PERSONAS.find((p) => p.id === order.blindbox_brief?.demo_persona_id)
    : undefined;
  const isPhotoDeleted = Boolean(order.blindbox_photo_deleted_at);
  const canErasePortrait =
    order.service_type === 'blindbox_reading' &&
    !isPhotoDeleted &&
    (Boolean(ramPortraitUrl) || Boolean(demoPersona));
  const previewImageUrl = !isPhotoDeleted
    ? ramPortraitUrl ?? demoPersona?.avatarSvgDataUri ?? null
    : null;

  const handleQuoteConfirm = () => {
    const parsedQuote = Number(quoteInput.replace(/[^\d]/g, ''));
    if (!Number.isFinite(parsedQuote) || parsedQuote <= 0) return;

    const depositReq = Math.round(parsedQuote * 0.3);
    updateOrder(order.order_code, {
      gross_amount_vnd: parsedQuote,
      discount_amount_vnd: 0,
      net_revenue_vnd: parsedQuote,
      deposit_required_vnd: depositReq,
      cod_amount_vnd: Math.max(0, parsedQuote + order.shipping_fee_charged_vnd - depositReq),
    });

    const noteText =
      operatorNote.trim() ||
      `Chốt báo giá ${formatVnd(parsedQuote)} (cọc dự kiến 30%: ${formatVnd(depositReq)}).`;
    advanceOrderStatus(
      order.order_code,
      'confirmed_awaiting_payment',
      activeOperator.label,
      noteText
    );
    setOperatorNote('');
  };

  const handleAdvanceStep = () => {
    if (!nextStep) return;

    if (nextStep.requiresVideoMock) {
      const cleanName = videoMockName.trim() || `${order.order_code.toLowerCase()}_video.mp4`;
      updateOrder(order.order_code, { process_video_mock_name: cleanName });
    }
    if (nextStep.requiresDeliveryProofMock) {
      const cleanName =
        deliveryProofName.trim() || `${order.order_code.toLowerCase()}_delivery_proof.jpg`;
      updateOrder(order.order_code, { delivery_proof_mock_name: cleanName });
    }

    const noteSuffix = nextStep.requiresVideoMock
      ? ` [Video: ${videoMockName.trim() || 'sample.mp4'}]`
      : nextStep.requiresDeliveryProofMock
        ? ` [Ảnh giao: ${deliveryProofName.trim() || 'proof.jpg'}]`
        : '';
    const noteText = `${operatorNote.trim() || nextStep.defaultNote}${noteSuffix}`;

    advanceOrderStatus(order.order_code, nextStep.to, activeOperator.label, noteText);
    setOperatorNote('');
  };

  const handleManualErasure = () => {
    const keyToErase = order.ram_portrait_key ?? `demo_${order.order_code}`;
    deleteRamPortrait(keyToErase, {
      orderCode: order.order_code,
      cleanupLayer: 'manual_erasure_request',
    });
    setErasureTick((n) => n + 1);
  };

  const pipelineNodes: OrderStatus[] = isCatalog
    ? [
        'confirmed_awaiting_payment',
        ...CATALOG_WORKFLOW_STEPS.map((s) => s.to),
      ]
    : [
        'confirmed_awaiting_payment',
        ...PRODUCTION_WORKFLOW_STEPS.map((s) => s.to),
      ];

  const currentStageIndex = pipelineNodes.indexOf(order.order_status);

  return (
    <article
      className={`rounded-2xl border bg-white p-5 shadow-sm transition ${
        isHighlighted
          ? 'border-sealVermilion ring-2 ring-sealVermilion/25'
          : 'border-cloudBorder'
      }`}
    >
      {/* Top Header */}
      <div className="flex flex-col gap-3 border-b border-cloudBorder/70 pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-ink">{order.order_code}</span>
            {isHighlighted && (
              <span className="rounded-full bg-sealVermilion px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ricePaper">
                Đơn vừa điều hướng từ Configurator
              </span>
            )}
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                ORDER_STATUS_BADGE_CLASSES[order.order_status]
              }`}
            >
              {ORDER_STATUS_LABELS[order.order_status]}
            </span>
          </div>

          <h3 className="font-serif text-xl font-semibold text-ink">{order.artwork_title}</h3>

          <div className="flex flex-wrap items-center gap-2 text-xs text-ink/70">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                isCatalog
                  ? 'border border-sky-200 bg-sky-50 text-sky-900'
                  : 'border border-parchment bg-ricePaper text-ink'
              }`}
            >
              {isCatalog ? (
                <>
                  <Package className="h-3.5 w-3.5" />
                  Luồng Hàng Sẵn — Bỏ qua Viết / Quay video / Đóng khung
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-sealVermilion" />
                  Luồng Chế Tác — {SERVICE_TYPE_LABELS[order.service_type]}
                </>
              )}
            </span>
            <span>·</span>
            <span>{order.customer_alias}</span>
            <span>·</span>
            <span>{SHIPPING_ZONE_LABELS[order.shipping_zone]}</span>
            <span>·</span>
            <span>SL: {order.quantity}</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-start lg:items-end">
          <div className="font-serif text-2xl font-semibold text-ink">
            {order.net_revenue_vnd > 0 ? formatVnd(order.net_revenue_vnd) : 'Chờ báo giá'}
          </div>
          <div className="text-[11px] text-ink/65">
            Cọc: {formatVnd(order.deposit_required_vnd)} · COD: {formatVnd(order.cod_amount_vnd)}
          </div>
          <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-ink/60">
            <Clock className="h-3 w-3" />
            SLA: {formatShortDateTime(order.sla_due_at)}
          </div>
        </div>
      </div>

      {/* Artwork Summary Row */}
      <div className="mt-3 grid gap-2 rounded-xl bg-ricePaper/60 p-3 text-xs text-ink/80 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="text-ink/55">Chữ chính:</span>{' '}
          <strong className="text-ink">{order.calligraphy_text}</strong>
        </div>
        <div>
          <span className="text-ink/55">Kích thước:</span>{' '}
          <strong className="text-ink">{order.size_code}</strong>
          {order.custom_width_cm && order.custom_height_cm
            ? ` (${order.custom_width_cm}×${order.custom_height_cm} cm)`
            : ''}
        </div>
        <div>
          <span className="text-ink/55">Chất liệu / Khung:</span>{' '}
          <strong className="text-ink">
            {order.material} · {order.frame_style}
          </strong>
        </div>
        <div>
          <span className="text-ink/55">Tệp đính kèm mẫu:</span>{' '}
          <span className="font-mono text-[11px] text-ink">
            {order.process_video_mock_name ? `Video: ${order.process_video_mock_name}` : ''}
            {order.process_video_mock_name && order.delivery_proof_mock_name ? ' | ' : ''}
            {order.delivery_proof_mock_name ? `Giao: ${order.delivery_proof_mock_name}` : ''}
            {!order.process_video_mock_name && !order.delivery_proof_mock_name ? 'Chưa có' : ''}
          </span>
        </div>
      </div>

      {/* Mini Workflow Stepper */}
      {order.order_status !== 'pending_consultation' && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {pipelineNodes.map((status, idx) => {
            const done = currentStageIndex > idx;
            const current = currentStageIndex === idx;
            return (
              <div key={status} className="flex items-center gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    current
                      ? 'bg-sealVermilion text-ricePaper font-semibold'
                      : done
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-ricePaper text-ink/50'
                  }`}
                >
                  {ORDER_STATUS_LABELS[status]}
                </span>
                {idx < pipelineNodes.length - 1 && (
                  <ArrowRight className="h-3 w-3 text-ink/25" />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Blind-box Brief & Zero-PII RAM Portrait Inspection / Erasure */}
      {order.service_type === 'blindbox_reading' && order.blindbox_brief && (
        <div className="mt-4 rounded-xl border border-purple-200 bg-purple-50/45 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-purple-900">
              <ShieldCheck className="h-4 w-4" />
              Blind-box Brief &amp; Zero-PII Portrait Vault
            </div>
            {order.consent_timestamp && (
              <span className="rounded bg-white px-2 py-0.5 text-[10px] font-mono text-purple-900 border border-purple-200">
                Consent: {formatShortDateTime(order.consent_timestamp)}
              </span>
            )}
          </div>

          <div className="mt-3 grid gap-4 lg:grid-cols-3">
            <div className="grid gap-2 text-xs sm:grid-cols-2 lg:col-span-2">
              <div className="rounded-lg border border-purple-100 bg-white p-2.5">
                <div className="text-[10px] font-semibold uppercase text-purple-800/70">
                  1. Tính cách / thần thái người nhận
                </div>
                <p className="mt-1 text-ink/85">{order.blindbox_brief.recipient_Trait}</p>
              </div>
              <div className="rounded-lg border border-purple-100 bg-white p-2.5">
                <div className="text-[10px] font-semibold uppercase text-purple-800/70">
                  2. Mong cầu / lời chúc cuộc sống
                </div>
                <p className="mt-1 text-ink/85">{order.blindbox_brief.life_wish}</p>
              </div>
              <div className="rounded-lg border border-purple-100 bg-white p-2.5">
                <div className="text-[10px] font-semibold uppercase text-purple-800/70">
                  3. Bối cảnh không gian treo
                </div>
                <p className="mt-1 text-ink/85">{order.blindbox_brief.space_context}</p>
              </div>
              <div className="rounded-lg border border-purple-100 bg-white p-2.5">
                <div className="text-[10px] font-semibold uppercase text-purple-800/70">
                  4. Điều kiêng kỵ / ghi chú riêng
                </div>
                <p className="mt-1 text-ink/85">{order.blindbox_brief.taboo_or_note}</p>
              </div>
            </div>

            {/* Portrait Preview & Manual Erasure */}
            <div className="flex flex-col justify-between rounded-lg border border-purple-200 bg-white p-3">
              <div>
                <div className="text-[11px] font-semibold text-ink">
                  Trạng thái ảnh chân dung
                </div>
                {previewImageUrl ? (
                  <div className="mt-2 flex items-center gap-3">
                    <img
                      src={previewImageUrl}
                      alt="Blind-box portrait preview"
                      className="h-16 w-16 rounded-lg border border-cloudBorder object-cover"
                    />
                    <div className="text-[11px] text-ink/75">
                      <div className="font-semibold text-purple-900">
                        {ramPortraitUrl ? 'Đang giữ trong RAM' : 'Demo Persona (SVG)'}
                      </div>
                      <div className="text-[10px] text-ink/55">
                        0 byte gửi lên server hay localStorage.
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center gap-2 rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-900">
                    <ImageOff className="h-4 w-4 shrink-0" />
                    <div>
                      <div className="font-semibold">
                        {isPhotoDeleted ? 'Đã xóa ảnh chân dung' : 'Không còn ảnh trong RAM'}
                      </div>
                      {order.blindbox_photo_deleted_at && (
                        <div className="text-[10px] text-emerald-800/80">
                          {formatShortDateTime(order.blindbox_photo_deleted_at)}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {canErasePortrait && (
                <button
                  type="button"
                  onClick={handleManualErasure}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa ảnh chân dung ngay (Manual Erasure)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Action Controls */}
      <div className="mt-4 rounded-xl border border-cloudBorder bg-ricePaper/45 p-4">
        {order.order_status === 'pending_consultation' && !isCatalog ? (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-ink">
              Tư vấn &amp; Chốt báo giá (thao tác dưới tên: <span className="text-sealVermilion">{activeOperator.label}</span>)
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor={`${idPrefix}-quote`} className="mb-1 block text-[11px] text-ink/75">
                  Báo giá chốt (VND)
                </label>
                <input
                  id={`${idPrefix}-quote`}
                  type="number"
                  min={1000}
                  step={10000}
                  value={quoteInput}
                  onChange={(e) => setQuoteInput(e.target.value)}
                  placeholder="VD: 12500000"
                  className="w-full rounded-lg border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor={`${idPrefix}-quote-note`} className="mb-1 block text-[11px] text-ink/75">
                  Ghi chú lịch sử xử lý
                </label>
                <input
                  id={`${idPrefix}-quote-note`}
                  type="text"
                  value={operatorNote}
                  onChange={(e) => setOperatorNote(e.target.value)}
                  placeholder="VD: Đã thống nhất số lượng, quy cách khung và thời gian giao..."
                  className="w-full rounded-lg border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleQuoteConfirm}
              disabled={!quoteInput || Number(quoteInput) <= 0}
              className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-ricePaper transition hover:bg-sealVermilion disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              Chốt báo giá &amp; Chuyển chờ thanh toán
            </button>
          </div>
        ) : nextStep ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">
                Bước tiếp theo ({ORDER_STATUS_LABELS[nextStep.from]} →{' '}
                {ORDER_STATUS_LABELS[nextStep.to]})
              </span>
              <span className="text-[11px] text-ink/60">
                Người thao tác: <strong className="text-sealVermilion">{activeOperator.label}</strong>
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {nextStep.requiresVideoMock && (
                <div>
                  <label
                    htmlFor={`${idPrefix}-video-mock`}
                    className="mb-1 flex items-center gap-1 text-[11px] text-ink/75"
                  >
                    <Film className="h-3.5 w-3.5 text-sealVermilion" />
                    Tên file video quay nét bút mẫu
                  </label>
                  <input
                    id={`${idPrefix}-video-mock`}
                    type="text"
                    value={videoMockName}
                    onChange={(e) => setVideoMockName(e.target.value)}
                    className="w-full rounded-lg border border-cloudBorder bg-white px-3 py-2 font-mono text-xs text-ink focus:border-sealVermilion focus:outline-none"
                  />
                </div>
              )}

              {nextStep.requiresDeliveryProofMock && (
                <div>
                  <label
                    htmlFor={`${idPrefix}-delivery-proof`}
                    className="mb-1 flex items-center gap-1 text-[11px] text-ink/75"
                  >
                    <Camera className="h-3.5 w-3.5 text-sealVermilion" />
                    Tên file ảnh bàn giao giả lập
                  </label>
                  <input
                    id={`${idPrefix}-delivery-proof`}
                    type="text"
                    value={deliveryProofName}
                    onChange={(e) => setDeliveryProofName(e.target.value)}
                    className="w-full rounded-lg border border-cloudBorder bg-white px-3 py-2 font-mono text-xs text-ink focus:border-sealVermilion focus:outline-none"
                  />
                </div>
              )}

              <div className={nextStep.requiresVideoMock || nextStep.requiresDeliveryProofMock ? '' : 'sm:col-span-2'}>
                <label htmlFor={`${idPrefix}-step-note`} className="mb-1 block text-[11px] text-ink/75">
                  Ghi chú chuyển trạng thái (tuỳ chọn)
                </label>
                <input
                  id={`${idPrefix}-step-note`}
                  type="text"
                  value={operatorNote}
                  onChange={(e) => setOperatorNote(e.target.value)}
                  placeholder={nextStep.defaultNote}
                  className="w-full rounded-lg border border-cloudBorder bg-white px-3 py-2 text-xs text-ink focus:border-sealVermilion focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleAdvanceStep}
              className="inline-flex items-center gap-2 rounded-lg bg-sealVermilion px-4 py-2 text-xs font-semibold text-ricePaper transition hover:bg-crimsonAccent"
            >
              <ArrowRight className="h-4 w-4" />
              {nextStep.buttonLabel}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            Đơn hàng đã ở trạng thái kết thúc ({ORDER_STATUS_LABELS[order.order_status]}).
          </div>
        )}
      </div>

      {/* Audit Log Toggle */}
      <div className="mt-3">
        <button
          type="button"
          onClick={() => setShowLogs((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink/70 transition hover:text-sealVermilion"
        >
          <History className="h-3.5 w-3.5" />
          {showLogs ? 'Ẩn' : 'Xem'} lịch sử thao tác ({order.status_logs.length})
        </button>

        {showLogs && (
          <div className="mt-2 space-y-1.5 rounded-xl border border-cloudBorder/80 bg-white p-3">
            {order.status_logs.map((log, index) => (
              <div
                key={`${order.order_code}-log-${index}`}
                className="flex flex-col gap-0.5 border-b border-cloudBorder/40 pb-1.5 text-xs last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <span className="font-semibold text-ink">{log.updated_by_label}</span>{' '}
                  <span className="text-ink/50">→</span>{' '}
                  <span className="font-medium text-sealVermilion">
                    {ORDER_STATUS_LABELS[log.to_status]}
                  </span>
                  <span className="text-ink/70"> — {log.note}</span>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-ink/50">
                  {formatShortDateTime(log.changed_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
