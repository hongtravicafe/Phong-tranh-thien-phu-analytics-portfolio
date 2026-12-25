import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  PlusCircle,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { formatVnd } from '../../lib/pricing';
import type { SandboxOrder } from '../../types';
import { SERVICE_LABEL_MAP } from './constants';

interface OrderConfirmationProps {
  order: SandboxOrder;
  hasActiveRamPortrait: boolean;
  onDeleteRamPortrait: () => void;
  onStartNew: () => void;
}

export function OrderConfirmation({
  order,
  hasActiveRamPortrait,
  onDeleteRamPortrait,
  onStartNew,
}: OrderConfirmationProps) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-300/80 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          Đơn Sandbox đã ghi nhận cục bộ • 0 byte PII rời trình duyệt
        </span>
        <h2 className="mt-3 font-serif text-3xl font-semibold text-ink">
          Cảm ơn bạn! Mã đơn:{' '}
          <span className="font-mono text-sealVermilion">{order.order_code}</span>
        </h2>
        <p className="mt-2 max-w-lg text-xs leading-relaxed text-ink/70 sm:text-sm">
          Đây là luồng mô phỏng không thu tiền thật. Bạn có thể chuyển ngay sang bảng điều vận để xem vòng đời đơn hàng, cập nhật trạng thái hoặc kiểm tra nhật ký xóa ảnh Blind-box.
        </p>
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-cloudBorder bg-ricePaper/60 p-4 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-ink/55">Loại dịch vụ</dt>
          <dd className="mt-0.5 font-semibold text-ink">
            {SERVICE_LABEL_MAP[order.service_type]}
          </dd>
        </div>
        <div>
          <dt className="text-ink/55">Trạng thái khởi tạo</dt>
          <dd className="mt-0.5">
            <span className="rounded bg-ink px-2 py-0.5 text-[11px] font-semibold text-ricePaper">
              {order.order_status === 'pending_consultation'
                ? 'Cần tư vấn'
                : order.order_status === 'confirmed_awaiting_payment'
                  ? 'Đã ghi nhận · Chờ xác nhận'
                  : order.order_status}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-ink/55">Tác phẩm / Nội dung</dt>
          <dd className="mt-0.5 font-semibold text-ink">{order.artwork_title}</dd>
        </div>
        <div>
          <dt className="text-ink/55">Người nhận Sandbox</dt>
          <dd className="mt-0.5 font-medium text-ink">
            {order.customer_alias} • {order.masked_phone}
          </dd>
        </div>
        <div>
          <dt className="text-ink/55">Khu vực giao hàng</dt>
          <dd className="mt-0.5 font-medium text-ink">
            {order.shipping_province_label}
          </dd>
        </div>
        <div>
          <dt className="text-ink/55">Tổng thanh toán</dt>
          <dd className="mt-0.5 font-bold tabular-nums text-sealVermilion">
            {order.order_status === 'pending_consultation'
              ? 'Chờ báo giá tư vấn'
              : formatVnd(order.net_revenue_vnd + order.shipping_fee_charged_vnd)}
          </dd>
        </div>
      </dl>

      {order.service_type === 'blindbox_reading' && hasActiveRamPortrait && (
        <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 text-xs sm:flex-row sm:items-center">
          <div className="text-amber-950">
            <strong>Ảnh chân dung đang giữ tạm trên RAM trình duyệt.</strong> Bạn có thể xóa ngay bất cứ lúc nào để ghi nhận vào nhật ký PII cleanup.
          </div>
          <button
            type="button"
            onClick={onDeleteRamPortrait}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-sealVermilion bg-white px-3 py-1.5 text-xs font-semibold text-sealVermilion transition hover:bg-sealVermilion hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa ảnh chân dung ngay
          </button>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          to={`/ops?order=${encodeURIComponent(order.order_code)}`}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-sealVermilion px-5 py-3 text-sm font-semibold text-white transition hover:bg-crimsonAccent"
        >
          <ClipboardList className="h-4 w-4" />
          Mở đơn trong /ops?order={order.order_code}
          <ArrowRight className="h-4 w-4" />
        </Link>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-cloudBorder bg-ricePaper px-5 py-3 text-sm font-semibold text-ink transition hover:border-ink/40"
        >
          <PlusCircle className="h-4 w-4" />
          Tạo đơn Sandbox khác
        </button>
      </div>
    </div>
  );
}
