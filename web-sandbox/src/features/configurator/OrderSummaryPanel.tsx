import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Eye,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { formatVnd } from '../../lib/pricing';
import type { PaymentMethod, PricingBreakdown, ServiceType, VisualizerMode } from '../../types';

interface OrderSummaryPanelProps {
  serviceType: ServiceType;
  selectedTitle: string;
  sizeSummary: string;
  pricing: PricingBreakdown;
  paymentMethod: PaymentMethod;
  visualizerMode: VisualizerMode;
  visualizerLink: string;
  onFixShippingToHcm: () => void;
  onSubmit: () => void;
  submitError: string | null;
}

export function OrderSummaryPanel({
  serviceType,
  selectedTitle,
  sizeSummary,
  pricing,
  paymentMethod,
  visualizerMode,
  visualizerLink,
  onFixShippingToHcm,
  onSubmit,
  submitError,
}: OrderSummaryPanelProps) {
  const isB2B = serviceType === 'b2b_bulk';
  const showDepositLine =
    !pricing.requiresConsultation && paymentMethod === 'deposit_30_cod';

  return (
    <aside className="space-y-4 lg:sticky lg:top-24">
      <div className="rounded-2xl border border-cloudBorder bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-2 border-b border-cloudBorder pb-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sealVermilion">
              Tóm tắt đơn Sandbox v1
            </span>
            <h3 className="mt-0.5 font-serif text-xl font-semibold text-ink">
              {selectedTitle}
            </h3>
            <p className="mt-0.5 text-xs text-ink/65">{sizeSummary}</p>
          </div>
          <span className="shrink-0 rounded-full bg-ricePaper px-2.5 py-1 text-[10px] font-semibold text-ink/80">
            SL: {pricing.quantity}
          </span>
        </div>

        {/* Price breakdown */}
        {pricing.requiresConsultation ? (
          <div className="my-4 rounded-xl border border-amber-300/70 bg-amber-50/70 p-3.5 text-xs text-amber-950">
            <div className="font-semibold">
              {isB2B ? 'Báo giá tư vấn B2B' : 'Chờ tư vấn kích thước riêng'}
            </div>
            <p className="mt-1 leading-relaxed text-amber-900/80">
              Đơn sẽ được tạo ở trạng thái{' '}
              <span className="font-mono font-semibold">pending_consultation</span>{' '}
              để chủ xưởng lên báo giá trọn gói và tiến độ.
            </p>
          </div>
        ) : (
          <dl className="my-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink/70">Đơn giá cơ bản</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {formatVnd(pricing.unitBasePriceVnd)}
              </dd>
            </div>
            {serviceType === 'blindbox_reading' && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink/70">Phụ phí Nhìn người cho chữ</dt>
                <dd className="font-semibold text-emerald-700">+0đ</dd>
              </div>
            )}
            {pricing.doubleFrameSurchargePerUnitVnd > 0 && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink/70">Phụ phí khung đôi</dt>
                <dd className="font-semibold tabular-nums text-ink">
                  +{formatVnd(pricing.doubleFrameSurchargePerUnitVnd)} / khung
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink/70">Số lượng</dt>
              <dd className="font-semibold tabular-nums text-ink">× {pricing.quantity}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink/70">Tạm tính tranh/vật phẩm</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {formatVnd(pricing.netRevenueVnd)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink/70">Phí vận chuyển</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {pricing.shippingFeeChargedVnd === 0
                  ? 'Miễn phí (0đ)'
                  : formatVnd(pricing.shippingFeeChargedVnd)}
              </dd>
            </div>
            <p className="text-[11px] leading-snug text-ink/55">{pricing.shippingNote}</p>

            <div className="border-t border-cloudBorder pt-3">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-sm font-semibold text-ink">Tổng thanh toán</dt>
                <dd className="font-serif text-2xl font-bold tabular-nums text-sealVermilion">
                  {formatVnd(pricing.totalPayableVnd)}
                </dd>
              </div>
            </div>

            {showDepositLine ? (
              <div className="rounded-lg bg-ricePaper p-2.5 text-[11px] space-y-1">
                <div className="flex justify-between">
                  <span className="text-ink/70">Cọc trước 30%</span>
                  <span className="font-semibold tabular-nums text-ink">
                    {formatVnd(pricing.depositRequiredVnd)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink/70">Còn lại thu COD khi nhận</span>
                  <span className="font-semibold tabular-nums text-ink">
                    {formatVnd(pricing.codAmountVnd)}
                  </span>
                </div>
              </div>
            ) : paymentMethod === 'prepaid_100' ? (
              <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-2.5 py-2 text-[11px] text-emerald-900">
                <span>Trả trước 100% (mô phỏng)</span>
                <span className="font-semibold tabular-nums">
                  {formatVnd(pricing.depositRequiredVnd)}
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-lg bg-ricePaper px-2.5 py-2 text-[11px] text-ink/80">
                <span>Thanh toán COD khi nhận hàng</span>
                <span className="font-semibold tabular-nums">
                  {formatVnd(pricing.codAmountVnd)}
                </span>
              </div>
            )}
          </dl>
        )}

        {/* SLA & warranty policy */}
        <div className="space-y-1.5 border-t border-cloudBorder pt-3 text-[11px] text-ink/70">
          <div className="flex items-start gap-2">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sealVermilion" />
            <span>
              <strong className="text-ink">SLA chuẩn:</strong> {pricing.slaLabel}
              {serviceType === 'catalog' ? ' (hàng sẵn ưu tiên giao sớm)' : ''}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
            <span>
              Bảo hành vỡ kính / khung <strong className="text-ink">48h</strong> sau khi nhận (quay video mở kiện).
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink/60" />
            <span>
              Không hoàn cọc sau khi đơn chuyển trạng thái{' '}
              <span className="font-mono font-medium text-ink">writing_started</span>.
            </span>
          </div>
        </div>

        {/* External shipping blocked warning */}
        {pricing.externalShippingBlocked && (
          <div className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
            <div className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>Không thể gửi 3PL ngoại tỉnh</span>
            </div>
            <p className="mt-1 leading-relaxed text-red-800">
              {pricing.externalShippingBlockReason}
            </p>
            <button
              type="button"
              onClick={onFixShippingToHcm}
              className="mt-2.5 w-full rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-800"
            >
              Chuyển sang Giao nội thành TP.HCM
            </button>
          </div>
        )}

        {submitError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {submitError}
          </div>
        )}

        {/* Primary CTA */}
        <button
          type="button"
          onClick={onSubmit}
          disabled={pricing.externalShippingBlocked}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-sealVermilion px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-crimsonAccent disabled:cursor-not-allowed disabled:bg-cloudBorder disabled:text-ink/50"
        >
          <span>
            {isB2B
              ? 'Gửi yêu cầu tư vấn B2B (Sandbox)'
              : 'Hoàn tất đơn Sandbox (Không thu tiền thật)'}
          </span>
          <ArrowRight className="h-4 w-4" />
        </button>

        <p className="mt-2 text-center text-[10px] text-ink/55">
          Không thu tiền thật • Không chuyển hướng Zalo • 0 byte PII rời trình duyệt
        </p>

        {/* Visualizer cross-link */}
        <Link
          to={visualizerLink}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-cloudBorder bg-ricePaper px-3 py-2 text-xs font-semibold text-ink transition hover:border-ink/40 hover:bg-parchment/30"
        >
          <Eye className="h-3.5 w-3.5 text-sealVermilion" />
          Ướm thử lên tường trong Room Visualizer
          {visualizerMode !== 'none' && (
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] text-emerald-800">
              {visualizerMode}
            </span>
          )}
        </Link>
      </div>
    </aside>
  );
}
