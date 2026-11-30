import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  IndianRupee,
  Loader2,
  Minus,
  Phone,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { apiFetch, formatDisplayDate, formatInr, getDefaultDeliveryDate } from '../lib/api';
import { Customer, Order, Service } from '../types';

interface SelectedItem {
  serviceId: string;
  serviceName: string;
  qty: number;
  priceInr: number;
}

interface NewOrderModalProps {
  open: boolean;
  services: Service[];
  onClose: () => void;
  onOrderCreated: (order: Order) => void;
  onServiceAdded?: (service: Service) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function sanitizeAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.replace(/^0+(?=\d)/, '');
}

export function NewOrderModal({
  open,
  services,
  onClose,
  onOrderCreated,
  onServiceAdded,
  onNotify,
}: NewOrderModalProps) {
  const [mobile, setMobile] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [matchedCustomer, setMatchedCustomer] = useState<Customer | null>(null);
  const [activeSearchField, setActiveSearchField] = useState<'mobile' | 'name' | null>(null);
  const [suggestions, setSuggestions] = useState<Customer[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);

  const [items, setItems] = useState<SelectedItem[]>([]);
  const [deliveryDate, setDeliveryDate] = useState(getDefaultDeliveryDate(3));
  const [submitting, setSubmitting] = useState(false);

  // Inline "+ Add Service" state
  const [showInlineAddService, setShowInlineAddService] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('300');
  const [creatingService, setCreatingService] = useState(false);

  const customerSectionRef = useRef<HTMLElement | null>(null);
  const suppressNextSearchRef = useRef(false);

  const activeServices = useMemo(
    () => services.filter((svc) => svc.isActive),
    [services]
  );

  const totalInr = useMemo(
    () => items.reduce((sum, item) => sum + item.qty * item.priceInr, 0),
    [items]
  );

  // Reset form state when modal opens
  useEffect(() => {
    if (!open) return;
    setMobile('');
    setCustomerName('');
    setMatchedCustomer(null);
    setActiveSearchField(null);
    setSuggestions([]);
    setShowDropdown(false);
    setItems([]);
    setDeliveryDate(getDefaultDeliveryDate(3));
    setShowInlineAddService(false);
    setNewServiceName('');
    setNewServicePrice('300');
    suppressNextSearchRef.current = false;
  }, [open]);

  // Close autocomplete dropdown when clicking outside customer section
  useEffect(() => {
    if (!open || !showDropdown) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        customerSectionRef.current &&
        !customerSectionRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open, showDropdown]);

  // Debounced autocomplete search when 2+ characters are entered in Name or Phone
  const activeQuery =
    activeSearchField === 'mobile'
      ? mobile.trim()
      : activeSearchField === 'name'
        ? customerName.trim()
        : '';

  useEffect(() => {
    if (!open) return;

    if (suppressNextSearchRef.current) {
      suppressNextSearchRef.current = false;
      return;
    }

    if (activeQuery.length < 2) {
      setSuggestions([]);
      setShowDropdown(false);
      if (mobile.length !== 10) {
        setMatchedCustomer(null);
      }
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLookingUp(true);
      apiFetch<{ customers: Customer[] }>(
        `/api/customers?search=${encodeURIComponent(activeQuery)}`
      )
        .then((data) => {
          if (cancelled) return;
          setSuggestions(data.customers);
          setShowDropdown(data.customers.length > 0);

          if (mobile.length === 10) {
            const exact = data.customers.find((c) => c.mobile === mobile) || null;
            setMatchedCustomer(exact);
            if (exact && !customerName.trim()) {
              setCustomerName(exact.name);
            }
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSuggestions([]);
            setShowDropdown(false);
          }
        })
        .finally(() => {
          if (!cancelled) setLookingUp(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, activeQuery, mobile, customerName]);

  if (!open) return null;

  function handleSelectCustomer(customer: Customer) {
    suppressNextSearchRef.current = true;
    setMobile(customer.mobile);
    setCustomerName(customer.name);
    setMatchedCustomer(customer);
    setSuggestions([]);
    setShowDropdown(false);
    setActiveSearchField(null);
  }

  function toggleService(svc: Service) {
    setItems((prev) => {
      const exists = prev.some((item) => item.serviceId === svc._id);
      if (exists) {
        return prev.filter((item) => item.serviceId !== svc._id);
      }
      return [
        ...prev,
        {
          serviceId: svc._id,
          serviceName: svc.name,
          qty: 1,
          priceInr: svc.priceInr,
        },
      ];
    });
  }

  function updateQty(serviceId: string, delta: number) {
    setItems((prev) =>
      prev
        .map((item) =>
          item.serviceId === serviceId ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  }

  function updatePrice(serviceId: string, delta: number) {
    setItems((prev) =>
      prev.map((item) =>
        item.serviceId === serviceId
          ? { ...item, priceInr: Math.max(0, item.priceInr + delta) }
          : item
      )
    );
  }

  function removeItem(serviceId: string) {
    setItems((prev) => prev.filter((item) => item.serviceId !== serviceId));
  }

  async function handleSaveInlineService() {
    const trimmedName = newServiceName.trim();
    if (!trimmedName) {
      onNotify('error', 'Enter a service name.');
      return;
    }

    const parsedPrice = Number.parseInt(newServicePrice, 10);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      onNotify('error', 'Enter a valid whole INR amount (0 or higher).');
      return;
    }

    setCreatingService(true);
    try {
      const data = await apiFetch<{ service: Service }>('/api/services', {
        method: 'POST',
        body: JSON.stringify({ name: trimmedName, priceInr: parsedPrice }),
      });

      onServiceAdded?.(data.service);
      setItems((prev) => {
        if (prev.some((item) => item.serviceId === data.service._id)) return prev;
        return [
          ...prev,
          {
            serviceId: data.service._id,
            serviceName: data.service.name,
            qty: 1,
            priceInr: data.service.priceInr,
          },
        ];
      });

      onNotify('success', `Added "${data.service.name}" (${formatInr(data.service.priceInr)}).`);
      setNewServiceName('');
      setNewServicePrice('300');
      setShowInlineAddService(false);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to add service');
    } finally {
      setCreatingService(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!/^\d{10}$/.test(mobile)) {
      onNotify('error', 'Enter a valid 10-digit mobile number.');
      return;
    }
    if (!customerName.trim()) {
      onNotify('error', 'Enter the customer name.');
      return;
    }
    if (items.length === 0) {
      onNotify('error', 'Select at least one tailoring service.');
      return;
    }
    if (!deliveryDate) {
      onNotify('error', 'Pick a delivery date.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerMobile: mobile,
          deliveryDate,
          items: items.map((item) => ({
            serviceId: item.serviceId,
            qty: item.qty,
            priceInr: item.priceInr,
          })),
        }),
      });
      onNotify('success', `Order ${data.order.orderNumber} saved (${formatInr(data.order.totalInr)}).`);
      onOrderCreated(data.order);
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save order');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-2 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create New Tailoring Order"
    >
      <div className="mx-auto flex max-h-[94vh] w-[calc(100vw-1.5rem)] max-w-lg flex-col overflow-x-hidden rounded-2xl border border-white/[0.1] bg-[#141519] shadow-2xl sm:w-full md:max-w-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-3.5 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white sm:text-lg">
              New Tailoring Order
            </h2>
            <p className="truncate text-xs text-[#8A919E]">
              Customer details, services & delivery date
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new order modal"
            className="shrink-0 rounded-full p-2 text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="min-w-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3.5 py-4 sm:space-y-6 sm:px-5 sm:py-5">
            {/* Step 1: Customer with 2+ Char Autocomplete */}
            <section ref={customerSectionRef} className="relative space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A919E]">
                  1. Customer Details
                </h3>
                {lookingUp && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#8A919E]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Searching...
                  </span>
                )}
                {!lookingUp && matchedCustomer && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#05B169]/15 px-2.5 py-0.5 text-xs font-semibold text-[#05B169]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Existing Customer
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="customer-mobile" className="mb-1 block text-xs font-medium text-[#8A919E]">
                    10-Digit Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919E]" />
                    <input
                      id="customer-mobile"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      autoComplete="off"
                      value={mobile}
                      onFocus={() => {
                        setActiveSearchField('mobile');
                        if (suggestions.length > 0 && mobile.trim().length >= 2) {
                          setShowDropdown(true);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setShowDropdown(false);
                      }}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setMobile(cleaned);
                        setActiveSearchField('mobile');
                        if (matchedCustomer && matchedCustomer.mobile !== cleaned) {
                          setMatchedCustomer(null);
                        }
                      }}
                      placeholder="9876543210"
                      className="w-full rounded-xl border border-white/[0.12] bg-[#0A0B0D] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-[#5B616E] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/30"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="customer-name" className="mb-1 block text-xs font-medium text-[#8A919E]">
                    Customer Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919E]" />
                    <input
                      id="customer-name"
                      type="text"
                      autoComplete="off"
                      value={customerName}
                      onFocus={() => {
                        setActiveSearchField('name');
                        if (suggestions.length > 0 && customerName.trim().length >= 2) {
                          setShowDropdown(true);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setShowDropdown(false);
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomerName(val);
                        setActiveSearchField('name');
                        if (matchedCustomer && matchedCustomer.name !== val) {
                          setMatchedCustomer(null);
                        }
                      }}
                      placeholder="Priya Sharma"
                      className="w-full rounded-xl border border-white/[0.12] bg-[#0A0B0D] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-[#5B616E] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/30"
                    />
                  </div>
                </div>
              </div>

              {/* Autocomplete Dropdown */}
              {showDropdown && suggestions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Matching existing customers"
                  className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-56 overflow-y-auto divide-y divide-white/[0.08] rounded-xl border border-white/[0.12] bg-[#0E1013] shadow-2xl"
                >
                  {suggestions.map((cust) => (
                    <button
                      key={cust._id}
                      type="button"
                      role="option"
                      aria-selected={matchedCustomer?._id === cust._id}
                      onClick={() => handleSelectCustomer(cust)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-white/[0.05]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{cust.name}</p>
                        <p className="text-xs text-[#8A919E]">{cust.mobile}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        {typeof cust.orderCount === 'number' && (
                          <span className="inline-block rounded-full bg-[#1E2026] px-2.5 py-0.5 text-[11px] font-semibold text-[#D0D5DD]">
                            {cust.orderCount} {cust.orderCount === 1 ? 'order' : 'orders'}
                          </span>
                        )}
                        {cust.lastOrderDate && (
                          <p className="mt-0.5 text-[11px] text-[#5B616E]">
                            Last: {formatDisplayDate(cust.lastOrderDate)}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Step 2: Services, Inline "+ Add Service", & Steppers */}
            <section className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A919E]">
                2. Select Tailoring Services
              </h3>

              {activeServices.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/[0.12] p-4 text-center text-sm text-[#8A919E]">
                  No active services available. Add one below to include it in this order.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {activeServices.map((svc) => {
                    const selected = items.some((item) => item.serviceId === svc._id);
                    return (
                      <button
                        key={svc._id}
                        type="button"
                        onClick={() => toggleService(svc)}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition active:scale-[0.98] ${
                          selected
                            ? 'border-[#0052FF] bg-[#0052FF]/15 text-white'
                            : 'border-white/[0.1] bg-[#1E2026]/70 text-[#D0D5DD] hover:border-white/[0.2] hover:bg-[#1E2026]'
                        }`}
                      >
                        <span>{svc.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            selected
                              ? 'bg-[#0052FF] text-white'
                              : 'bg-white/[0.08] text-[#8A919E]'
                          }`}
                        >
                          {formatInr(svc.priceInr)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Inline "+ Add Service" Trigger & Panel */}
              {!showInlineAddService ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowInlineAddService(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#1E2026] px-3.5 text-xs font-semibold text-white transition hover:bg-[#2A2D35] active:scale-[0.98]"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#578BFA]" />
                    <span>Add Service</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0D] p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#8A919E]">
                      Quick Add Tailoring Service
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowInlineAddService(false)}
                      aria-label="Cancel add service"
                      className="rounded-full p-1 text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={newServiceName}
                      onChange={(e) => setNewServiceName(e.target.value)}
                      placeholder="New service name (e.g., Kurti)"
                      className="flex-1 rounded-xl border border-white/[0.12] bg-[#141519] px-3.5 py-2 text-sm text-white placeholder:text-[#5B616E] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/30"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex min-w-0 flex-1 items-center sm:flex-none">
                        <IndianRupee className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#8A919E]" />
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          aria-label="New service price in INR"
                          value={newServicePrice}
                          onChange={(e) => setNewServicePrice(sanitizeAmountInput(e.target.value))}
                          placeholder="300"
                          className="w-full min-w-0 rounded-xl border border-white/[0.12] bg-[#141519] py-2 pl-8 pr-2.5 text-sm font-semibold text-white placeholder:text-[#5B616E] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/30 sm:w-28"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={creatingService}
                        onClick={handleSaveInlineService}
                        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#0052FF] px-4 text-xs font-semibold text-white transition hover:bg-[#0045D8] disabled:opacity-60"
                      >
                        {creatingService ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          'Save Service'
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={creatingService}
                        onClick={() => setShowInlineAddService(false)}
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#1E2026] px-3 text-xs font-medium text-[#D0D5DD] transition hover:bg-[#2A2D35]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {items.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  {items.map((item) => (
                    <div
                      key={item.serviceId}
                      className="rounded-2xl border border-white/[0.08] bg-[#0A0B0D] p-3.5"
                    >
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-white">{item.serviceName}</p>
                          <p className="text-xs text-[#8A919E]">
                            Line total:{' '}
                            <span className="font-semibold text-white">
                              {formatInr(item.qty * item.priceInr)}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.serviceId)}
                          aria-label={`Remove ${item.serviceName}`}
                          className="rounded-lg p-1.5 text-[#8A919E] transition hover:bg-[#DF5F67]/15 hover:text-[#DF5F67]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#8A919E]">Qty</span>
                          <div className="flex items-center rounded-xl border border-white/[0.1] bg-[#141519] p-1">
                            <button
                              type="button"
                              onClick={() => updateQty(item.serviceId, -1)}
                              aria-label={`Decrease ${item.serviceName} quantity`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white active:bg-white/[0.12]"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="min-w-[2.25rem] text-center text-sm font-bold text-white">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(item.serviceId, 1)}
                              aria-label={`Increase ${item.serviceName} quantity`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white active:bg-white/[0.12]"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#8A919E]">Rate</span>
                          <div className="flex items-center rounded-xl border border-white/[0.1] bg-[#141519] p-1">
                            <button
                              type="button"
                              onClick={() => updatePrice(item.serviceId, -50)}
                              aria-label={`Decrease ${item.serviceName} rate by 50`}
                              className="flex h-9 items-center justify-center rounded-lg px-2.5 text-xs font-semibold text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white active:bg-white/[0.12]"
                            >
                              −50
                            </button>
                            <span className="min-w-[4rem] px-1.5 text-center text-sm font-bold text-white">
                              {formatInr(item.priceInr)}
                            </span>
                            <button
                              type="button"
                              onClick={() => updatePrice(item.serviceId, 50)}
                              aria-label={`Increase ${item.serviceName} rate by 50`}
                              className="flex h-9 items-center justify-center rounded-lg px-2.5 text-xs font-semibold text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white active:bg-white/[0.12]"
                            >
                              +50
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Step 3: Delivery Date */}
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A919E]">
                3. Delivery Date
              </h3>
              <div className="relative w-full max-w-full sm:max-w-xs">
                <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919E]" />
                <input
                  id="delivery-date"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full max-w-full rounded-xl border border-white/[0.12] bg-[#0A0B0D] py-2.5 pl-10 pr-3 text-sm text-white focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/30"
                />
              </div>
            </section>

            {/* Step 4: Itemized Order Summary & Total (Above Submit) */}
            <section className="min-w-0 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A919E]">
                4. Order Summary
              </h3>
              <div className="rounded-2xl border border-white/[0.08] bg-[#0A0B0D] p-3.5 sm:p-4">
                {items.length === 0 ? (
                  <p className="text-xs text-[#8A919E]">
                    Select one or more services above to review your itemized bill.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {items.map((item) => (
                      <div
                        key={`summary-${item.serviceId}`}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0 break-words text-[#D0D5DD]">
                          <span className="font-medium text-white">{item.serviceName}</span>{' '}
                          <span className="text-xs text-[#8A919E]">
                            × {item.qty} @ {formatInr(item.priceInr)}
                          </span>
                        </div>
                        <span className="shrink-0 font-semibold text-white">
                          {formatInr(item.qty * item.priceInr)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 space-y-2 border-t border-white/[0.08] pt-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#8A919E]">
                    <span>Delivery Date</span>
                    <span className="font-medium text-[#D0D5DD]">
                      {deliveryDate ? formatDisplayDate(deliveryDate) : 'Not selected'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">Total Amount</span>
                    <span className="text-lg font-bold text-white">
                      {formatInr(totalInr)}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div className="border-t border-white/[0.08] bg-[#0A0B0D] px-3.5 py-3.5 sm:px-5 sm:py-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#8A919E]">
                Order Total ({items.reduce((sum, i) => sum + i.qty, 0)} items)
              </span>
              <span className="text-xl font-bold text-white">
                Total: {formatInr(totalInr)}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0052FF] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0045D8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving Order...
                </>
              ) : (
                'Save Order'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
