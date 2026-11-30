import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Loader2,
  PackageCheck,
  Sparkles,
} from 'lucide-react';
import {
  OrderPerformanceLineChart,
  OrderVolumeChart,
  ServiceDistributionChart,
} from '../components/OrderCharts';
import { formatInr } from '../lib/api';
import { AnalyticsPeriod, AnalyticsResponse, AppRoute, OrderStatus, User } from '../types';

interface DashboardPageProps {
  user: User;
  analytics: AnalyticsResponse | null;
  loading: boolean;
  period: AnalyticsPeriod;
  year: number;
  month: number;
  onChangePeriod: (period: AnalyticsPeriod) => void;
  onChangeYear: (year: number) => void;
  onChangeMonth: (month: number) => void;
  onNavigate: (route: AppRoute) => void;
}

const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

interface ReportCardConfig {
  status: OrderStatus;
  title: string;
  subtitle: string;
  route: AppRoute;
  cardClass: string;
  iconBgClass: string;
  countClass: string;
  Icon: typeof Sparkles;
}

const REPORT_CARDS: ReportCardConfig[] = [
  {
    status: 'New',
    title: 'New Orders',
    subtitle: 'Booked & waiting to start',
    route: '/orders/new-stage',
    cardClass: 'border-[#0052FF]/30 bg-[#0E1013] hover:border-[#0052FF]/60 hover:bg-[#141519]',
    iconBgClass: 'bg-[#0052FF]/15 text-[#578BFA]',
    countClass: 'text-[#578BFA]',
    Icon: Sparkles,
  },
  {
    status: 'In Progress',
    title: 'In-Process Orders',
    subtitle: 'Currently on stitching floor',
    route: '/orders/in-process',
    cardClass: 'border-[#F59E0B]/30 bg-[#0E1013] hover:border-[#F59E0B]/60 hover:bg-[#141519]',
    iconBgClass: 'bg-[#F59E0B]/15 text-[#FBBF24]',
    countClass: 'text-[#FBBF24]',
    Icon: Clock,
  },
  {
    status: 'Ready',
    title: 'Ready for Delivery',
    subtitle: 'Awaiting customer pickup',
    route: '/orders/delivery',
    cardClass: 'border-[#05B169]/30 bg-[#0E1013] hover:border-[#05B169]/60 hover:bg-[#141519]',
    iconBgClass: 'bg-[#05B169]/15 text-[#05B169]',
    countClass: 'text-[#05B169]',
    Icon: PackageCheck,
  },
  {
    status: 'Delivered',
    title: 'Delivered Orders',
    subtitle: 'Completed & handed over',
    route: '/orders/delivered',
    cardClass: 'border-white/[0.1] bg-[#0E1013] hover:border-white/[0.22] hover:bg-[#141519]',
    iconBgClass: 'bg-white/[0.08] text-[#D0D5DD]',
    countClass: 'text-white',
    Icon: CheckCircle2,
  },
];

export function DashboardPage({
  user,
  analytics,
  loading,
  period,
  year,
  month,
  onChangePeriod,
  onChangeYear,
  onChangeMonth,
  onNavigate,
}: DashboardPageProps) {
  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];

  const periodTitle =
    period === 'monthly'
      ? `${MONTH_OPTIONS.find((m) => m.value === month)?.label || ''} ${year}`
      : `Year ${year}`;

  const totalCount = analytics?.totals.count ?? 0;
  const completedCount =
    (analytics?.byStatus.Ready.count ?? 0) + (analytics?.byStatus.Delivered.count ?? 0);
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="w-full max-w-full min-w-0 divide-y divide-white/[0.08]">
      {/* Hero Overview & Period Controls (mirrors reference Welcome + Progress + Controls) */}
      <section className="px-3 py-5 sm:px-6 sm:py-6">
        <p className="text-xs font-medium text-[#8A919E]">Welcome, {user.username}</p>

        <div className="mt-2 flex items-center gap-2 text-xs font-medium text-[#D0D5DD]">
          <BarChart3 className="h-4 w-4 shrink-0 text-[#578BFA]" />
          <span>{period === 'monthly' ? 'Monthly status report' : 'Yearly status report'}</span>
        </div>

        <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="break-words text-xl font-semibold tracking-tight text-white sm:text-2xl">
              {periodTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#8A919E]">
              {totalCount} total orders •{' '}
              <span className="font-semibold text-white">
                {formatInr(analytics?.totals.totalInr ?? 0)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Progress Bar */}
            <div className="mr-2 hidden items-center gap-2.5 xl:flex">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#1E2026]">
                <div
                  className="h-full rounded-full bg-[#0052FF] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="text-xs font-medium text-[#8A919E]">
                {completedCount}/{totalCount}
              </span>
            </div>

            {/* Monthly / Yearly Toggle */}
            <div
              role="group"
              aria-label="Report period toggle"
              className="inline-flex rounded-full border border-white/[0.1] bg-[#141519] p-1"
            >
              <button
                type="button"
                onClick={() => onChangePeriod('monthly')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  period === 'monthly'
                    ? 'bg-[#0052FF] text-white'
                    : 'text-[#8A919E] hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => onChangePeriod('yearly')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  period === 'yearly'
                    ? 'bg-[#0052FF] text-white'
                    : 'text-[#8A919E] hover:text-white'
                }`}
              >
                Yearly
              </button>
            </div>

            {period === 'monthly' && (
              <select
                aria-label="Select month"
                value={month}
                onChange={(e) => onChangeMonth(Number(e.target.value))}
                className="rounded-full border border-white/[0.12] bg-[#141519] px-3.5 py-2 text-xs font-semibold text-white focus:border-[#0052FF] focus:outline-none"
              >
                {MONTH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#141519] text-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Select year"
              value={year}
              onChange={(e) => onChangeYear(Number(e.target.value))}
              className="rounded-full border border-white/[0.12] bg-[#141519] px-3.5 py-2 text-xs font-semibold text-white focus:border-[#0052FF] focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y} className="bg-[#141519] text-white">
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Multi-Line Performance Chart (at very top of Report section) */}
        <div className="mt-5">
          {loading && !analytics ? (
            <div className="flex h-[260px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0E1013] text-[#8A919E] sm:h-[320px]">
              <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#0052FF]" />
              <p className="text-sm">Loading {period} performance chart...</p>
            </div>
          ) : (
            <OrderPerformanceLineChart
              data={analytics?.series ?? []}
              period={period}
              periodTitle={periodTitle}
            />
          )}
        </div>

        {/* 4 Status Report Cards */}
        {loading && !analytics ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0E1013] py-14 text-[#8A919E]">
            <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#0052FF]" />
            <p className="text-sm">Loading {period} report...</p>
          </div>
        ) : (
          <div
            aria-label="Status report cards"
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {REPORT_CARDS.map((card) => {
              const metric = analytics?.byStatus[card.status] ?? { count: 0, totalInr: 0 };
              const Icon = card.Icon;

              return (
                <button
                  key={card.status}
                  type="button"
                  onClick={() => onNavigate(card.route)}
                  className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition active:scale-[0.99] ${card.cardClass}`}
                >
                  <div className="flex flex-nowrap items-start justify-between gap-2">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${card.iconBgClass}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#8A919E] transition group-hover:text-[#578BFA]">
                      Open stage
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>

                  <div className="mt-3 min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{card.title}</p>
                    <p className="break-words text-xs text-[#8A919E]">{card.subtitle}</p>
                  </div>

                  <div className="mt-4 flex flex-nowrap items-baseline justify-between gap-2 border-t border-white/[0.08] pt-3">
                    <span className={`shrink-0 whitespace-nowrap text-2xl font-bold ${card.countClass}`}>
                      {metric.count}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-sm font-bold text-white">
                      {formatInr(metric.totalInr)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Order Volume Comparison Chart */}
      <section className="min-w-0 px-3 py-5 sm:px-6">
        <OrderVolumeChart data={analytics?.timeSeries ?? []} period={period} />
      </section>

      {/* Period Top Services */}
      <section className="min-w-0 px-3 py-5 sm:px-6">
        <ServiceDistributionChart
          title="Top Services in Period"
          subtitle={`Most requested tailoring services (${periodTitle})`}
          items={analytics?.serviceDemand ?? []}
          barColorClass="bg-[#0052FF]"
        />
      </section>
    </div>
  );
}
