import { Link } from 'react-router-dom';
import { Clock, ExternalLink, ShieldCheck, Truck } from 'lucide-react';
import { BRAND_PUBLIC_CONFIG } from '../../data/brandPublicConfig';
import {
  formatVnd,
  HCM_FLAT_SHIPPING_FEE_VND,
  HCM_FREESHIP_THRESHOLD_VND,
  SLA_STANDARD_LABEL,
} from '../../lib/pricing';
import { NAV_ITEMS } from './labels';

export function StorefrontFooter() {
  return (
    <footer className="border-t border-cloudBorder bg-ink text-ricePaper">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          {/* Column 1: Brand + Seal */}
          <div className="md:col-span-5">
            <div className="flex flex-wrap items-center gap-4">
              <img
                src={BRAND_PUBLIC_CONFIG.assets.logoFullWhite}
                alt={BRAND_PUBLIC_CONFIG.brandName}
                width={2582}
                height={1592}
                loading="lazy"
                decoding="async"
                className="h-11 w-auto object-contain"
              />
              <div className="flex items-center gap-2 rounded-xl border border-ricePaper/15 bg-ricePaper px-2.5 py-1.5">
                <img
                  src={BRAND_PUBLIC_CONFIG.assets.sealPrinted}
                  alt={`Triện ${BRAND_PUBLIC_CONFIG.sealText}`}
                  width={740}
                  height={705}
                  loading="lazy"
                  decoding="async"
                  className="h-7 w-7 object-contain"
                />
                <div className="text-left leading-tight">
                  <span className="block text-[9px] uppercase tracking-wider text-ink/70">
                    Triện ấn
                  </span>
                  <span className="font-serif text-sm font-semibold text-crimsonAccent">
                    {BRAND_PUBLIC_CONFIG.sealText}
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-4 max-w-md text-xs leading-relaxed text-ricePaper/75">
              {BRAND_PUBLIC_CONFIG.brandName} — không gian trưng bày số, cấu hình tác phẩm
              và thử nghiệm phân tích sản phẩm end-to-end.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-parchment">
              <span>{BRAND_PUBLIC_CONFIG.maskedPhone}</span>
              <span aria-hidden="true">•</span>
              <span>{BRAND_PUBLIC_CONFIG.maskedAddress}</span>
              <span aria-hidden="true">•</span>
              <a
                href={BRAND_PUBLIC_CONFIG.githubRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline decoration-parchment/50 underline-offset-4 transition-colors hover:text-ricePaper hover:decoration-ricePaper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-parchment"
              >
                Mã nguồn &amp; Phương pháp
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Column 2: Navigation */}
          <div className="md:col-span-3">
            <h3 className="font-serif text-lg font-semibold text-ricePaper">
              Điều hướng
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-ricePaper/75">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="rounded-sm transition-colors hover:text-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-parchment"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Service Commitments */}
          <div className="md:col-span-4">
            <h3 className="font-serif text-lg font-semibold text-ricePaper">
              Cam kết trưng bày & vận hành
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs text-ricePaper/80">
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-parchment" aria-hidden="true" />
                <span>
                  SLA hoàn thiện tiêu chuẩn:{' '}
                  <strong className="text-ricePaper">{SLA_STANDARD_LABEL}</strong> (tính từ khi
                  xác nhận đơn / cọc mô phỏng).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-parchment" aria-hidden="true" />
                <span>
                  Bảo hành vỡ kính / khung trong{' '}
                  <strong className="text-ricePaper">48h</strong> sau khi nhận hàng (mô phỏng
                  quy trình đối soát).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-parchment" aria-hidden="true" />
                <span>
                  Freeship nội thành TP.HCM đơn từ{' '}
                  <strong className="text-ricePaper">
                    {formatVnd(HCM_FREESHIP_THRESHOLD_VND)}
                  </strong>{' '}
                  (dưới mức đồng giá {formatVnd(HCM_FLAT_SHIPPING_FEE_VND)}). Ngoại tỉnh
                  freeship khi trả trước 100%.
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Zero-PII & Non-Commercial Disclaimer */}
        <div className="mt-10 flex flex-col gap-3 border-t border-ricePaper/15 pt-6 text-[11px] leading-relaxed text-ricePaper/75 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <strong className="text-parchment">Tuyên bố phi thương mại (Zero-PII):</strong>{' '}
            Đây là Portfolio & Analytics Sandbox phục vụ nghiên cứu UX, dữ liệu và vận hành.
            Không thu tiền thật, không có liên kết mua bán ngoài hệ thống, và 0 byte PII rời
            trình duyệt của bạn.
          </p>
          <p className="shrink-0 text-ricePaper/70">
            © 2026 {BRAND_PUBLIC_CONFIG.shortName} Sandbox
          </p>
        </div>
      </div>
    </footer>
  );
}
