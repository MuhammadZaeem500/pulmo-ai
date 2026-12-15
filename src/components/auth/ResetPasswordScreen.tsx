"use client";

import { Suspense, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Shield, Stethoscope, Activity, Lock, ArrowLeft, CheckCircle, type LucideIcon } from "lucide-react";
import { authService } from "@/services/auth.service";
import { LanguageDropdown } from "@/components/ui/LanguageDropdown";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useStatusToasts } from "@/hooks/useStatusToasts";

/**
 * Per-portal styling. Tailwind only generates classes it can see in full, so every
 * class string is written out literally here rather than assembled from parts.
 */
export interface ResetPasswordTheme {
  icon: LucideIcon;
  signInPath: string;
  heroClass: string;
  brandIconClass: string;
  brandTextClass: string;
  backClass: string;
  buttonClass: string;
  inputFocusClass: string;
  accentClass: string;
  spinnerClass: string;
}

export const resetPasswordThemes = {
  admin: {
    icon: Shield,
    signInPath: "/auth/admin/sign-in",
    heroClass: "bg-linear-to-br from-[#E74C3C] to-[#C0392B]",
    brandIconClass: "bg-linear-to-br from-[#E74C3C] to-[#C0392B]",
    brandTextClass: "bg-linear-to-r from-[#E74C3C] to-[#C0392B]",
    backClass: "text-red-600",
    buttonClass: "bg-linear-to-r from-[#E74C3C] to-[#C0392B]",
    inputFocusClass: "focus:border-[#E74C3C] focus:ring-[#E74C3C]/20",
    accentClass: "accent-[#E74C3C]",
    spinnerClass: "border-red-500",
  },
  doctor: {
    icon: Stethoscope,
    signInPath: "/auth/doctor/sign-in",
    heroClass: "bg-linear-to-br from-[#9B59B6] to-[#E74C3C]",
    brandIconClass: "bg-linear-to-br from-[#9B59B6] to-[#E74C3C]",
    brandTextClass: "bg-linear-to-r from-[#9B59B6] to-[#E74C3C]",
    backClass: "text-purple-600",
    buttonClass: "bg-linear-to-r from-[#9B59B6] to-[#E74C3C]",
    inputFocusClass: "focus:border-[#9B59B6] focus:ring-[#9B59B6]/20",
    accentClass: "accent-[#9B59B6]",
    spinnerClass: "border-purple-500",
  },
  patient: {
    icon: Activity,
    signInPath: "/auth/patient/sign-in",
    heroClass: "bg-linear-to-br from-[#2F80ED] to-[#14B8A6]",
    brandIconClass: "bg-linear-to-br from-[#2F80ED] to-[#14B8A6]",
    brandTextClass: "bg-linear-to-r from-[#2F80ED] to-[#14B8A6]",
    backClass: "text-blue-600",
    buttonClass: "bg-linear-to-r from-[#2F80ED] to-[#14B8A6]",
    inputFocusClass: "focus:border-[#2F80ED] focus:ring-[#2F80ED]/20",
    accentClass: "accent-[#2F80ED]",
    spinnerClass: "border-blue-500",
  },
} satisfies Record<string, ResetPasswordTheme>;

type Step = "email" | "verify" | "reset" | "success";

function ErrorNotice({ message }: { message: string }): ReactNode {
  return (
    <div className="p-3 bg-red-50 text-red-600 text-xs rounded">
      {message}
    </div>
  );
}

function ResetPasswordForm({ theme }: { theme: ResetPasswordTheme }) {
  const router = useRouter();
  const { t } = useLocale();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const [step, setStep] = useState<Step>(email ? "verify" : "email");
  const [emailInput, setEmailInput] = useState(email);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  useStatusToasts({
    error,
    success:
      step === "success"
        ? t("toastPasswordResetDone", "Password reset. You can sign in with your new password.")
        : "",
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const Icon = theme.icon;
  const inputClass = `w-full px-4 py-3 border border-gray-200 rounded-lg ${theme.inputFocusClass} focus:ring-2`;
  const primaryButtonClass = `w-full py-3 ${theme.buttonClass} text-white rounded-lg`;

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await authService.resetPassword(emailInput);
      setStep("verify");
    } catch (err: unknown) {
      setError(authService.formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetCode || resetCode.length < 6) {
      setError(t("invalidResetCode", "Please enter a valid reset code"));
      return;
    }
    setStep("reset");
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (newPassword !== confirmPassword) {
        setError(t("passwordMismatch", "Passwords do not match"));
        return;
      }
      if (newPassword.length < 8) {
        setError(t("passwordTooShort", "Password must be at least 8 characters"));
        return;
      }
      await authService.resetPassword(emailInput);
      setStep("success");
    } catch (err: unknown) {
      setError(authService.formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      <div className="absolute top-2 right-2 p-2 sm:top-4 sm:right-4 sm:p-4 z-20">
        <LanguageDropdown />
      </div>
      <div className={`hidden lg:flex ${theme.heroClass} items-center justify-center p-8 relative overflow-hidden`}>
        <div className="text-white text-center relative z-10 max-w-lg">
          <div className="w-32 h-32 mx-auto mb-8 bg-white/15 rounded-3xl flex items-center justify-center">
            <Lock className="w-20 h-20" />
          </div>
          <h2 className="text-4xl font-bold mb-3">
            {t("resetPasswordTitle", "Reset Password")}
          </h2>
        </div>
      </div>
      <div className="flex items-center justify-center p-4 sm:p-8 bg-[#F8FAFC]">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <button
              onClick={() => router.back()}
              className={`flex items-center gap-2 ${theme.backClass} mb-4 font-medium text-sm cursor-pointer`}
            >
              <ArrowLeft className="w-4 h-4" /> {t("back", "Back")}
            </button>
            <div className="flex items-center gap-2 mb-4">
              <div className={`p-2 ${theme.brandIconClass} rounded-lg`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
              <span className={`font-semibold text-lg ${theme.brandTextClass} bg-clip-text text-transparent`}>
                PulmoAI
              </span>
            </div>
            <h1 className="text-3xl font-bold text-slate-800">
              {t("resetShort", "Reset")}
            </h1>
          </div>
          {step === "success" && (
            <div className="text-center space-y-6">
              <CheckCircle className="w-16 h-16 text-green-600 mx-auto" />
              <button
                onClick={() => router.push(theme.signInPath)}
                className={`${primaryButtonClass} font-medium cursor-pointer`}
              >
                {t("loginButton", "Login")}
              </button>
            </div>
          )}
          {step === "email" && (
            <form onSubmit={(event) => void handleSendResetEmail(event)} className="space-y-6">
              {error && <ErrorNotice message={error} />}
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className={`${inputClass} bg-white`}
                placeholder={t("emailLabel", "Email")}
                required
              />
              <button
                type="submit"
                disabled={loading}
                className={`${primaryButtonClass} disabled:opacity-50 cursor-pointer`}
              >
                {loading ? t("sending", "Sending...") : t("continue", "Continue")}
              </button>
            </form>
          )}
          {step === "verify" && (
            <form onSubmit={handleVerifyCode} className="space-y-6">
              {error && <ErrorNotice message={error} />}
              <input
                type="text"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                maxLength={6}
                className={`${inputClass} text-center font-mono`}
                placeholder="000000"
                required
              />
              <button type="submit" className={`${primaryButtonClass} cursor-pointer`}>
                {t("verifyAction", "Verify")}
              </button>
            </form>
          )}
          {step === "reset" && (
            <form onSubmit={(event) => void handleResetPassword(event)} className="space-y-6">
              {error && <ErrorNotice message={error} />}
              <input
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={`${inputClass} bg-white`}
                placeholder={t("newPasswordPlaceholder", "New password")}
                required
              />
              <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`${inputClass} bg-white`}
                placeholder={t("confirmPlaceholder", "Confirm")}
                required
              />
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className={theme.accentClass}
                />
                <span className="text-sm">{t("showPassword", "Show")}</span>
              </label>
              <button
                type="submit"
                disabled={loading}
                className={`${primaryButtonClass} disabled:opacity-50 cursor-pointer`}
              >
                {loading ? t("resetting", "Resetting...") : t("resetShort", "Reset")}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/** Full reset-password screen for one portal. Pages pass the portal's theme. */
export function ResetPasswordScreen({ theme }: { theme: ResetPasswordTheme }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className={`w-6 h-6 border-2 ${theme.spinnerClass} border-t-transparent rounded-full animate-spin`}></div>
        </div>
      }
    >
      <ResetPasswordForm theme={theme} />
    </Suspense>
  );
}
