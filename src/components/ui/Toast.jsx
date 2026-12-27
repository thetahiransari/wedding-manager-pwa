import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 right-4 left-4 sm:left-auto z-[70] flex flex-col gap-2 max-w-sm ml-auto pointer-events-none no-print">
      {toasts.map((t) => {
        const tone =
          t.type === 'error'
            ? 'bg-red-950 text-red-50 border-red-800'
            : t.type === 'warning'
            ? 'bg-amber-950 text-amber-50 border-amber-800'
            : t.type === 'info'
            ? 'bg-stone-900 text-stone-50 border-stone-700'
            : 'bg-burgundy-900 text-white border-burgundy-700';

        const Icon =
          t.type === 'error' || t.type === 'warning'
            ? AlertCircle
            : t.type === 'info'
            ? Info
            : CheckCircle2;

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-lg text-sm animate-slide-up ${tone}`}
          >
            <Icon className="w-4 h-4 mt-0.5 shrink-0 opacity-90" />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="opacity-70 hover:opacity-100 shrink-0"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
