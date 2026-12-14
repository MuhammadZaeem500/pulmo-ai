"use client";

import type { ToastMessage } from "./Toast";

interface ToastContainerProps {
  toasts: ToastMessage[];
  onClose: (id: string) => void;
}

/**
 * @deprecated Toasts are rendered globally by <ToastProvider>. Kept as a no-op
 * so older imports still compile without rendering a second stack.
 */
export function ToastContainer(props: ToastContainerProps) {
  void props;
  return null;
}
