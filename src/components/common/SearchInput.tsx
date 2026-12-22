"use client";

import { Search } from "lucide-react";

interface SearchInputProps {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

/** Full-width search field with a leading icon, used by the doctor list pages. */
export default function SearchInput({ placeholder, value, onChange }: SearchInputProps) {
  return (
    <div className="relative max-w-full">
      <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full ps-11 pe-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 bg-slate-50/50"
      />
    </div>
  );
}
