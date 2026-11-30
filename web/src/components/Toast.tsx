import { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 3500);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isSuccess = toast.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-3 right-3 z-50 mx-auto max-w-[calc(100vw-1.5rem)] sm:max-w-md md:bottom-6 md:left-auto md:right-6 md:w-96"
    >
      <div
        className={`flex min-w-0 items-center gap-3 rounded-2xl border px-3.5 py-3 shadow-2xl sm:px-4 ${
          isSuccess
            ? 'border-[#05B169]/40 bg-[#141519] text-white'
            : 'border-[#DF5F67]/40 bg-[#141519] text-white'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#05B169]" />
        ) : (
          <AlertCircle className="h-5 w-5 shrink-0 text-[#DF5F67]" />
        )}
        <p className="min-w-0 flex-1 break-words text-sm font-medium text-white">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded-lg p-1 text-[#8A919E] transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
