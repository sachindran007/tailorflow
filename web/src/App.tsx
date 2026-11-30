import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  PackageCheck,
  Plus,
  Scissors,
  Settings,
  Sparkles,
  Tag,
} from 'lucide-react';
import { ManageServicesModal } from './components/ManageServicesModal';
import { NewOrderModal } from './components/NewOrderModal';
import { Toast, ToastMessage } from './components/Toast';
import { ApiError, apiFetch, clearAuthToken, formatInr, getAuthToken } from './lib/api';
import { DashboardPage } from './pages/DashboardPage';
import { InProcessOrdersPage } from './pages/InProcessOrdersPage';
import { LoginPage } from './pages/LoginPage';
import { OrderStagePage } from './pages/OrderStagePage';
import {
  AnalyticsPeriod,
  AnalyticsResponse,
  AppRoute,
  Order,
  OrderCounts,
  OrderStatus,
  Service,
  User,
} from './types';

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/orders/new-stage',
  '/orders/in-process',
  '/orders/delivery',
  '/orders/delivered',
];

function getInitialRoute(): AppRoute {
  const path = window.location.pathname as AppRoute;
  return VALID_ROUTES.includes(path) ? path : '/';
}

const EMPTY_COUNTS: OrderCounts = {
  All: 0,
  New: 0,
  'In Progress': 0,
  Ready: 0,
  Delivered: 0,
};

const ROUTE_TITLES: Record<AppRoute, string> = {
  '/': 'Home',
  '/orders/new-stage': 'New Orders',
  '/orders/in-process': 'In-Process',
  '/orders/delivery': 'Ready for Delivery',
  '/orders/delivered': 'Delivered History',
};

export default function App() {
  const now = new Date();

  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [orders, setOrders] = useState<Order[]>([]);
  const [counts, setCounts] = useState<OrderCounts>(EMPTY_COUNTS);
  const [services, setServices] = useState<Service[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);

  const [period, setPeriod] = useState<AnalyticsPeriod>('monthly');
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);

  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [showManageServices, setShowManageServices] = useState(false);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const handleLogout = useCallback(() => {
    clearAuthToken();
    setUser(null);
    setOrders([]);
    setAnalytics(null);
  }, []);

  const handleAuthError = useCallback(
    (err: unknown): boolean => {
      if (err instanceof ApiError && err.status === 401) {
        notify('error', 'Session expired. Please sign in again.');
        handleLogout();
        return true;
      }
      return false;
    },
    [handleLogout, notify]
  );

  useEffect(() => {
    function onPopState() {
      setRoute(getInitialRoute());
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }

    apiFetch<{ user: User }>('/api/auth/me')
      .then((data) => {
        setUser(data.user);
      })
      .catch(() => {
        clearAuthToken();
        setUser(null);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  const fetchOrdersAndServices = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const [ordersRes, servicesRes] = await Promise.all([
        apiFetch<{ orders: Order[]; counts: OrderCounts }>('/api/orders'),
        apiFetch<{ services: Service[] }>('/api/services'),
      ]);
      setOrders(ordersRes.orders);
      setCounts(ordersRes.counts);
      setServices(servicesRes.services);
    } catch (err) {
      if (!handleAuthError(err)) {
        notify('error', err instanceof Error ? err.message : 'Failed to load shop data');
      }
    } finally {
      setLoadingOrders(false);
    }
  }, [handleAuthError, notify]);

  const fetchAnalytics = useCallback(
    async (p: AnalyticsPeriod, y: number, m: number) => {
      setLoadingAnalytics(true);
      try {
        const params = new URLSearchParams({
          period: p,
          year: String(y),
          month: String(m),
        });
        const data = await apiFetch<AnalyticsResponse>(
          `/api/orders/analytics?${params.toString()}`
        );
        setAnalytics(data);
      } catch (err) {
        if (!handleAuthError(err)) {
          notify('error', err instanceof Error ? err.message : 'Failed to load analytics');
        }
      } finally {
        setLoadingAnalytics(false);
      }
    },
    [handleAuthError, notify]
  );

  useEffect(() => {
    if (!user) return;
    fetchOrdersAndServices();
  }, [user, fetchOrdersAndServices]);

  useEffect(() => {
    if (!user) return;
    fetchAnalytics(period, year, month);
  }, [user, period, year, month, fetchAnalytics]);

  async function handleUpdateOrderStatus(orderId: string, nextStatus: OrderStatus) {
    setUpdatingOrderId(orderId);
    try {
      await apiFetch<{ order: Order }>(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      notify('success', `Order moved to "${nextStatus}".`);
      await Promise.all([
        fetchOrdersAndServices(),
        fetchAnalytics(period, year, month),
      ]);
    } catch (err) {
      if (!handleAuthError(err)) {
        notify('error', err instanceof Error ? err.message : 'Failed to update status');
      }
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function handleOrderCreated() {
    await Promise.all([
      fetchOrdersAndServices(),
      fetchAnalytics(period, year, month),
    ]);
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0B0D]">
        <Loader2 className="h-7 w-7 animate-spin text-[#0052FF]" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginPage onLoginSuccess={setUser} onNotify={notify} />
        <Toast toast={toast} onDismiss={dismissToast} />
      </>
    );
  }

  const navItems: Array<{
    route: AppRoute;
    label: string;
    shortLabel: string;
    count?: number;
    isReadyBadge?: boolean;
    Icon: typeof BarChart3;
  }> = [
    {
      route: '/',
      label: 'Report',
      shortLabel: 'Report',
      Icon: BarChart3,
    },
    {
      route: '/orders/new-stage',
      label: 'New Orders',
      shortLabel: 'New',
      count: counts.New,
      Icon: Sparkles,
    },
    {
      route: '/orders/in-process',
      label: 'In-Process',
      shortLabel: 'Process',
      count: counts['In Progress'],
      Icon: Clock,
    },
    {
      route: '/orders/delivery',
      label: 'Ready',
      shortLabel: 'Ready',
      count: counts.Ready,
      isReadyBadge: true,
      Icon: PackageCheck,
    },
    {
      route: '/orders/delivered',
      label: 'Delivered',
      shortLabel: 'History',
      count: counts.Delivered,
      Icon: CheckCircle2,
    },
  ];

  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-hidden bg-[#0A0B0D] pb-16 text-white md:pb-0">
      {/* Left Navigation Sidebar (Desktop >= 768px) */}
      <aside className="hidden w-[224px] shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#0A0B0D] px-3 py-5 md:flex">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-3 px-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#0A0B0D]">
              <Scissors className="h-5 w-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-white">TailorFlow</span>
          </button>

          <nav aria-label="Order stage navigation" className="space-y-1">
            {navItems.map((item) => {
              const active = route === item.route;
              const Icon = item.Icon;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-[#0052FF]/15 text-[#578BFA]'
                      : 'text-[#8A919E] hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        active
                          ? 'bg-[#0052FF] text-white'
                          : item.isReadyBadge && item.count > 0
                            ? 'bg-[#05B169]/20 text-[#05B169]'
                            : 'bg-white/[0.06] text-[#8A919E]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowManageServices(true)}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#8A919E] transition hover:bg-white/[0.05] hover:text-white"
            >
              <Settings className="h-4 w-4" />
              <span>Manage Services</span>
            </button>
          </nav>
        </div>

        {/* Bottom Sidebar Promo Card */}
        <div>
          <button
            type="button"
            onClick={() => setShowNewOrder(true)}
            className="flex w-full items-center gap-3 rounded-xl border border-white/[0.08] bg-[#1E2026] p-3 text-left transition hover:border-white/[0.16] hover:bg-[#262931]"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0052FF]/20 text-[#578BFA]">
              <Plus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">New Order</p>
              <p className="truncate text-[11px] text-[#8A919E]">INR Billing & Date</p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 max-w-full flex-1 flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0A0B0D]/95 backdrop-blur-xs">
          <div className="flex min-h-14 w-full min-w-0 flex-nowrap items-center justify-between gap-2 px-2.5 py-2 sm:min-h-16 sm:px-6">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex shrink-0 items-center gap-1.5 text-left sm:gap-2.5"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#0A0B0D] sm:h-8 sm:w-8 md:hidden">
                <Scissors className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </div>
              <span className="whitespace-nowrap text-[15px] font-bold tracking-tight text-white sm:text-xl">
                TailorFlow
              </span>
              {route !== '/' && (
                <span className="hidden whitespace-nowrap text-sm font-medium text-[#8A919E] md:inline">
                  / {ROUTE_TITLES[route]}
                </span>
              )}
            </button>

            <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setShowNewOrder(true)}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#0052FF] px-2 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#0045D8] active:scale-[0.98] sm:gap-1.5 sm:px-4 sm:py-2 sm:text-sm"
              >
                <Plus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="sm:hidden">Order</span>
                <span className="hidden sm:inline">New Order</span>
              </button>

              <button
                type="button"
                onClick={() => setShowManageServices(true)}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#1E2026] px-2 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#2A2D35] active:scale-[0.98] sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <Settings className="h-3.5 w-3.5 shrink-0 text-[#8A919E]" />
                <span className="sm:hidden">Services</span>
                <span className="hidden sm:inline">Manage Services</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Logout"
                className="flex h-7 w-7 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[#1E2026] text-[#8A919E] transition hover:bg-[#2A2D35] hover:text-white sm:h-9 sm:w-9"
              >
                <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </div>
          </div>

          {/* Mobile & Tablet Horizontal Scrollable Stage Tabs (< 768px) */}
          <nav
            aria-label="Stage tabs"
            className="no-scrollbar flex w-full max-w-full flex-nowrap items-center gap-2 overflow-x-auto border-t border-white/[0.06] px-2.5 py-2 sm:px-6 md:hidden"
          >
            {navItems.map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={`top-tab-${item.route}`}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? 'border-[#0052FF] bg-[#0052FF]/20 text-[#578BFA]'
                      : 'border-white/[0.08] bg-[#141519] text-[#8A919E] hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Two-Column Body: Primary Center View + Right Utility Rail */}
        <div className="mx-auto grid w-full max-w-6xl min-w-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
          <main className="min-w-0 max-w-full">
            {route === '/' && (
              <DashboardPage
                user={user}
                analytics={analytics}
                loading={loadingAnalytics}
                period={period}
                year={year}
                month={month}
                onChangePeriod={setPeriod}
                onChangeYear={setYear}
                onChangeMonth={setMonth}
                onNavigate={navigate}
              />
            )}

            {route === '/orders/new-stage' && (
              <OrderStagePage
                stage="New"
                orders={orders}
                loading={loadingOrders}
                updatingOrderId={updatingOrderId}
                onUpdateStatus={handleUpdateOrderStatus}
                onOpenNewOrder={() => setShowNewOrder(true)}
              />
            )}

            {route === '/orders/in-process' && (
              <InProcessOrdersPage
                orders={orders}
                analytics={analytics}
                loading={loadingOrders}
                updatingOrderId={updatingOrderId}
                onUpdateStatus={handleUpdateOrderStatus}
              />
            )}

            {route === '/orders/delivery' && (
              <OrderStagePage
                stage="Ready"
                orders={orders}
                loading={loadingOrders}
                updatingOrderId={updatingOrderId}
                onUpdateStatus={handleUpdateOrderStatus}
                onOpenNewOrder={() => setShowNewOrder(true)}
              />
            )}

            {route === '/orders/delivered' && (
              <OrderStagePage
                stage="Delivered"
                orders={orders}
                loading={loadingOrders}
                updatingOrderId={updatingOrderId}
                onUpdateStatus={handleUpdateOrderStatus}
                onOpenNewOrder={() => setShowNewOrder(true)}
              />
            )}
          </main>

          {/* Right Utility Sidebar Rail (mirrors reference right column) */}
          <aside className="min-w-0 max-w-full border-t border-white/[0.08] bg-[#0A0B0D] lg:border-l lg:border-t-0">
            <div className="divide-y divide-white/[0.08]">
              {/* Top Spotlight Card */}
              <div className="px-3 py-4 sm:p-5">
                <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#141519] p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white">Ready for Pickup</p>
                    <p className="mt-1 break-words text-xs text-[#8A919E]">
                      {counts.Ready} orders ready • {counts['In Progress']} in progress
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/orders/delivery')}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#578BFA] hover:underline"
                    >
                      <span>View ready orders</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  </div>
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0052FF] to-[#05B169] text-white shadow-lg">
                    <PackageCheck className="h-6 w-6" />
                  </div>
                </div>
              </div>

              {/* Service Rates List */}
              <div className="px-3 py-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">Service Rates</h3>
                  <button
                    type="button"
                    onClick={() => setShowManageServices(true)}
                    className="text-xs font-semibold text-[#578BFA] hover:underline"
                  >
                    Manage
                  </button>
                </div>

                <div className="space-y-3">
                  {services.length === 0 ? (
                    <p className="text-xs text-[#8A919E]">No services configured yet.</p>
                  ) : (
                    services.map((svc) => (
                      <div
                        key={svc._id}
                        className="flex items-center justify-between gap-3 rounded-xl py-1"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1E2026] text-[#578BFA]">
                            <Tag className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-white">{svc.name}</p>
                            <p className="text-[11px] text-[#8A919E]">
                              {svc.isActive ? 'Active' : 'Hidden'}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-white">
                          {formatInr(svc.priceInr)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Bottom Rail Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-4 sm:p-5">
                <span className="rounded-lg border border-white/[0.1] bg-[#141519] px-3 py-1.5 text-xs font-medium text-[#8A919E]">
                  INR (₹) • {user.username}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewOrder(true)}
                  className="shrink-0 rounded-lg bg-[#0052FF] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0045D8]"
                >
                  + Quick Order
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid w-full max-w-full grid-cols-5 overflow-hidden border-t border-white/[0.08] bg-[#0A0B0D]/95 px-1 py-1.5 backdrop-blur-xs md:hidden"
      >
        {navItems.map((item) => {
          const active = route === item.route;
          const Icon = item.Icon;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => navigate(item.route)}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-medium transition sm:text-[11px] ${
                active ? 'text-[#578BFA]' : 'text-[#8A919E] hover:text-white'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`absolute -right-2 -top-1.5 rounded-full px-1.5 text-[9px] font-bold leading-4 ${
                      active
                        ? 'bg-[#0052FF] text-white'
                        : 'bg-[#1E2026] text-[#D0D5DD]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </div>
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <NewOrderModal
        open={showNewOrder}
        services={services}
        onClose={() => setShowNewOrder(false)}
        onOrderCreated={handleOrderCreated}
        onServiceAdded={(newSvc) =>
          setServices((prev) =>
            [...prev, newSvc].sort((a, b) => a.name.localeCompare(b.name))
          )
        }
        onNotify={notify}
      />

      <ManageServicesModal
        open={showManageServices}
        services={services}
        onClose={() => setShowManageServices(false)}
        onServicesUpdated={setServices}
        onNotify={notify}
      />

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
