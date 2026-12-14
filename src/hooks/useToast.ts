"use client";

import { useMemo } from "react";
import { useToastContext, type ToastApi } from "@/components/providers/ToastProvider";

export type { ToastApi } from "@/components/providers/ToastProvider";

/**
 * App-wide toast API (success / error / warning / info / loading / update /
 * dismiss / fromError). Toasts render once, from <ToastProvider> in the root
 * layout, so pages no longer mount their own container.
 *
 * `toasts` and `removeToast` are kept for older call sites.
 */
export function useToast(): ToastApi & { toasts: never[]; removeToast: (id: string) => void } {
  const api = useToastContext();
  return useMemo(() => ({ ...api, toasts: [], removeToast: api.dismiss }), [api]);
}
