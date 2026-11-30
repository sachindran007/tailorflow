import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  PackageCheck,
  PackageOpen,
  Phone,
  Search,
  X,
} from 'lucide-react';
import {
  DueBreakdownChart,
  InProcessTrendChart,
  ServiceDistributionChart,
} from '../components/OrderCharts';
import { formatDisplayDate, formatInr, getDeliveryCountdown } from '../lib/api';
import { AnalyticsResponse, Order, OrderStatus } from '../types';

interface InProcessOrdersPageProps {
  orders: Order[];
  analytics: AnalyticsResponse | null;
  loading: boolean;
  updatingOrderId: string | null;
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
}

const URGENCY_BADGE_STYLES = {
  overdue: 'bg-[#DF5F67]/15 text-[#FCA5A5] border-[#DF5F67]/30',
  soon: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30',
  normal: 'bg-[#05B169]/15 text-[#6EE7B7] border-[#05B169]/30',
};

export function InProcessOrdersPage({
  orders,
  analytics,
  loading,
  updatingOrderId,
  onUpdateStatus,
}: InProcessOrdersPageProps) {
  const [search, setSearch] = useState('');

  const inProgressOrders = useMemo(
    () => orders.filter((o) => o.status === 'In Progress'),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inProgressOrders;
    return inProgressOrders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerMobile.toLowerCase().includes(q)
    );
  }, [inProgressOrders, search]);

  const liveBreakdown = useMemo(() => {
    if (analytics?.inProgressBreakdown) {
      return analytics.inProgressBreakdown;
    }

    let dueSoon = 0;
    let onTrack = 0;
    const svcMap = new Map<string, { serviceName: string; qty: number; revenueInr: number }>();

    for (const order of inProgressOrders) {
      const countdown = getDeliveryCountdown(order.deliveryDate);
      if (countdown.urgency === 'overdue' || countdown.urgency === 'soon') {
        dueSoon += 1;
      } else {
        onTrack += 1;
      }

      for (const item of order.items) {
        const entry = svcMap.get(item.serviceName) ?? {
          serviceName: item.serviceName,
          qty: 0,
          revenueInr: 0,
        };
        entry.qty += item.qty;
        entry.revenueInr += item.qty * item.priceInr;
        svcMap.set(item.serviceName, entry);
      }
    }

    return {
      total: inProgressOrders.length,
      dueSoon,
      onTrack,
      serviceDistribution: Array.from(svcMap.values()).sort(
        (a, b) => b.qty - a.qty || b.revenueInr - a.revenueInr
      ),
    };
  }, [analytics, inProgressOrders]);

  const stageTotalInr = useMemo(
    () => filteredOrders.reduce((sum, o) => sum + o.totalInr, 0),
    [filteredOrders]
  );

  const periodLabel = analytics
    ? analytics.period === 'monthly'
      ? `Month ${String(analytics.month).padStart(2, '0')}/${analytics.year} daily volume`
      : `Year ${analytics.year} monthly volume`
    : 'Current period volume';

  return (
    <div className="w-full max-w-full min-w-0 divide-y divide-white/[0.08]">
      {/* Header Summary */}
      <section className="flex flex-col gap-3 px-3 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="break-words text-lg font-semibold text-white sm:text-xl">
              In-Process Orders &amp; Analysis
            </h2>
            <span className="shrink-0 rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/15 px-2.5 py-0.5 text-xs font-semibold text-[#FBBF24]">
              {inProgressOrders.length} active
            </span>
          </div>
          <p className="mt-1 break-words text-xs text-[#8A919E] sm:text-sm">
            Live stitching workload, service demand breakdown, and delivery countdowns
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/25 bg-[#F59E0B]/10 px-4 py-2.5 sm:justify-end">
          <span className="text-xs font-medium text-[#FBBF24]">Active Value</span>
          <span className="text-base font-bold text-white">{formatInr(stageTotalInr)}</span>
        </div>
      </section>

      {/* Analysis & Graph Section */}
      <section aria-label="In-Process order analysis" className="min-w-0 space-y-4 px-3 py-5 sm:px-6">
        <InProcessTrendChart
          data={analytics?.timeSeries ?? []}
          periodLabel={periodLabel}
        />

        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
          <ServiceDistributionChart
            title="In-Progress Services"
            subtitle="Garment types currently on the stitching floor"
            items={liveBreakdown.serviceDistribution}
            barColorClass="bg-[#F59E0B]"
          />

          <DueBreakdownChart breakdown={liveBreakdown} />
        </div>
      </section>

      {/* Search Bar */}
      <section className="px-3 py-4 sm:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919E]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search in-process orders by customer name, mobile, or order #..."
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

      {/* In-Process Order List */}
      <section className="px-3 py-5 sm:px-6">
        {loading && orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0E1013] py-14 text-[#8A919E]">
            <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#0052FF]" />
            <p className="text-sm">Loading in-process orders...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] bg-[#0E1013] px-4 py-14 text-center">
            <PackageOpen className="mb-3 h-10 w-10 text-[#5B616E]" />
            <h3 className="text-base font-semibold text-white">No orders in progress</h3>
            <p className="mt-1 max-w-sm text-sm text-[#8A919E]">
              {search
                ? 'Try clearing your search filter.'
                : 'Move an order from New Orders to start stitching work.'}
            </p>
          </div>
        ) : (
          <>
            {/* Laptop Feed Rows */}
            <div className="hidden space-y-4 md:block">
              {filteredOrders.map((order) => {
                const isUpdating = updatingOrderId === order._id;
                const countdown = getDeliveryCountdown(order.deliveryDate);
                const totalPieces = order.items.reduce((sum, i) => sum + i.qty, 0);

                return (
                  <article
                    key={order._id}
                    className="flex min-w-0 items-stretch gap-4 rounded-2xl border border-white/[0.08] bg-[#0E1013] p-4 transition hover:border-white/[0.16] lg:gap-5"
                  >
                    <div className="flex w-36 shrink-0 flex-col justify-between rounded-xl border border-[#F59E0B]/25 bg-gradient-to-br from-[#F59E0B]/20 via-[#F59E0B]/5 to-[#141519] p-3 lg:w-44 lg:p-3.5">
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
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            URGENCY_BADGE_STYLES[countdown.urgency]
                          }`}
                        >
                          <Clock className="h-2.5 w-2.5 shrink-0" />
                          {countdown.label}
                        </span>
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                      <div className="flex w-full min-w-0 flex-nowrap items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-2">
                            <h3 className="min-w-0 truncate text-base font-semibold text-white">
                              {order.customerName}
                            </h3>
                            <span className="shrink-0 whitespace-nowrap rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#FBBF24]">
                              {totalPieces} {totalPieces === 1 ? 'piece' : 'pieces'}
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

                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => onUpdateStatus(order._id, 'Ready')}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#05B169] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#049658] active:scale-[0.98] disabled:opacity-60 sm:text-sm"
                        >
                          {isUpdating ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                          ) : (
                            <PackageCheck className="h-4 w-4 shrink-0" />
                          )}
                          <span className="lg:hidden">Mark Ready</span>
                          <span className="hidden lg:inline">Mark Ready for Delivery</span>
                        </button>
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
                const totalPieces = order.items.reduce((sum, i) => sum + i.qty, 0);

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
                        <div>
                          <span
                            className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              URGENCY_BADGE_STYLES[countdown.urgency]
                            }`}
                          >
                            <Clock className="h-2.5 w-2.5 shrink-0" />
                            {countdown.label}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-white/[0.08] pt-3">
                      <p className="mb-1.5 text-xs font-medium text-[#8A919E]">
                        {totalPieces} {totalPieces === 1 ? 'garment' : 'garments'} in stitching
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {order.items.map((item, idx) => (
                          <span
                            key={`${order._id}-m-item-${idx}`}
                            className="inline-flex max-w-full items-center break-words rounded-full border border-white/[0.08] bg-[#0A0B0D] px-2.5 py-1 text-xs font-medium text-[#D0D5DD]"
                          >
                            {item.serviceName} × {item.qty} ({formatInr(item.priceInr)})
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 flex w-full min-w-0 flex-nowrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                      <span className="min-w-0 truncate text-xs text-[#8A919E]">
                        {totalPieces} {totalPieces === 1 ? 'garment' : 'garments'} in stitching
                      </span>
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => onUpdateStatus(order._id, 'Ready')}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#05B169] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#049658] active:scale-[0.98] disabled:opacity-60 sm:px-4 sm:py-2 sm:text-sm"
                      >
                        {isUpdating ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        )}
                        <span className="sm:hidden">Mark Ready</span>
                        <span className="hidden sm:inline">Mark Ready for Delivery</span>
                      </button>
                    </div>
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
