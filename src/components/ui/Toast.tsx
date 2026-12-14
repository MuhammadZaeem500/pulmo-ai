"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from "lucide-react";

export type ToastType = "success" | "error" | "warning" | "info" | "loading";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  /** Auto-dismiss delay in ms. 0 keeps the toast until it is dismissed. */
  duration?: number;
  action?: ToastAction;
  /** Incremented when an identical toast is raised again: restarts the timer. */
  bump?: number;
  /** How many times an identical toast was raised while this one was visible. */
  count?: number;
  /** Provider-internal grouping key; ignored by the card. */
  dedupeKey?: string;
}

interface ToastProps extends ToastMessage {
  onClose: (id: string) => void;
  closeLabel: string;
}

const EXIT_MS = 200;

const STYLES: Record<
  ToastType,
  { icon: typeof Info; card: string; icon_: string; bar: string; action: string }
> = {
  success: {
    icon: CheckCircle2,
    card: "border-emerald-200 bg-white dark:border-emerald-800 dark:bg-slate-900",
    icon_: "text-emerald-600 dark:text-emerald-400",
    bar: "bg-emerald-500",
    action: "text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950",
  },
  error: {
    icon: XCircle,
    card: "border-red-200 bg-white dark:border-red-800 dark:bg-slate-900",
    icon_: "text-red-600 dark:text-red-400",
    bar: "bg-red-500",
    action: "text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950",
  },
  warning: {
    icon: AlertTriangle,
    card: "border-amber-200 bg-white dark:border-amber-800 dark:bg-slate-900",
    icon_: "text-amber-600 dark:text-amber-400",
    bar: "bg-amber-500",
    action: "text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950",
  },
  info: {
    icon: Info,
    card: "border-blue-200 bg-white dark:border-blue-800 dark:bg-slate-900",
    icon_: "text-blue-600 dark:text-blue-400",
    bar: "bg-blue-500",
    action: "text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950",
  },
  loading: {
    icon: Loader2,
    card: "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900",
    icon_: "text-slate-500 animate-spin motion-reduce:animate-none",
    bar: "bg-slate-400",
    action: "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800",
  },
};

/**
 * One toast card. Owns its own timer so hovering or focusing it pauses
 * auto-dismiss (WCAG 2.2.1), and re-arms the timer when `bump` changes.
 */
export function Toast({
  id,
  type,
  title,
  message,
  duration = 4000,
  action,
  bump = 0,
  count = 1,
  onClose,
  closeLabel,
}: ToastProps) {
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(duration);
  const startedRef = useRef(0);
  const s = STYLES[type];
  const Icon = s.icon;

  const close = useCallback(() => {
    setExiting(true);
    window.setTimeout(() => onClose(id), EXIT_MS);
  }, [id, onClose]);

  // A repeat of the same toast restarts the countdown instead of stacking.
  useEffect(() => {
    remainingRef.current = duration;
  }, [bump, duration]);

  useEffect(() => {
    if (!duration || paused || exiting) return;
    startedRef.current = Date.now();
    const timer = window.setTimeout(close, remainingRef.current);
    return () => {
      window.clearTimeout(timer);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedRef.current));
    };
  }, [duration, paused, exiting, close, bump]);

  const urgent = type === "error" || type === "warning";

  return (
    <div
      role={urgent ? "alert" : "status"}
      aria-live={urgent ? "assertive" : "polite"}
      aria-atomic="true"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`pointer-events-auto w-full overflow-hidden rounded-xl border shadow-lg ring-1 ring-black/5 ${s.card} ${
        exiting ? "toast-exit" : "toast-enter"
      }`}
    >
      <div className="flex items-start gap-3 p-3.5 sm:p-4">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${s.icon_}`} aria-hidden="true" />
        <div className="min-w-0 flex-1 text-start">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {title}
            {count > 1 && (
              <span className="ms-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                ×{count}
              </span>
            )}
          </p>
          {message && (
            <p className="mt-0.5 text-sm wrap-break-word text-slate-600 dark:text-slate-300">{message}</p>
          )}
          {action && (
            <button
              type="button"
              onClick={() => {
                action.onClick();
                close();
              }}
              className={`-ms-2 mt-2 rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${s.action}`}
            >
              {action.label}
            </button>
          )}
        </div>
        {type !== "loading" && (
          <button
            type="button"
            onClick={close}
            aria-label={closeLabel}
            className="-me-1 -mt-1 shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {duration > 0 && (
        <div className="h-0.5 bg-slate-100 dark:bg-slate-800" aria-hidden="true">
          <div
            key={bump}
            className={`toast-progress h-full ${s.bar}`}
            style={{
              animationDuration: `${duration}ms`,
              animationPlayState: paused ? "paused" : "running",
            }}
          />
        </div>
      )}
    </div>
  );
}
