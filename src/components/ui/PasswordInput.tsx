"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  /** Optional icon placed at the start of the field. */
  icon?: ReactNode;
};

/** Password field with a show/hide button. `className` styles the input. */
export function PasswordInput({ icon, className = "", ...props }: PasswordInputProps) {
  const { t } = useLocale();
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      {icon}
      <input {...props} type={visible ? "text" : "password"} className={`${className} pe-10`} />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={t("showPassword", "Show")}
        aria-pressed={visible}
        className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}
