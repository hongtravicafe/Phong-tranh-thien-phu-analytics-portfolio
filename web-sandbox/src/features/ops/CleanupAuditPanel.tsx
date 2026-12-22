import { Clock, Database, ShieldCheck, Trash2 } from 'lucide-react';
import { useCleanupLogs } from '../../lib/storage';
import { CLEANUP_LAYER_LABELS, formatShortDateTime } from './constants';

export function CleanupAuditPanel() {
  const logs = useCleanupLogs();

  return (
    <section className="rounded-2xl border border-cloudBorder bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-2 border-b border-cloudBorder/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sealVermilion">
            <ShieldCheck className="h-4 w-4" />
            PII Cleanup Audit Log &amp; 2-Layer Retention
          </div>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
            Nhật ký xóa ảnh chân dung Blind-box
          </h2>
        </div>
        <span className="rounded-full bg-ricePaper px-3 py-1 text-xs font-semibold text-ink border border-cloudBorder">
          Tổng bản ghi: {logs.length}
        </span>
      </div>

      {/* Retention Architecture Explanation */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/50 p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-ink">
            <Clock className="h-3.5 w-3.5 text-sealVermilion" />
            15–30 ngày App Cron
          </div>
          <p className="mt-1 text-ink/70">
            Tác vụ định kỳ tự động dọn ảnh tham chiếu sau khi hoàn tất bàn giao tác phẩm.
          </p>
        </div>
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/50 p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-ink">
            <Database className="h-3.5 w-3.5 text-sealVermilion" />
            60 ngày R2 Lifecycle
          </div>
          <p className="mt-1 text-ink/70">
            Lớp lưới an toàn tầng lưu trữ đám mây tự hủy vĩnh viễn đối tượng quá 60 ngày.
          </p>
        </div>
        <div className="rounded-xl border border-cloudBorder bg-ricePaper/50 p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-ink">
            <Trash2 className="h-3.5 w-3.5 text-sealVermilion" />
            Manual Erasure
          </div>
          <p className="mt-1 text-ink/70">
            Xóa ngay lập tức theo yêu cầu khách hàng hoặc chủ xưởng; ghi log kiểm toán không chứa ảnh.
          </p>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="mt-4 overflow-x-auto">
        {logs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-cloudBorder bg-ricePaper/30 p-6 text-center text-xs text-ink/60">
            Chưa có bản ghi xóa ảnh nào trong phiên sandbox. Thử bấm{' '}
            <strong className="text-ink">&ldquo;Xóa ảnh chân dung ngay (Manual Erasure)&rdquo;</strong>{' '}
            trên đơn Blind-box <code className="font-mono">TP-DEMO-03</code> để kiểm chứng.
          </div>
        ) : (
          <table className="min-w-full divide-y divide-cloudBorder text-left text-xs">
            <thead className="bg-ricePaper/70 text-[11px] uppercase tracking-wider text-ink/65">
              <tr>
                <th className="px-3 py-2 font-semibold">Mã đơn</th>
                <th className="px-3 py-2 font-semibold">Lớp dọn dẹp</th>
                <th className="px-3 py-2 font-semibold">Trạng thái</th>
                <th className="px-3 py-2 font-semibold">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cloudBorder/60 bg-white">
              {logs.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-3 py-2.5 font-mono font-semibold text-ink">
                    {entry.order_code}
                  </td>
                  <td className="px-3 py-2.5 text-ink/80">
                    {CLEANUP_LAYER_LABELS[entry.cleanup_layer]}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        entry.status === 'deleted'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {entry.status === 'deleted' ? 'deleted' : 'already_missing (verified)'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-ink/60">
                    {formatShortDateTime(entry.deleted_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
