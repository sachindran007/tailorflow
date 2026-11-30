import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Loader2,
  PackageOpen,
  Phone,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { formatDisplayDate, formatInr, getDeliveryCountdown } from '../lib/api';
import { Order, OrderStatus } from '../types';

interface StageConfig {
  status: Extract<OrderStatus, 'New' | 'Ready' | 'Delivered'>;
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyDescription: string;
  actionLabel?: string;
  nextStatus?: OrderStatus;
  showUrgency?: boolean;
  accentBadgeClass: string;
  tileAccentClass: string;
  actionButtonClass?: string;
}

const STAGE_CONFIGS: Record<'New' | 'Ready' | 'Delivered', StageConfig> = {
  New: {
    status: 'New',
    title: 'New Orders',
    subtitle: 'Newly received orders ready to begin stitching',
    emptyTitle: 'No new orders waiting',
    emptyDescription: 'All incoming orders have been started, or tap "+ New Order" to add one.',
    actionLabel: 'Start Work (Move to In-Process)',
    nextStatus: 'In Progress',
    showUrgency: false,
    accentBadgeClass: 'bg-[#0052FF]/15 text-[#578BFA] border-[#0052FF]/30',
    tileAccentClass: 'from-[#0052FF]/25 via-[#0052FF]/10 to-[#141519] border-[#0052FF]/30',
    actionButtonClass: 'bg-[#0052FF] hover:bg-[#0045D8] text-white',
  },
  Ready: {
    status: 'Ready',
    title: 'Ready for Delivery',
    subtitle: 'Finished garments awaiting customer pickup or delivery',
    emptyTitle: 'No orders ready for pickup',
    emptyDescription: 'Orders marked ready from In-Process will appear here.',
    actionLabel: 'Mark Delivered',
    nextStatus: 'Delivered',
    showUrgency: true,
    accentBadgeClass: 'bg-[#05B169]/15 text-[#05B169] border-[#05B169]/30',
    tileAccentClass: 'from-[#05B169]/25 via-[#05B169]/10 to-[#141519] border-[#05B169]/30',
    actionButtonClass: 'bg-[#05B169] hover:bg-[#049658] text-white',
  },
  Delivered: {
    status: 'Delivered',
    title: 'Delivered History',
    subtitle: 'Completed order archive searchable by customer, mobile, or order #',
    emptyTitle: 'No delivered orders yet',
    emptyDescription: 'Completed orders appear here once marked as Delivered.',
    showUrgency: false,
    accentBadgeClass: 'bg-white/[0.08] text-[#D0D5DD] border-white/[0.14]',
    tileAccentClass: 'from-white/[0.08] via-white/[0.03] to-[#141519] border-white/[0.1]',
  },
};

const URGENCY_BADGE_STYLES = {
  overdue: 'bg-[#DF5F67]/15 text-[#FCA5A5] border-[#DF5F67]/30',
  soon: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30',
  normal: 'bg-white/[0.06] text-[#8A919E] border-white/[0.1]',
};

interface OrderStagePageProps {
  stage: 'New' | 'Ready' | 'Delivered';
  orders: Order[];
  loading: boolean;
  updatingOrderId: string | null;
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  onOpenNewOrder: () => void;
}

export function OrderStagePage({
  stage,
  orders,
  loading,
  updatingOrderId,
  onUpdateStatus,
  onOpenNewOrder,
}: OrderStagePageProps) {
  const config = STAGE_CONFIGS[stage];
  const [search, setSearch] = useState('');

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const stageOrders = orders.filter((o) => o.status === config.status);
    if (!q) return stageOrders;
    return stageOrders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerMobile.toLowerCase().includes(q)
    );
  }, [orders, config.status, search]);

  const stageTotalInr = useMemo(
    () => filteredOrders.reduce((sum, o) => sum + o.totalInr, 0),
    [filteredOrders]
  );

  return (
    <div className="w-full max-w-full min-w-0 divide-y divide-white/[0.08]">
      {/* Stage Header Summary */}
      <section className="flex flex-col gap-3 px-3 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="break-words text-lg font-semibold text-white sm:text-xl">
              {config.title}
            </h2>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.accentBadgeClass}`}
            >
              {filteredOrders.length}
            </span>
          </div>
          <p className="mt-1 break-words text-xs text-[#8A919E] sm:text-sm">{config.subtitle}</p>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#141519] px-4 py-2.5 sm:justify-end">
          <span className="text-xs font-medium text-[#8A919E]">Stage Value</span>
          <span className="text-base font-bold text-white">{formatInr(stageTotalInr)}</span>
        </div>
      </section>

      {/* Quick Search */}
      <section className="px-3 py-4 sm:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919E]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${config.title.toLowerCase()} by name, 10-digit mobile, or order #...`}
            className="w-full rounded-xl border border-white/[0.1] bg-[#141519] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-[#5B616E] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/30"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#8A919E] hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {/* Orders Feed */}
      <section className="px-3 py-5 sm:px-6">
        {loading && orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0E1013] py-14 text-[#8A919E]">
            <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#0052FF]" />
            <p className="text-sm">Loading {config.title.toLowerCase()}...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] bg-[#0E1013] px-4 py-14 text-center">
            <PackageOpen className="mb-3 h-10 w-10 text-[#5B616E]" />
            <h3 className="text-base font-semibold text-white">{config.emptyTitle}</h3>
            <p className="mt-1 max-w-sm text-sm text-[#8A919E]">
              {search ? 'Try clearing your search query.' : config.emptyDescription}
            </p>
            {stage === 'New' && !search && (
              <button
                type="button"
                onClick={onOpenNewOrder}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#0052FF] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0045D8]"
              >
                <Plus className="h-4 w-4" />
                New Order
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Laptop Feed Rows (mirrors reference feed item cards) */}
            <div className="hidden space-y-4 md:block">
              {filteredOrders.map((order) => {
                const isUpdating = updatingOrderId === order._id;
                const countdown = getDeliveryCountdown(order.deliveryDate);

                return (
                  <article
                    key={order._id}
                    className="flex min-w-0 items-stretch gap-4 rounded-2xl border border-white/[0.08] bg-[#0E1013] p-4 transition hover:border-white/[0.16] lg:gap-5"
                  >
                    <div
                      className={`flex w-36 shrink-0 flex-col justify-between rounded-xl border bg-gradient-to-br p-3 lg:w-44 lg:p-3.5 ${config.tileAccentClass}`}
                    >
                      <span className="truncate font-mono text-xs font-semibold text-white">
                        #{order.orderNumber}
                      </span>
                      <p className="my-2 text-lg font-bold tracking-tight text-white lg:text-xl">
                        {formatInr(order.totalInr)}
                      </p>
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#D0D5DD]">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#8A919E]" />
                          <span className="truncate">{formatDisplayDate(order.deliveryDate)}</span>
                        </div>
                        {config.showUrgency && (
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              URGENCY_BADGE_STYLES[countdown.urgency]
                            }`}
                          >
                            {countdown.label}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                      <div className="flex w-full min-w-0 flex-nowrap items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-2">
                            <h3 className="min-w-0 truncate text-base font-semibold text-white">
                              {order.customerName}
                            </h3>
                            <span
                              className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${config.accentBadgeClass}`}
                            >
                              {order.status}
                            </span>
                          </div>
                          <a
                            href={`tel:${order.customerMobile}`}
                            className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#8A919E] hover:text-[#578BFA]"
                          >
                            <Phone className="h-3.5 w-3.5 shrink-0" />
                            <span>{order.customerMobile}</span>
                          </a>
                        </div>

                        {config.actionLabel && config.nextStatus ? (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => onUpdateStatus(order._id, config.nextStatus!)}
                            className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] disabled:opacity-60 sm:text-sm ${config.actionButtonClass}`}
                          >
                            {isUpdating ? (
                              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                            ) : stage === 'New' ? (
                              <Sparkles className="h-4 w-4 shrink-0" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                            )}
                            {stage === 'New' ? (
                              <>
                                <span className="lg:hidden">Start Work</span>
                                <span className="hidden lg:inline">{config.actionLabel}</span>
                              </>
                            ) : (
                              <span>{config.actionLabel}</span>
                            )}
                          </button>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-[#1E2026] px-3 py-1 text-xs font-semibold text-[#D0D5DD]">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#05B169]" />
                            Delivered
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {order.items.map((item, idx) => (
                          <span
                            key={`${order._id}-item-${idx}`}
                            className="inline-flex items-center rounded-full border border-white/[0.08] bg-[#1E2026]/80 px-2.5 py-1 text-xs text-[#D0D5DD]"
                          >
                            {item.serviceName} × {item.qty}
                            <span className="ml-1.5 text-[#8A919E]">
                              {formatInr(item.priceInr)}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Mobile Cards */}
            <div className="block space-y-3 md:hidden">
              {filteredOrders.map((order) => {
                const isUpdating = updatingOrderId === order._id;
                const countdown = getDeliveryCountdown(order.deliveryDate);

                return (
                  <article
                    key={order._id}
                    className="min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#141519] p-3.5 sm:p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-xs font-semibold text-[#578BFA]">
                          #{order.orderNumber}
                        </p>
                        <h3 className="mt-0.5 break-words text-base font-semibold text-white">
                          {order.customerName}
                        </h3>
                        <a
                          href={`tel:${order.customerMobile}`}
                          className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#8A919E] hover:text-[#578BFA]"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          <span>{order.customerMobile}</span>
                        </a>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-lg font-bold text-white">
                          {formatInr(order.totalInr)}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium text-[#D0D5DD]">
                          <Calendar className="h-3 w-3 shrink-0 text-[#8A919E]" />
                          {formatDisplayDate(order.deliveryDate)}
                        </span>
                        {config.showUrgency && (
                          <div>
                            <span
                              className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                URGENCY_BADGE_STYLES[countdown.urgency]
                              }`}
                            >
                              {countdown.label}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/[0.08] pt-3">
                      {order.items.map((item, idx) => (
                        <span
                          key={`${order._id}-m-item-${idx}`}
                          className="inline-flex max-w-full items-center break-words rounded-full border border-white/[0.08] bg-[#0A0B0D] px-2.5 py-1 text-xs font-medium text-[#D0D5DD]"
                        >
                          {item.serviceName} × {item.qty} ({formatInr(item.priceInr)})
                        </span>
                      ))}
                    </div>

                    {config.actionLabel && config.nextStatus && (
                      <div className="mt-3 flex w-full min-w-0 flex-nowrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                        <span className="min-w-0 truncate text-xs text-[#8A919E]">
                          {order.items.reduce((sum, i) => sum + i.qty, 0)} items •{' '}
                          {order.status}
                        </span>
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => onUpdateStatus(order._id, config.nextStatus!)}
                          className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] disabled:opacity-60 sm:px-4 sm:py-2 sm:text-sm ${config.actionButtonClass}`}
                        >
                          {isUpdating ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                          ) : (
                            <ArrowRight className="h-4 w-4 shrink-0" />
                          )}
                          {stage === 'New' ? (
                            <>
                              <span className="sm:hidden">Start Work</span>
                              <span className="hidden sm:inline lg:hidden">Start Work</span>
                              <span className="hidden lg:inline">{config.actionLabel}</span>
                            </>
                          ) : (
                            <span>{config.actionLabel}</span>
                          )}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
