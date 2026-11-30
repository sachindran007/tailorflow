import { FormEvent, useEffect, useState } from 'react';
import { IndianRupee, Loader2, Minus, Plus, X } from 'lucide-react';
import { apiFetch, formatInr } from '../lib/api';
import { Service } from '../types';

interface ManageServicesModalProps {
  open: boolean;
  services: Service[];
  onClose: () => void;
  onServicesUpdated: (services: Service[]) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function sanitizeAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.replace(/^0+(?=\d)/, '');
}

export function ManageServicesModal({
  open,
  services,
  onClose,
  onServicesUpdated,
  onNotify,
}: ManageServicesModalProps) {
  const [newName, setNewName] = useState('');
  const [newPriceInput, setNewPriceInput] = useState('300');
  const [creating, setCreating] = useState(false);
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const initial: Record<string, string> = {};
    for (const svc of services) {
      initial[svc._id] = String(svc.priceInr);
    }
    setDraftPrices(initial);
  }, [open, services]);

  if (!open) return null;

  async function refreshServices() {
    const data = await apiFetch<{ services: Service[] }>('/api/services');
    onServicesUpdated(data.services);
  }

  function stepNewPrice(delta: number) {
    const current = Number.parseInt(newPriceInput || '0', 10);
    const next = Math.max(0, (Number.isNaN(current) ? 0 : current) + delta);
    setNewPriceInput(String(next));
  }

  function stepDraftPrice(serviceId: string, fallback: number, delta: number) {
    setDraftPrices((prev) => {
      const currentRaw = prev[serviceId] ?? String(fallback);
      const current = Number.parseInt(currentRaw || '0', 10);
      const next = Math.max(0, (Number.isNaN(current) ? 0 : current) + delta);
      return { ...prev, [serviceId]: String(next) };
    });
  }

  async function handleAddService(e: FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      onNotify('error', 'Enter a service name.');
      return;
    }

    const parsedPrice = Number.parseInt(newPriceInput, 10);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      onNotify('error', 'Enter a valid whole INR amount (0 or higher).');
      return;
    }

    setCreating(true);
    try {
      await apiFetch<{ service: Service }>('/api/services', {
        method: 'POST',
        body: JSON.stringify({ name: trimmed, priceInr: parsedPrice }),
      });
      await refreshServices();
      setNewName('');
      setNewPriceInput('300');
      onNotify('success', `Added "${trimmed}" at ${formatInr(parsedPrice)}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to add service');
    } finally {
      setCreating(false);
    }
  }

  async function handleSavePrice(svc: Service) {
    const raw = draftPrices[svc._id] ?? String(svc.priceInr);
    const parsedPrice = Number.parseInt(raw, 10);
    if (raw.trim() === '' || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      onNotify('error', 'Enter a valid whole INR amount before saving.');
      return;
    }

    setSavingId(svc._id);
    try {
      await apiFetch<{ service: Service }>(`/api/services/${svc._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ priceInr: parsedPrice }),
      });
      await refreshServices();
      onNotify('success', `Updated ${svc.name} to ${formatInr(parsedPrice)}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update price');
    } finally {
      setSavingId(null);
    }
  }

  async function handleToggleActive(svc: Service) {
    setSavingId(svc._id);
    try {
      await apiFetch<{ service: Service }>(`/api/services/${svc._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !svc.isActive }),
      });
      await refreshServices();
      onNotify(
        'success',
        `${svc.name} is now ${!svc.isActive ? 'active' : 'hidden from new orders'}.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update service');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-2 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage Tailoring Services"
    >
      <div className="mx-auto flex max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-lg flex-col overflow-x-hidden rounded-2xl border border-white/[0.1] bg-[#141519] shadow-2xl sm:w-full md:max-w-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-3.5 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white sm:text-lg">
              Manage Services
            </h2>
            <p className="truncate text-xs text-[#8A919E]">
              Type any exact INR rate directly or use quick − / + adjustments
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close services modal"
            className="shrink-0 rounded-full p-2 text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-w-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3.5 py-4 sm:px-5">
          <form
            onSubmit={handleAddService}
            className="rounded-2xl border border-white/[0.08] bg-[#0A0B0D] p-3.5 sm:p-4"
          >
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#8A919E]">
              Add New Service
            </h3>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Saree Fall & Pico"
                className="min-w-0 flex-1 rounded-xl border border-white/[0.12] bg-[#141519] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5B616E] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/30"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
                <div className="flex items-center gap-1 rounded-xl border border-white/[0.1] bg-[#141519] p-1">
                  <button
                    type="button"
                    onClick={() => stepNewPrice(-50)}
                    aria-label="Decrease new service price by 50"
                    className="flex h-9 w-8 items-center justify-center rounded-lg text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white active:bg-white/[0.12] sm:w-9"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <div className="relative flex items-center">
                    <IndianRupee className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-[#8A919E]" />
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      aria-label="New service price in INR"
                      value={newPriceInput}
                      onChange={(e) => setNewPriceInput(sanitizeAmountInput(e.target.value))}
                      placeholder="300"
                      className="h-9 w-20 rounded-lg border border-white/[0.08] bg-[#0A0B0D] pl-6 pr-1.5 text-center text-sm font-semibold text-white focus:border-[#0052FF] focus:outline-none sm:w-24 sm:pr-2"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => stepNewPrice(50)}
                    aria-label="Increase new service price by 50"
                    className="flex h-9 w-8 items-center justify-center rounded-lg text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white active:bg-white/[0.12] sm:w-9"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#0052FF] px-4 text-sm font-semibold text-white transition hover:bg-[#0045D8] disabled:opacity-60 sm:h-11 sm:px-5"
                >
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Add
                </button>
              </div>
            </div>
          </form>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A919E]">
              Existing Services ({services.length})
            </h3>
            {services.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/[0.12] py-6 text-center text-sm text-[#8A919E]">
                No services found. Add your first service above.
              </p>
            ) : (
              services.map((svc) => {
                const draftRaw = draftPrices[svc._id] ?? String(svc.priceInr);
                const parsedDraft = Number.parseInt(draftRaw, 10);
                const isValidDraft =
                  draftRaw.trim() !== '' && !Number.isNaN(parsedDraft) && parsedDraft >= 0;
                const priceChanged = isValidDraft && parsedDraft !== svc.priceInr;
                const isSaving = savingId === svc._id;

                return (
                  <div
                    key={svc._id}
                    className={`flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                      svc.isActive
                        ? 'border-white/[0.08] bg-[#1E2026]/60'
                        : 'border-white/[0.05] bg-[#0A0B0D] opacity-65'
                    }`}
                  >
                    <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-start">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-white">{svc.name}</p>
                        <p className="text-xs text-[#8A919E]">
                          {svc.isActive ? 'Active in order form' : 'Hidden from order form'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleToggleActive(svc)}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          svc.isActive
                            ? 'bg-[#05B169]/15 text-[#05B169] hover:bg-[#05B169]/25'
                            : 'bg-white/[0.08] text-[#8A919E] hover:bg-white/[0.14]'
                        }`}
                      >
                        {svc.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                      <div className="flex items-center gap-1 rounded-xl border border-white/[0.1] bg-[#0A0B0D] p-1">
                        <button
                          type="button"
                          onClick={() => stepDraftPrice(svc._id, svc.priceInr, -50)}
                          aria-label={`Decrease ${svc.name} price by 50`}
                          className="flex h-9 items-center justify-center rounded-lg px-1.5 text-xs font-semibold text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white active:bg-white/[0.12] sm:px-2"
                        >
                          −50
                        </button>
                        <div className="relative flex items-center">
                          <IndianRupee className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-[#8A919E]" />
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={1}
                            aria-label={`${svc.name} price in INR`}
                            value={draftRaw}
                            onChange={(e) =>
                              setDraftPrices((prev) => ({
                                ...prev,
                                [svc._id]: sanitizeAmountInput(e.target.value),
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && priceChanged) {
                                e.preventDefault();
                                handleSavePrice(svc);
                              }
                            }}
                            className="h-9 w-20 rounded-lg border border-white/[0.08] bg-[#141519] pl-6 pr-1.5 text-center text-sm font-semibold text-white focus:border-[#0052FF] focus:outline-none sm:w-24 sm:pr-2"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => stepDraftPrice(svc._id, svc.priceInr, 50)}
                          aria-label={`Increase ${svc.name} price by 50`}
                          className="flex h-9 items-center justify-center rounded-lg px-1.5 text-xs font-semibold text-[#8A919E] transition hover:bg-white/[0.08] hover:text-white active:bg-white/[0.12] sm:px-2"
                        >
                          +50
                        </button>
                      </div>

                      {priceChanged && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSavePrice(svc)}
                          className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#0052FF] px-4 text-xs font-semibold text-white transition hover:bg-[#0045D8] disabled:opacity-60"
                        >
                          {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
