"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Shield, Stethoscope, Activity, Lock, ArrowLeft, CheckCircle, type LucideIcon } from "lucide-react";
import { authService } from "@/services/auth.service";
import { UtilityControls } from "@/components/ui/UtilityControls";
import { useLocale } from "@/components/providers/LocaleProvider";
import { PasswordInput } from "@/components/ui/PasswordInput";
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
    spinnerClass: "border-blue-500",
  },
} satisfies Record<string, ResetPasswordTheme>;

type Step = "email" | "reset" | "success";

const CODE_LENGTH = 6;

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
  const [step, setStep] = useState<Step>("email");
  const [emailInput, setEmailInput] = useState(searchParams.get("email") || "");
  const [cooldown, setCooldown] = useState(0);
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

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const Icon = theme.icon;
  const inputClass = `w-full px-4 py-3 border border-gray-200 rounded-lg ${theme.inputFocusClass} focus:ring-2`;
  const primaryButtonClass = `w-full py-3 ${theme.buttonClass} text-white rounded-lg`;

  const sendCode = async () => {
    setError("");
    setLoading(true);
    try {
      const result = await authService.requestPasswordReset(emailInput.trim());
      setCooldown(result?.resendAfterSeconds ?? 60);
      setStep("reset");
    } catch (err: unknown) {
      setError(authService.formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (resetCode.length !== CODE_LENGTH) {
        setError(t("invalidResetCode", "Please enter a valid reset code"));
        return;
      }
      if (newPassword !== confirmPassword) {
        setError(t("passwordMismatch", "Passwords do not match"));
        return;
      }
      if (newPassword.length < 8) {
        setError(t("passwordTooShort", "Password must be at least 8 characters"));
        return;
      }
      await authService.resetPassword(emailInput.trim(), resetCode, newPassword);
      setStep("success");
    } catch (err: unknown) {
      setError(authService.formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      <div className="absolute top-2 end-2 p-2 sm:top-4 sm:end-4 sm:p-4 z-20">
        <UtilityControls />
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
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendCode();
              }}
              className="space-y-6"
            >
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
          {step === "reset" && (
            <form onSubmit={(event) => void handleResetPassword(event)} className="space-y-6">
              {error && <ErrorNotice message={error} />}
              <p className="text-sm text-gray-600">
                {t("resetCodeSentInfo", "If an account uses this email, we sent it a 6-digit code. The code expires in 10 minutes.")}{" "}
                <span className="font-semibold">{emailInput}</span>
              </p>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label={t("verifyOtpCodeLabel", "6-digit code")}
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
                className={`${inputClass} bg-white text-center font-mono`}
                placeholder="000000"
                required
              />
              <PasswordInput
                autoComplete="new-password"
                aria-label={t("newPasswordPlaceholder", "New password")}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={`${inputClass} bg-white`}
                placeholder={t("newPasswordPlaceholder", "New password")}
                required
              />
              <PasswordInput
                autoComplete="new-password"
                aria-label={t("confirmPlaceholder", "Confirm")}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`${inputClass} bg-white`}
                placeholder={t("confirmPlaceholder", "Confirm")}
                required
              />
              <button
                type="submit"
                disabled={loading}
                className={`${primaryButtonClass} disabled:opacity-50 cursor-pointer`}
              >
                {loading ? t("resetting", "Resetting...") : t("resetShort", "Reset")}
              </button>
              <button
                type="button"
                onClick={() => void sendCode()}
                disabled={loading || cooldown > 0}
                className={`w-full text-sm font-medium ${theme.backClass} disabled:opacity-50 cursor-pointer`}
              >
                {cooldown > 0
                  ? `${t("verifyOtpResendIn", "Resend code in")} ${cooldown}s`
                  : t("verifyOtpResend", "Resend code")}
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
