import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Gauge, RotateCcw, ShieldCheck, Users, Filter } from 'lucide-react';
import type { OpsRoleId, OrderStatus, ServiceType } from '../../types';
import { OPS_ACCOUNTS, resetDemoOrders, useSandboxOrders } from '../../lib/storage';
import {
  MONTHLY_WORKSHOP_CAPACITY_CAP,
  OPS_ROLE_STORAGE_KEY,
  ORDER_STATUS_LABELS,
  SERVICE_TYPE_LABELS,
  isActiveProductionOrder,
} from './constants';
import { OrderCard } from './OrderCard';
import { CleanupAuditPanel } from './CleanupAuditPanel';

function loadSavedRoleId(): OpsRoleId {
  if (typeof window === 'undefined') return 'owner';
  try {
    const saved = window.localStorage.getItem(OPS_ROLE_STORAGE_KEY);
    if (saved === 'owner' || saved === 'staff_1' || saved === 'staff_2') {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'owner';
}

export function OpsPage() {
  const [searchParams] = useSearchParams();
  const highlightedOrderCode = searchParams.get('order');

  const orders = useSandboxOrders();
  const [activeRoleId, setActiveRoleId] = useState<OpsRoleId>(() => loadSavedRoleId());
  const [serviceFilter, setServiceFilter] = useState<'ALL' | ServiceType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');

  const activeOperator =
    OPS_ACCOUNTS.find((account) => account.id === activeRoleId) ?? OPS_ACCOUNTS[0];

  const handleRoleChange = (roleId: OpsRoleId) => {
    setActiveRoleId(roleId);
    try {
      window.localStorage.setItem(OPS_ROLE_STORAGE_KEY, roleId);
    } catch {
      // Ignore storage write errors
    }
  };

  const activeProductionCount = useMemo(
    () => orders.filter(isActiveProductionOrder).length,
    [orders]
  );
  const catalogOrderCount = useMemo(
    () => orders.filter((order) => order.service_type === 'catalog').length,
    [orders]
  );
  const capacityPct = Math.min(
    100,
    Math.round((activeProductionCount / MONTHLY_WORKSHOP_CAPACITY_CAP) * 100)
  );

  const filteredOrders = useMemo(() => {
    const list = orders.filter((order) => {
      if (serviceFilter !== 'ALL' && order.service_type !== serviceFilter) return false;
      if (statusFilter !== 'ALL' && order.order_status !== statusFilter) return false;
      return true;
    });
    if (!highlightedOrderCode) return list;
    return [...list].sort((a, b) => {
      if (a.order_code === highlightedOrderCode) return -1;
      if (b.order_code === highlightedOrderCode) return 1;
      return 0;
    });
  }, [orders, serviceFilter, statusFilter, highlightedOrderCode]);

  const availableStatuses = useMemo(() => {
    const set = new Set<OrderStatus>();
    orders.forEach((o) => set.add(o.order_status));
    return Array.from(set);
  }, [orders]);

  return (
    <div className="bg-rice-surface pb-16">
      {/* Header */}
      <div className="border-b border-cloudBorder bg-white/80">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-ricePaper">
                  <ShieldCheck className="h-3.5 w-3.5 text-parchment" />
                  Policy 4A · 3-Role Horizontal Ops Sandbox
                </span>
                <span className="rounded-full border border-cloudBorder bg-ricePaper px-2.5 py-0.5 text-[11px] text-ink/70">
                  Mọi tài khoản ngang quyền xử lý đơn
                </span>
              </div>
              <h1 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                Vận hành &amp; Quản trị xưởng
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-ink/75">
                Phân tách nghiêm ngặt giữa luồng hàng sẵn (<code className="font-mono text-xs">catalog</code>)
                và luồng chế tác (<code className="font-mono text-xs">custom_text</code> /{' '}
                <code className="font-mono text-xs">blindbox_reading</code> /{' '}
                <code className="font-mono text-xs">b2b_bulk</code>). Mọi thao tác đều ghi nhận tên người
                xử lý vào <code className="font-mono text-xs">status_logs</code>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                resetDemoOrders();
                setServiceFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-cloudBorder bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-sealVermilion hover:text-sealVermilion lg:self-auto"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Khôi phục dữ liệu mẫu
            </button>
          </div>

          {/* Role Switcher + Workshop Capacity Meter */}
          <div className="mt-6 grid gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-4 lg:col-span-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Users className="h-4 w-4 text-sealVermilion" />
                Tài khoản vận hành đang kích hoạt (lưu trong localStorage)
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {OPS_ACCOUNTS.map((account) => {
                  const isActive = account.id === activeOperator.id;
                  return (
                    <button
                      key={account.id}
                      type="button"
                      onClick={() => handleRoleChange(account.id)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                        isActive
                          ? 'bg-sealVermilion text-ricePaper shadow-sm'
                          : 'border border-cloudBorder bg-white text-ink/80 hover:border-ink/40'
                      }`}
                    >
                      {account.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-cloudBorder bg-ricePaper/70 p-4 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <Gauge className="h-4 w-4 text-sealVermilion" />
                  Công suất viết của xưởng (tháng hiện tại)
                </div>
                <span className="font-mono text-xs font-bold text-ink">
                  {activeProductionCount} / {MONTHLY_WORKSHOP_CAPACITY_CAP} đơn ({capacityPct}%)
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-cloudBorder/70">
                <div
                  className={`h-full rounded-full transition-all ${
                    capacityPct >= 80 ? 'bg-sealVermilion' : 'bg-ink'
                  }`}
                  style={{ width: `${capacityPct}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-ink/70">
                Chỉ tính đơn chế tác đang mở (không bao gồm <strong className="text-ink">{catalogOrderCount} đơn catalog hàng sẵn</strong> — hàng sẵn không tiêu tốn công suất viết).
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Filters */}
        <div className="flex flex-col gap-3 rounded-2xl border border-cloudBorder bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink/70">
              <Filter className="h-3.5 w-3.5" />
              Dòng dịch vụ:
            </span>
            {(
              ['ALL', 'catalog', 'custom_text', 'blindbox_reading', 'b2b_bulk'] as const
            ).map((svc) => {
              const active = serviceFilter === svc;
              const count =
                svc === 'ALL'
                  ? orders.length
                  : orders.filter((o) => o.service_type === svc).length;
              return (
                <button
                  key={svc}
                  type="button"
                  onClick={() => setServiceFilter(svc)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-ink text-ricePaper'
                      : 'border border-cloudBorder bg-ricePaper/70 text-ink/80 hover:bg-parchment/40'
                  }`}
                >
                  {svc === 'ALL' ? 'Tất cả' : SERVICE_TYPE_LABELS[svc]} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-cloudBorder/60 pt-3">
            <span className="text-xs font-semibold text-ink/70">Trạng thái:</span>
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                statusFilter === 'ALL'
                  ? 'bg-sealVermilion text-ricePaper'
                  : 'border border-cloudBorder bg-white text-ink/75 hover:border-ink/30'
              }`}
            >
              Mọi trạng thái
            </button>
            {availableStatuses.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                  statusFilter === status
                    ? 'bg-sealVermilion text-ricePaper'
                    : 'border border-cloudBorder bg-white text-ink/75 hover:border-ink/30'
                }`}
              >
                {ORDER_STATUS_LABELS[status]}
              </button>
            ))}
          </div>
        </div>

        {/* Orders List */}
        {filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-cloudBorder bg-white/80 p-10 text-center text-sm text-ink/65">
            Không có đơn hàng nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => (
              <OrderCard
                key={order.order_code}
                order={order}
                activeOperator={activeOperator}
                isHighlighted={order.order_code === highlightedOrderCode}
              />
            ))}
          </div>
        )}

        {/* PII Cleanup Audit Panel */}
        <CleanupAuditPanel />
      </div>
    </div>
  );
}
