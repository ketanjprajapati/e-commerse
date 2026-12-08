import {
  useCallback,
  useState,
  type ReactNode,
} from "react";
import { ToastContext, type ToastItem } from "./toast-context";

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
      window.setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const success = useCallback(
    (title: string, description?: string) =>
      showToast({ title, description, variant: "success" }),
    [showToast]
  );

  const error = useCallback(
    (title: string, description?: string) =>
      showToast({ title, description, variant: "error" }),
    [showToast]
  );

  const info = useCallback(
    (title: string, description?: string) =>
      showToast({ title, description, variant: "info" }),
    [showToast]
  );

  const warning = useCallback(
    (title: string, description?: string) =>
      showToast({ title, description, variant: "warning" }),
    [showToast]
  );

  return (
    <ToastContext.Provider
      value={{ toasts, showToast, success, error, info, warning, dismissToast }}
    >
      {children}
    </ToastContext.Provider>
  );
}
