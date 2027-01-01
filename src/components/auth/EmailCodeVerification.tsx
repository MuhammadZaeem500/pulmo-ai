"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Mail, ShieldCheck } from "lucide-react";
import { authService } from "@/services/auth.service";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useToast } from "@/hooks/useToast";

const CODE_LENGTH = 6;
const DEFAULT_RESEND_COOLDOWN_SECONDS = 60;

type EmailCodeVerificationProps = {
  /** Address to prefill, taken from the `email` query parameter. */
  initialEmail: string;
};

/**
 * Patient sign-up verification: the user types the 6-digit code from the
 * sign-up email. Used by /auth/patient/verify-email when there is no link token.
 */
export function EmailCodeVerification({ initialEmail }: EmailCodeVerificationProps) {
  const router = useRouter();
  const { t } = useLocale();
  const toast = useToast();

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  /**
   * Keeps digits only, so pasted text such as "123 456" becomes "123456". The
   * input has no maxLength: it would cut the text before the spaces are removed.
   */
  const handleCodeChange = (event: ChangeEvent<HTMLInputElement>) => {
    setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH));
  };

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    const address = email.trim();

    if (!address) {
      toast.error(t("enterEmail", "Enter your email"));
      return;
    }
    if (code.length !== CODE_LENGTH) {
      toast.error(t("verifyOtpIncomplete", "Enter all 6 digits of the code."));
      return;
    }

    setVerifying(true);
    try {
      const result = await authService.verifyEmailOtp(address, code);
      setVerified(true);
      toast.success(
        t("verifyTitleSuccess", "Email verified"),
        result?.message || t("verifySuccess", "Email successfully verified! You can now sign in.")
      );
    } catch (err: unknown) {
      toast.fromError(
        err,
        "verifyOtpFailed",
        "We couldn't verify that code. Please check it and try again."
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    const address = email.trim();

    if (!address) {
      toast.error(t("enterEmail", "Enter your email"));
      return;
    }

    setResending(true);
    try {
      const result = await authService.resendEmailOtp(address);
      setCooldown(result?.resendAfterSeconds ?? DEFAULT_RESEND_COOLDOWN_SECONDS);
      toast.success(
        t(
          "verifyOtpResent",
          "If this email still needs verifying, a new code is on its way."
        )
      );
    } catch (err: unknown) {
      toast.fromError(
        err,
        "verifyOtpResendFailed",
        "We couldn't send a new code. Please try again."
      );
    } finally {
      setResending(false);
    }
  };

  if (verified) {
    return (
      <div className="text-center">
        <CheckCircle2 className="w-14 h-14 text-teal-500 mx-auto mb-4" aria-hidden="true" />
        <h1 className="text-xl font-bold text-slate-800 mb-2">
          {t("verifyTitleSuccess", "Email verified")}
        </h1>
        <p className="text-sm text-gray-600 mb-6">
          {t("verifySuccess", "Email successfully verified! You can now sign in.")}
        </p>
        <button
          type="button"
          onClick={() => router.push("/auth/patient/sign-in")}
          className="w-full py-3 bg-linear-to-r from-[#2F80ED] to-[#14B8A6] text-white rounded-lg hover:opacity-90 transition-opacity shadow-lg shadow-[#2F80ED]/20 cursor-pointer font-medium"
        >
          {t("continueToSignIn", "Continue to sign in")}
        </button>
      </div>
    );
  }

  const codeComplete = code.length === CODE_LENGTH;
  const resendLabel =
    cooldown > 0
      ? `${t("verifyOtpResendIn", "Resend code in")} ${cooldown}s`
      : t("verifyOtpResend", "Resend code");

  return (
    <div>
      <div className="text-center mb-6">
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-linear-to-br from-[#2F80ED] to-[#14B8A6] flex items-center justify-center">
          <ShieldCheck className="w-7 h-7 text-white" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-slate-800 mb-2">
          {t("verifyOtpTitle", "Enter your verification code")}
        </h1>
        <p className="text-sm text-gray-600">
          {t(
            "verifyOtpDescription",
            "We sent a 6-digit code to your email. Enter it below to activate your account. The code expires in 10 minutes."
          )}
        </p>
      </div>

      <form onSubmit={(event) => void handleVerify(event)} className="space-y-5" noValidate>
        <div className="space-y-2">
          <label htmlFor="verify-otp-email" className="block text-sm text-gray-700 font-medium">
            {t("emailAddressLabel", "Email address")}
          </label>
          <div className="relative">
            <Mail className="absolute start-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
            <input
              id="verify-otp-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("enterEmail", "Enter your email")}
              className="w-full ps-11 pe-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-[#2F80ED] focus:ring-2 focus:ring-[#2F80ED]/20 text-slate-900 bg-white"
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="verify-otp-code" className="block text-sm text-gray-700 font-medium">
            {t("verifyOtpCodeLabel", "6-digit code")}
          </label>
          <input
            id="verify-otp-code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            value={code}
            onChange={handleCodeChange}
            placeholder="000000"
            aria-describedby="verify-otp-hint"
            className="w-full py-3 text-center text-2xl font-semibold tracking-[0.5em] border border-gray-200 rounded-lg focus:outline-none focus:border-[#2F80ED] focus:ring-2 focus:ring-[#2F80ED]/20 text-slate-900 bg-white"
            required
          />
          <p id="verify-otp-hint" className="text-xs text-gray-500">
            {t("verifyOtpCodeHint", "Paste the code or type all six digits.")}
          </p>
        </div>

        <button
          type="submit"
          disabled={verifying || !codeComplete}
          className="w-full py-3 bg-linear-to-r from-[#2F80ED] to-[#14B8A6] text-white rounded-lg hover:opacity-90 transition-opacity shadow-lg shadow-[#2F80ED]/20 cursor-pointer font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {verifying && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {t("verifyOtpSubmit", "Verify code")}
        </button>
      </form>

      <button
        type="button"
        onClick={() => void handleResend()}
        disabled={resending || cooldown > 0}
        className="mt-4 w-full py-3 border border-[#2F80ED] text-[#2F80ED] rounded-lg hover:bg-blue-50 transition-colors cursor-pointer font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {resending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
        {resendLabel}
      </button>

      <button
        type="button"
        onClick={() => router.push("/auth/patient/sign-in")}
        className="mt-6 w-full text-sm text-gray-500 hover:text-[#2F80ED] cursor-pointer"
      >
        {t("backToSignIn", "Back to sign in")}
      </button>
    </div>
  );
}
