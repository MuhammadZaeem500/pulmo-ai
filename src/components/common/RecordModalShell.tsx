"use client";

import React from "react";
import { X, Loader2 } from "lucide-react";

interface RecordModalShellProps {
  icon: React.ReactNode;
  iconWrapperClassName: string;
  title: string;
  subtitle: string;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
  submitting: boolean;
  submitLabel: string;
  submitClassName: string;
  children: React.ReactNode;
}

/**
 * Overlay, card, header, and form footer shared by the doctor's "new record" modals
 * (prescription, diagnostic test). Callers pass their own fields as children.
 */
export default function RecordModalShell({
  icon,
  iconWrapperClassName,
  title,
  subtitle,
  onClose,
  onSubmit,
  submitting,
  submitLabel,
  submitClassName,
  children,
}: RecordModalShellProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-xl w-full p-4 sm:p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className={iconWrapperClassName}>{icon}</div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">{title}</h2>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(event) => void onSubmit(event)} className="space-y-4">
          {children}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-4 sm:pt-5 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-5 py-2.5 text-xs sm:text-sm font-medium text-slate-600 cursor-pointer text-center">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={submitClassName}>
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
