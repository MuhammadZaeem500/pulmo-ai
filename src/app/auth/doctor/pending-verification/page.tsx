"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Clock3, Stethoscope } from "lucide-react";
import { LanguageDropdown } from "@/components/ui/LanguageDropdown";
import { useLocale } from "@/components/providers/LocaleProvider";
import { authService } from "@/services/auth.service";

export default function DoctorPendingVerificationPage() {
  const { t } = useLocale();

  useEffect(() => {
    void authService.logout();
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="absolute right-4 top-4 sm:right-8 sm:top-8">
        <LanguageDropdown />
      </div>
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <Clock3 className="h-8 w-8" />
        </div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
          <Stethoscope className="h-3.5 w-3.5" />
          PulmoAI
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          {t("pendingVerificationTitle")}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {t("pendingVerificationMessage")}
        </p>
        <Link
          href="/auth/doctor/sign-in"
          className="mt-7 inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700"
        >
          {t("backToDoctorSignIn")}
        </Link>
      </section>
    </main>
  );
}
