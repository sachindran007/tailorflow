import { useMemo, useState } from 'react';
import { formatInr } from '../lib/api';
import {
  AnalyticsSeriesPoint,
  InProgressBreakdown,
  ServiceDemandItem,
  TimeSeriesPoint,
} from '../types';

type SeriesKey = 'newCount' | 'inProgressCount' | 'readyCount' | 'deliveredCount';

interface SeriesConfig {
  key: SeriesKey;
  label: string;
  color: string;
}

const PERFORMANCE_SERIES: SeriesConfig[] = [
  { key: 'newCount', label: 'New Orders', color: '#2563EB' },
  { key: 'inProgressCount', label: 'In-Process', color: '#D97706' },
  { key: 'readyCount', label: 'Ready for Delivery', color: '#7C3AED' },
  { key: 'deliveredCount', label: 'Delivered', color: '#059669' },
];

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = (prev.x + curr.x) / 2;
    path += ` C ${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return path;
}

interface OrderPerformanceLineChartProps {
  data: AnalyticsSeriesPoint[];
  period: 'monthly' | 'yearly';
  periodTitle: string;
}

export function OrderPerformanceLineChart({
  data,
  period,
  periodTitle,
}: OrderPerformanceLineChartProps) {
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
    newCount: true,
    inProgressCount: true,
    readyCount: true,
    deliveredCount: true,
  });
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  function toggleSeries(key: SeriesKey) {
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const activeSeriesList = useMemo(
    () => PERFORMANCE_SERIES.filter((s) => visible[s.key]),
    [visible]
  );

  const maxCount = useMemo(() => {
    let maxVal = 1;
    for (const point of data) {
      for (const s of activeSeriesList) {
        if (point[s.key] > maxVal) {
          maxVal = point[s.key];
        }
      }
    }
    return maxVal;
  }, [data, activeSeriesList]);

  const width = 600;
  const height = 240;

  const yTicks = useMemo(() => {
    const mid = Math.ceil(maxCount / 2);
    return Array.from(new Set([maxCount, mid, 0])).sort((a, b) => b - a);
  }, [maxCount]);

  const xStep = data.length > 1 ? width / (data.length - 1) : 0;

  const getCoord = (idx: number, value: number) => {
    const x = data.length > 1 ? idx * xStep : width / 2;
    const y = height - (value / maxCount) * height;
    return { x, y };
  };

  const activePoint =
    activeIndex !== null && data[activeIndex] ? data[activeIndex] : null;
  const activePctX =
    activeIndex !== null && data.length > 0
      ? data.length > 1
        ? (activeIndex / (data.length - 1)) * 100
        : 50
      : null;

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1013] p-3.5 sm:p-5">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-white">
            Order Stage Performance
          </h3>
          <p className="text-xs text-[#8A919E]">
            {period === 'monthly'
              ? `Daily stage trends across ${periodTitle}`
              : `Monthly stage trends across ${periodTitle}`}
          </p>
        </div>

        {/* Clickable Color-Coded Legend */}
        <div
          role="group"
          aria-label="Toggle order stage lines"
          className="flex flex-wrap items-center gap-1.5 sm:gap-2"
        >
          {PERFORMANCE_SERIES.map((series) => {
            const isOn = visible[series.key];
            return (
              <button
                key={series.key}
                type="button"
                aria-pressed={isOn}
                onClick={() => toggleSeries(series.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  isOn
                    ? 'border-white/[0.14] bg-[#141519] text-white'
                    : 'border-white/[0.06] bg-transparent text-[#5B616E] opacity-60 hover:opacity-90'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: series.color }}
                />
                <span>{series.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Hover / Tap Tooltip Bar */}
      <div className="mb-3 min-h-[38px] rounded-xl border border-white/[0.08] bg-[#141519] px-3 py-2 text-xs">
        {activePoint ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white">
              {period === 'monthly' ? `Day ${activePoint.label}` : activePoint.label}
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {PERFORMANCE_SERIES.map((series) =>
                visible[series.key] ? (
                  <span
                    key={`tip-${series.key}`}
                    className="inline-flex items-center gap-1.5 font-medium text-[#D0D5DD]"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: series.color }}
                    />
                    <span>{series.label}:</span>
                    <strong className="text-white">{activePoint[series.key]}</strong>
                  </span>
                ) : null
              )}
            </div>
          </div>
        ) : (
          <p className="text-[#8A919E]">
            Hover or tap any point on the chart to inspect exact daily/monthly stage counts.
          </p>
        )}
      </div>

      {/* Responsive Multi-Line Chart (260px mobile, 320px tablet/desktop) */}
      <div className="w-full max-w-full overflow-hidden">
        {data.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-white/[0.1] text-xs text-[#5B616E] sm:h-[320px]">
            No analytics points available for this period
          </div>
        ) : activeSeriesList.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-white/[0.1] text-xs text-[#8A919E] sm:h-[320px]">
            Tap a legend item above to show its performance line
          </div>
        ) : (
          <div className="flex h-[260px] w-full flex-col sm:h-[320px]">
            <div className="flex min-h-0 flex-1 items-stretch gap-2 pt-2">
              {/* Crisp HTML Y-axis Ticks */}
              <div className="flex shrink-0 flex-col justify-between text-right text-[10px] font-medium text-[#8A919E]">
                {yTicks.map((tick) => (
                  <span key={`y-lbl-${tick}`} className="leading-none">
                    {tick}
                  </span>
                ))}
              </div>

              {/* Plot Area */}
              <div
                className="relative min-w-0 flex-1"
                onMouseLeave={() => setActiveIndex(null)}
              >
                <svg
                  viewBox={`0 0 ${width} ${height}`}
                  preserveAspectRatio="none"
                  className="h-full w-full overflow-visible select-none"
                  role="img"
                  aria-label="Multi-line order stage performance chart"
                >
                  {yTicks.map((tick) => {
                    const y = height - (tick / maxCount) * height;
                    return (
                      <line
                        key={`y-grid-${tick}`}
                        x1={0}
                        x2={width}
                        y1={y}
                        y2={y}
                        stroke="rgba(255,255,255,0.08)"
                        strokeDasharray="4 4"
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  })}

                  {activeSeriesList.map((series) => {
                    const points = data.map((d, idx) => getCoord(idx, d[series.key]));
                    const pathD = buildSmoothPath(points);

                    return (
                      <path
                        key={series.key}
                        d={pathD}
                        fill="none"
                        stroke={series.color}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  })}
                </svg>

                {/* Active vertical crosshair */}
                {activePctX !== null && (
                  <div
                    className="pointer-events-none absolute bottom-0 top-0 w-px bg-white/25"
                    style={{ left: `${activePctX}%` }}
                  />
                )}

                {/* Crisp HTML Circular Data Dots (never stretched) */}
                {activeSeriesList.map((series) =>
                  data.map((point, idx) => {
                    const val = point[series.key];
                    const isActive = activeIndex === idx;
                    if (!isActive && val === 0 && data.length > 14) {
                      return null;
                    }
                    const pctX = data.length > 1 ? (idx / (data.length - 1)) * 100 : 50;
                    const pctY = 100 - (val / maxCount) * 100;

                    return (
                      <span
                        key={`dot-${series.key}-${idx}`}
                        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform"
                        style={{
                          left: `${pctX}%`,
                          top: `${pctY}%`,
                          width: isActive ? 10 : 6,
                          height: isActive ? 10 : 6,
                          backgroundColor: isActive ? series.color : '#0E1013',
                          border: `2px solid ${series.color}`,
                        }}
                      />
                    );
                  })
                )}

                {/* Interactive Hover / Tap Hit Columns */}
                <div className="absolute inset-0 flex">
                  {data.map((point, idx) => (
                    <button
                      key={`hit-${point.label}`}
                      type="button"
                      aria-label={`${point.label}: New ${point.newCount}, In-Process ${point.inProgressCount}, Ready ${point.readyCount}, Delivered ${point.deliveredCount}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onFocus={() => setActiveIndex(idx)}
                      onClick={() => setActiveIndex((prev) => (prev === idx ? null : idx))}
                      className="h-full flex-1 cursor-pointer bg-transparent focus:outline-none"
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Crisp HTML X-axis Labels */}
            <div className="mt-2 flex items-center justify-between pl-6 text-[10px] font-medium text-[#8A919E]">
              {data.map((point, idx) => {
                const showLabel =
                  data.length <= 12 ||
                  idx === 0 ||
                  idx === data.length - 1 ||
                  idx % 5 === 0;
                if (!showLabel) return null;
                return (
                  <span
                    key={`x-lbl-${point.label}`}
                    className={
                      activeIndex === idx ? 'font-bold text-white' : 'text-[#8A919E]'
                    }
                  >
                    {point.label}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface OrderVolumeChartProps {
  data: TimeSeriesPoint[];
  period: 'monthly' | 'yearly';
}

export function OrderVolumeChart({ data, period }: OrderVolumeChartProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const maxTotal = useMemo(
    () => Math.max(1, ...data.map((d) => d.totalCount)),
    [data]
  );

  const activePoint =
    selectedIndex !== null && data[selectedIndex] ? data[selectedIndex] : null;

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1013] p-3.5 sm:p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-white">
            {period === 'monthly' ? 'Daily Order Volume' : 'Monthly Order Volume'}
          </h3>
          <p className="text-xs text-[#8A919E]">
            Tap or hover any bar to inspect status breakdown and INR total
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#8A919E]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#0052FF]" />
            New
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#F59E0B]" />
            In Progress
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#05B169]" />
            Ready
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#8A919E]" />
            Delivered
          </span>
        </div>
      </div>

      {activePoint ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0052FF]/30 bg-[#0052FF]/15 px-3.5 py-2 text-xs">
          <span className="font-semibold text-white">
            {period === 'monthly' ? `Day ${activePoint.label}` : activePoint.label}:{' '}
            {activePoint.totalCount} {activePoint.totalCount === 1 ? 'order' : 'orders'} (
            {formatInr(activePoint.totalInr)})
          </span>
          <div className="flex flex-wrap gap-3 text-[#D0D5DD]">
            <span>New: {activePoint.New}</span>
            <span>In Progress: {activePoint['In Progress']}</span>
            <span>Ready: {activePoint.Ready}</span>
            <span>Delivered: {activePoint.Delivered}</span>
          </div>
        </div>
      ) : (
        <div className="mb-3 rounded-xl border border-white/[0.06] bg-[#141519] px-3.5 py-2 text-xs text-[#8A919E]">
          Peak {period === 'monthly' ? 'day' : 'month'}:{' '}
          <span className="font-semibold text-white">{maxTotal}</span>{' '}
          {maxTotal === 1 ? 'order' : 'orders'}
        </div>
      )}

      <div className="w-full max-w-full overflow-x-auto no-scrollbar pb-1">
        <div
          className={`flex h-48 items-end gap-1 pt-4 ${
            period === 'monthly' ? 'min-w-[540px] sm:min-w-0' : 'min-w-[400px] sm:min-w-0'
          }`}
        >
          {data.map((point, idx) => {
            const heightPct = (point.totalCount / maxTotal) * 100;
            const isSelected = selectedIndex === idx;
            const segments = [
              { key: 'Delivered', value: point.Delivered, color: 'bg-[#8A919E]' },
              { key: 'Ready', value: point.Ready, color: 'bg-[#05B169]' },
              { key: 'In Progress', value: point['In Progress'], color: 'bg-[#F59E0B]' },
              { key: 'New', value: point.New, color: 'bg-[#0052FF]' },
            ];

            return (
              <button
                key={point.key}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onFocus={() => setSelectedIndex(idx)}
                onClick={() => setSelectedIndex(idx)}
                aria-label={`${point.label}: ${point.totalCount} orders`}
                className={`group flex h-full flex-1 flex-col items-center justify-end gap-1.5 rounded-lg px-0.5 transition ${
                  isSelected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex w-full flex-1 items-end justify-center">
                  {point.totalCount > 0 ? (
                    <div
                      style={{ height: `${Math.max(8, heightPct)}%` }}
                      className="flex w-full max-w-[20px] flex-col overflow-hidden rounded-t-md transition-all"
                    >
                      {segments.map((seg) =>
                        seg.value > 0 ? (
                          <div
                            key={seg.key}
                            style={{
                              height: `${(seg.value / point.totalCount) * 100}%`,
                            }}
                            className={`w-full ${seg.color}`}
                          />
                        ) : null
                      )}
                    </div>
                  ) : (
                    <div className="h-1 w-full max-w-[16px] rounded-full bg-white/[0.08]" />
                  )}
                </div>
                <span
                  className={`text-[10px] font-medium ${
                    isSelected ? 'font-bold text-[#578BFA]' : 'text-[#8A919E]'
                  }`}
                >
                  {period === 'monthly' && data.length > 20 && idx % 2 === 1 && !isSelected
                    ? ''
                    : point.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface InProcessTrendChartProps {
  data: TimeSeriesPoint[];
  periodLabel: string;
}

export function InProcessTrendChart({ data, periodLabel }: InProcessTrendChartProps) {
  const width = 560;
  const height = 180;
  const padX = 20;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const maxVal = Math.max(1, ...data.map((d) => d['In Progress']));
  const totalInWindow = data.reduce((sum, d) => sum + d['In Progress'], 0);

  const coords = data.map((d, idx) => {
    const x =
      data.length > 1
        ? padX + (idx / (data.length - 1)) * innerW
        : padX + innerW / 2;
    const y = padY + innerH - (d['In Progress'] / maxVal) * innerH;
    return { x, y, point: d };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`
      : '';

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1013] p-3.5 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white">In-Process Order Trend</h3>
          <p className="truncate text-xs text-[#8A919E]">{periodLabel}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[#F59E0B]/15 px-2.5 py-1 text-xs font-semibold text-[#FBBF24]">
          {totalInWindow} in period
        </span>
      </div>

      <div className="w-full max-w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-44 w-full max-w-full"
          role="img"
          aria-label="In-Process order volume trend chart"
        >
        <defs>
          <linearGradient id="inProcessAreaDark" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((ratio) => {
          const y = padY + innerH * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 4"
            />
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#inProcessAreaDark)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#FBBF24"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((c, idx) => (
          <g key={c.point.key}>
            {c.point['In Progress'] > 0 && (
              <circle
                cx={c.x}
                cy={c.y}
                r={3.5}
                fill="#0E1013"
                stroke="#FBBF24"
                strokeWidth={2}
              />
            )}
            {(data.length <= 12 || idx === 0 || idx === data.length - 1 || idx % 5 === 0) && (
              <text
                x={c.x}
                y={height - 2}
                textAnchor="middle"
                className="fill-[#8A919E] text-[10px]"
              >
                {c.point.label}
              </text>
            )}
          </g>
        ))}
      </svg>
      </div>
    </div>
  );
}

interface ServiceDistributionChartProps {
  title: string;
  subtitle: string;
  items: ServiceDemandItem[];
  barColorClass?: string;
}

export function ServiceDistributionChart({
  title,
  subtitle,
  items,
  barColorClass = 'bg-[#0052FF]',
}: ServiceDistributionChartProps) {
  const topItems = items.slice(0, 6);
  const maxQty = Math.max(1, ...topItems.map((i) => i.qty));

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1013] p-3.5 sm:p-4">
      <div className="mb-3 min-w-0">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <p className="break-words text-xs text-[#8A919E]">{subtitle}</p>
      </div>

      {topItems.length === 0 ? (
        <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-white/[0.1] text-xs text-[#5B616E]">
          No service data available yet
        </div>
      ) : (
        <div className="space-y-3">
          {topItems.map((item) => {
            const pct = Math.round((item.qty / maxQty) * 100);
            return (
              <div key={item.serviceName} className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                  <span className="min-w-0 truncate font-medium text-white">{item.serviceName}</span>
                  <span className="shrink-0 font-semibold text-[#D0D5DD]">
                    {item.qty} pcs • {formatInr(item.revenueInr)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E2026]">
                  <div
                    style={{ width: `${Math.max(6, pct)}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface DueBreakdownChartProps {
  breakdown: InProgressBreakdown;
}

export function DueBreakdownChart({ breakdown }: DueBreakdownChartProps) {
  const { total, dueSoon, onTrack } = breakdown;
  const dueSoonPct = total > 0 ? Math.round((dueSoon / total) * 100) : 0;
  const onTrackPct = total > 0 ? 100 - dueSoonPct : 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dueSoonDash = (dueSoonPct / 100) * circumference;

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1013] p-3.5 sm:p-4">
      <div className="mb-3 min-w-0">
        <h3 className="text-sm font-semibold text-white">Delivery Schedule Health</h3>
        <p className="text-xs text-[#8A919E]">Due-soon (&le; 2 days) vs. on-track orders</p>
      </div>

      <div className="flex flex-col items-center gap-4 py-2 sm:flex-row sm:gap-5">
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center sm:h-28 sm:w-28">
          <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke={total > 0 ? '#05B169' : '#1E2026'}
              strokeWidth="12"
            />
            {total > 0 && dueSoon > 0 && (
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="#DF5F67"
                strokeWidth="12"
                strokeDasharray={`${dueSoonDash} ${circumference}`}
                strokeLinecap="round"
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold text-white">{total}</span>
            <span className="text-[10px] font-medium uppercase tracking-wide text-[#8A919E]">
              Active
            </span>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DF5F67]/25 bg-[#DF5F67]/10 px-3 py-2">
            <span className="flex min-w-0 items-center gap-2 font-medium text-[#FCA5A5]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#DF5F67]" />
              <span className="truncate">Due Soon / Overdue</span>
            </span>
            <span className="shrink-0 font-bold text-white">
              {dueSoon} ({dueSoonPct}%)
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#05B169]/25 bg-[#05B169]/10 px-3 py-2">
            <span className="flex min-w-0 items-center gap-2 font-medium text-[#6EE7B7]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#05B169]" />
              <span className="truncate">On Track</span>
            </span>
            <span className="shrink-0 font-bold text-white">
              {onTrack} ({onTrackPct}%)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
