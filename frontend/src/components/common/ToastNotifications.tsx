import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from "lucide-react";
import { useToast, type ToastVariant } from "../../context/toast-context";

const variantStyles: Record<
  ToastVariant,
  { container: string; icon: typeof CheckCircle2 }
> = {
  success: {
    container: "bg-white border-emerald-200 text-slate-900",
    icon: CheckCircle2,
  },
  error: {
    container: "bg-white border-rose-200 text-slate-900",
    icon: AlertCircle,
  },
  warning: {
    container: "bg-white border-amber-200 text-slate-900",
    icon: AlertTriangle,
  },
  info: {
    container: "bg-white border-sky-200 text-slate-900",
    icon: Info,
  },
};

const iconColors: Record<ToastVariant, string> = {
  success: "text-emerald-600",
  error: "text-rose-600",
  warning: "text-amber-600",
  info: "text-sky-600",
};

export default function ToastNotifications() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 w-full max-w-sm px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const config = variantStyles[toast.variant];
        const Icon = config.icon;
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 p-4 rounded-xl border shadow-lg transition-all ${config.container}`}
          >
            <Icon size={18} className={`shrink-0 mt-0.5 ${iconColors[toast.variant]}`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-slate-500 mt-0.5 break-words">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
