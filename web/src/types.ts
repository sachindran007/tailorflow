export const ORDER_STATUSES = ['New', 'In Progress', 'Ready', 'Delivered'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type StatusFilter = 'All' | OrderStatus;
export type AnalyticsPeriod = 'monthly' | 'yearly';

export type AppRoute =
  | '/'
  | '/orders/new-stage'
  | '/orders/in-process'
  | '/orders/delivery'
  | '/orders/delivered';

export interface User {
  id: string;
  username: string;
}

export interface Customer {
  _id: string;
  name: string;
  mobile: string;
  createdAt: string;
  orderCount?: number;
  lastOrderDate?: string | null;
}

export interface Service {
  _id: string;
  name: string;
  priceInr: number;
  isActive: boolean;
}

export interface OrderItem {
  serviceId: string;
  serviceName: string;
  qty: number;
  priceInr: number;
}

export interface Order {
  _id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  items: OrderItem[];
  totalInr: number;
  deliveryDate: string;
  status: OrderStatus;
  createdAt: string;
}

export type OrderCounts = Record<StatusFilter, number>;

export interface StatusMetric {
  count: number;
  totalInr: number;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  New: number;
  'In Progress': number;
  Ready: number;
  Delivered: number;
  totalCount: number;
  totalInr: number;
}

export interface AnalyticsSeriesPoint {
  label: string;
  newCount: number;
  inProgressCount: number;
  readyCount: number;
  deliveredCount: number;
}

export interface ServiceDemandItem {
  serviceName: string;
  qty: number;
  revenueInr: number;
  orderCount?: number;
}

export interface InProgressBreakdown {
  total: number;
  dueSoon: number;
  onTrack: number;
  serviceDistribution: ServiceDemandItem[];
}

export interface AnalyticsResponse {
  period: AnalyticsPeriod;
  year: number;
  month: number;
  byStatus: Record<OrderStatus, StatusMetric>;
  totals: StatusMetric;
  series: AnalyticsSeriesPoint[];
  timeSeries: TimeSeriesPoint[];
  serviceDemand: ServiceDemandItem[];
  inProgressBreakdown: InProgressBreakdown;
}
