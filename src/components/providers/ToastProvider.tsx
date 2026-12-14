"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Toast, type ToastAction, type ToastMessage, type ToastType } from "@/components/ui/Toast";
import { useLocale } from "@/components/providers/LocaleProvider";
import { getLocalizedErrorMessage } from "@/lib/error";

/** Most toasts shown at once; the oldest non-loading one is dropped first. */
const MAX_VISIBLE = 4;

const DEFAULT_DURATION: Record<ToastType, number> = {
  success: 4000,
  info: 4500,
  warning: 6000,
  error: 7000,
  loading: 0,
};

export interface ToastOptions {
  action?: ToastAction;
  duration?: number;
  /**
   * Toasts with the same key are merged: the visible one restarts its timer
   * and shows a ×N counter instead of stacking. Defaults to type+title+message.
   */
  dedupeKey?: string;
}

type Notify = (title: string, message?: string, options?: ToastOptions | ToastAction) => string;

export interface ToastApi {
  success: Notify;
  error: Notify;
  warning: Notify;
  info: Notify;
  /** Persistent until dismissed or replaced with `update`. */
  loading: (title: string, message?: string) => string;
  /** Turns an existing toast (e.g. a loading one) into another type. */
  update: (id: string, next: { type: ToastType; title: string; message?: string; action?: ToastAction }) => void;
  dismiss: (id: string) => void;
  /**
   * Error toast for a failed request. Uses the translated network / session /
   * server messages, or the backend's own message, or the translated fallback.
   */
  fromError: (
    error: unknown,
    fallbackKey: string,
    fallback: string,
    titleKey?: string,
    titleFallback?: string,
  ) => string;
}

type StoredToast = ToastMessage & { dedupeKey: string };

const ToastContext = createContext<ToastApi | null>(null);

function isAction(value: ToastOptions | ToastAction | undefined): value is ToastAction {
  return Boolean(value && "label" in value && "onClick" in value);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLocale();
  // Read the current translator through a ref so the API object stays stable
  // across language changes (callers can list `toast` in effect deps safely).
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const [toasts, setToasts] = useState<StoredToast[]>([]);
  // Mirror of `toasts` so ids can be returned synchronously (dedupe needs them).
  const listRef = useRef<StoredToast[]>([]);
  const seq = useRef(0);

  const commit = useCallback((next: StoredToast[]) => {
    listRef.current = next;
    setToasts(next);
  }, []);

  const dismiss = useCallback(
    (id: string) => commit(listRef.current.filter((toast) => toast.id !== id)),
    [commit],
  );

  const push = useCallback(
    (type: ToastType, title: string, message: string | undefined, raw?: ToastOptions | ToastAction) => {
      const options: ToastOptions = isAction(raw) ? { action: raw } : raw ?? {};
      const key = options.dedupeKey ?? `${type}|${title}|${message ?? ""}`;
      const prev = listRef.current;
      const existing = prev.find((toast) => toast.dedupeKey === key);
      if (existing) {
        // Same event again (double-click, retry, re-render): refresh, don't stack.
        commit(
          prev.map((toast) =>
            toast.id === existing.id
              ? {
                  ...toast,
                  title,
                  message,
                  action: options.action ?? toast.action,
                  bump: (toast.bump ?? 0) + 1,
                  count: (toast.count ?? 1) + 1,
                }
              : toast,
          ),
        );
        return existing.id;
      }

      const id = `toast-${++seq.current}`;
      const next: StoredToast = {
          id,
          dedupeKey: key,
          type,
          title,
          message,
          action: options.action,
          duration: options.duration ?? DEFAULT_DURATION[type],
          bump: 0,
          count: 1,
        };
      const list = [...prev, next];
      while (list.length > MAX_VISIBLE) {
        const dropIndex = list.findIndex((toast) => toast.type !== "loading");
        list.splice(dropIndex === -1 ? 0 : dropIndex, 1);
      }
      commit(list);
      return id;
    },
    [commit],
  );

  const update = useCallback<ToastApi["update"]>(
    (id, next) =>
      commit(
        listRef.current.map((toast) =>
        toast.id === id
          ? {
              ...toast,
              ...next,
              dedupeKey: `${next.type}|${next.title}|${next.message ?? ""}`,
              duration: DEFAULT_DURATION[next.type],
              bump: (toast.bump ?? 0) + 1,
              count: 1,
            }
          : toast,
        ),
      ),
    [commit],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, message, options) => push("success", title, message, options),
      error: (title, message, options) => push("error", title, message, options),
      warning: (title, message, options) => push("warning", title, message, options),
      info: (title, message, options) => push("info", title, message, options),
      loading: (title, message) => push("loading", title, message, { dedupeKey: `loading|${title}` }),
      update,
      dismiss,
      fromError: (error, fallbackKey, fallback, titleKey, titleFallback) => {
        const translate = tRef.current;
        const message = getLocalizedErrorMessage(error, translate, fallbackKey, fallback);
        const title = titleKey ? translate(titleKey, titleFallback) : message;
        return push("error", title, titleKey ? message : undefined);
      },
    }),
    [push, update, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <section
        aria-label={t("toastRegionLabel", "Notifications")}
        className="pointer-events-none fixed inset-x-3 bottom-3 z-200 flex flex-col gap-2.5 sm:inset-x-auto sm:end-4 sm:bottom-4 sm:w-96"
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} {...toast} onClose={dismiss} closeLabel={t("dismissNotification", "Dismiss notification")} />
        ))}
      </section>
    </ToastContext.Provider>
  );
}

/** App-wide toasts. Must be used under <ToastProvider> (mounted in the root layout). */
export function useToastContext(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>");
  return ctx;
}
