"use client";

import { authService } from "@/services/auth.service";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { Stethoscope, Eye, EyeOff, ShieldCheck } from "lucide-react";
import AuthHeroBanner from "@/components/admin/AuthHeroBanner";
import { LanguageDropdown } from "@/components/ui/LanguageDropdown";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useStatusToasts } from "@/hooks/useStatusToasts";
import { useToast } from "@/hooks/useToast";

export default function AdminSignInPage() {
  const router = useRouter();
  const { t } = useLocale();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("admin@pulmoai.com");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  useStatusToasts({ error, success: successMessage });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccessMessage("");

    try {
      const response = await authService.login({ email, password, expectedRole: "ADMIN" });
      if (response?.user?.role && response.user.role !== "ADMIN") {
        setError(t("accessDeniedAdminOnly", "Access denied. This portal is for administrators only."));
        return;
      }
      toast.success(t("toastSignedIn", "Signed in successfully"));
      router.push("/admin/dashboard");
    } catch (err: unknown) {
      setError(authService.formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setError(t("adminResetEmailPrompt", "Please enter your admin email address to reset your password."));
      return;
    }
    try {
      await authService.resetPassword(email);
      setSuccessMessage(`${t("passwordResetSent", "Password reset link sent to")} ${email}. ${t("checkInbox", "Please check your inbox.")}`);
      setError("");
    } catch (err: unknown) {
      setError(authService.formatAuthError(err));
    }
  };

  return (
    <div className="min-h-screen flex w-full bg-white font-sans overflow-hidden relative">
      <div className="absolute top-2 right-2 p-2 sm:top-4 sm:right-4 sm:p-4 z-20">
        <LanguageDropdown />
      </div>
      <AuthHeroBanner />

     
      <div className="flex-1 flex items-center justify-center p-8 lg:p-16 bg-white overflow-y-auto max-h-dvh">
        <div className="w-full max-w-md space-y-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white lg:hidden">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                {t("welcomeBackAdmin", "Welcome back")}
              </h2>
              <p className="text-xs text-slate-400 font-medium mt-1">
                {t("signInAdminDesc", "Sign in to your admin account")}
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl font-medium">
              {error}
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-teal-50 border border-teal-200 text-teal-700 text-xs rounded-xl font-medium">
              {successMessage}
            </div>
          )}

          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
            {" "}
            <div>
              <label htmlFor="email-address-input" className="text-[11px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5">
                {t("emailAddress", "Email Address")}
              </label>
              <input id="email-address-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
            </div>
            <div>
              <label htmlFor="password-input" className="text-[11px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5">
                {t("passwordLabel", "Password")}
              </label>
              <div className="relative">
                <input id="password-input"
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder={t("enterPassword", "Enter your password")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 pr-11 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500/20"
                />
                <span className="font-medium text-slate-600">{t("rememberMe", "Remember me")}</span>
              </label>
              <button
                type="button"
                onClick={() => void handleForgotPassword()}
                className="font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                {t("forgotPassword", "Forgot password?")}
              </button>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all disabled:opacity-50"
            >
              {loading ? t("signingInAdmin", "Signing In...") : t("signInButton", "Sign In")}
            </button>
          </form>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-500 leading-relaxed">
              <strong className="text-slate-700 font-bold">
                {t("secureAdminAccess", "Secure Admin Access")}
              </strong>{" "}
              {t("secureAdminAccessDesc", "— This portal is restricted to authorized administrators only. All sessions are encrypted and monitored.")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
