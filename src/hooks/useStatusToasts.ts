"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/hooks/useToast";

type StatusMessages = {
  error?: string | null;
  warning?: string | null;
  success?: string | null;
  info?: string | null;
};

const KINDS = ["error", "warning", "success", "info"] as const;

/**
 * Mirrors a page's existing inline status messages as toasts. A toast fires
 * when a message becomes non-empty or changes text; clearing it (setError(""))
 * does nothing, and a repeat of the same failure is merged by the provider's
 * dedupe instead of stacking.
 */
export function useStatusToasts(messages: StatusMessages) {
  const toast = useToast();
  const previous = useRef<StatusMessages>({});

  const { error, warning, success, info } = messages;

  useEffect(() => {
    const current: StatusMessages = { error, warning, success, info };
    for (const kind of KINDS) {
      const text = current[kind]?.trim();
      if (text && text !== previous.current[kind]) toast[kind](text);
    }
    previous.current = current;
  }, [error, warning, success, info, toast]);
}
