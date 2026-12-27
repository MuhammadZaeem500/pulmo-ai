"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, CheckCircle2, AlertTriangle, Loader2, Mail } from "lucide-react";
import { authService } from "@/services/auth.service";
import { UtilityControls } from "@/components/ui/UtilityControls";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useStatusToasts } from "@/hooks/useStatusToasts";
import { EmailCodeVerification } from "@/components/auth/EmailCodeVerification";

type Status = "verifying" | "success" | "error";
export type VerifyPortal = "patient" | "doctor" | "admin";

function portalFromRole(role?: string): VerifyPortal | null {
  const value = role?.toLowerCase();
  return value === "admin" || value === "doctor" || value === "patient" ? value : null;
}

/**
 * Legacy link verification for `?token=` URLs (doctors, admins, and links sent
 * before the code flow). Patients verify with a code instead.
 */
function LinkVerification({ token, portal }: { token: string; portal: VerifyPortal }) {
  const router = useRouter();
  const { t } = useLocale();
  const [status, setStatus] = useState<Status>(token ? "verifying" : "error");
  // Links emailed before the role was added land on the patient page, so the
  // role returned by the API wins over the route.
  const [accountPortal, setAccountPortal] = useState<VerifyPortal>(portal);
  const [message, setMessage] = useState(() =>
    token
      ? ""
      : t(
          "verifyMissingToken",
          "This verification link is missing its token. Please request a new email.",
        ),
  );
  const [email, setEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");
  useStatusToasts({
    success: status === "success" ? message : "",
    error: status === "error" ? message : "",
    info: resendNotice,
  });

  // React strict mode mounts twice in development; never consume the token twice.
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let cancelled = false;

    if (!token) {
      return;
    }

    void (async () => {
      try {
        const result = await authService.verifyEmailToken(token);
        if (cancelled) return;
        setAccountPortal(portalFromRole(result.role) ?? portal);
        setStatus("success");
        setMessage(
          result.message ||
            t("verifySuccess", "Email successfully verified! You can now sign in.")
        );
      } catch (err: unknown) {
        if (cancelled) return;
        setStatus("error");
        setMessage(authService.formatAuthError(err));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, portal, t]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setResendNotice(t("enterEmail", "Enter your email"));
      return;
    }

    setResending(true);
    setResendNotice("");
    try {
      const result = await authService.resendVerificationEmail(email);
      setResendNotice(
        result?.message ||
          t(
            "resendVerificationSent",
            "If the address is registered and unverified, a new link is on its way."
          )
      );
    } catch (err: unknown) {
      setResendNotice(authService.formatAuthError(err));
    } finally {
      setResending(false);
    }
  };

  const signInHref = `/auth/${accountPortal}/sign-in`;
  const codeRouteHref = email
    ? `/auth/patient/verify-email?email=${encodeURIComponent(email.trim())}`
    : "/auth/patient/verify-email";

  return (
    <>
      {status === "verifying" && (
        <div className="text-center py-10">
          <Loader2 className="w-10 h-10 text-[#2F80ED] animate-spin mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-800 mb-2">
            {t("verifyInProgress", "Verifying your email...")}
          </h1>
          <p className="text-sm text-gray-500">
            {t("verifyPleaseWait", "This will only take a moment.")}
          </p>
        </div>
      )}

      {status === "success" && (
        <div className="text-center">
          <CheckCircle2 className="w-14 h-14 text-teal-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-800 mb-2">
            {t("verifyTitleSuccess", "Email verified")}
          </h1>
          <p className="text-sm text-gray-600 mb-6">{message}</p>
          <button
            type="button"
            onClick={() => router.push(signInHref)}
            className="w-full py-3 bg-linear-to-r from-[#2F80ED] to-[#14B8A6] text-white rounded-lg hover:opacity-90 transition-opacity shadow-lg shadow-[#2F80ED]/20 cursor-pointer font-medium"
          >
            {t("continueToSignIn", "Continue to sign in")}
          </button>
        </div>
      )}

      {status === "error" && (
        <div>
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-800 mb-2 text-center">
            {t("verifyTitleError", "We couldn't verify this link")}
          </h1>
          <p className="text-sm text-gray-600 mb-6 text-center">{message}</p>

          <form onSubmit={(event) => void handleResend(event)} className="space-y-3">
            <label htmlFor="resend-verification-prompt-input" className="block text-sm text-gray-700 font-medium">
              {t("resendVerificationPrompt", "Request a new verification email")}
            </label>
            <div className="relative">
              <Mail className="absolute start-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input id="resend-verification-prompt-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("enterEmail", "Enter your email")}
                className="w-full ps-11 pe-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-[#2F80ED] focus:ring-2 focus:ring-[#2F80ED]/20 text-slate-900 bg-white"
                required
              />
            </div>
            <button
              type="submit"
              disabled={resending}
              className="w-full py-3 border border-[#2F80ED] text-[#2F80ED] rounded-lg hover:bg-blue-50 transition-colors cursor-pointer font-medium disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {resending && <Loader2 className="w-4 h-4 animate-spin" />}
              {t("resendVerificationEmail", "Resend verification email")}
            </button>
          </form>

          {resendNotice && (
            <div className="mt-4 p-3 bg-teal-50 border border-teal-200 text-teal-700 text-xs rounded-xl font-medium">
              {resendNotice}
            </div>
          )}

          {portal === "patient" && (
            <button
              type="button"
              onClick={() => router.push(codeRouteHref)}
              className="mt-4 w-full text-sm text-[#2F80ED] hover:underline cursor-pointer"
            >
              {t("verifyUseCodeInstead", "Enter a 6-digit code instead")}
            </button>
          )}

          <button
            type="button"
            onClick={() => router.push(signInHref)}
            className="mt-4 w-full text-sm text-gray-500 hover:text-[#2F80ED] cursor-pointer"
          >
            {t("backToSignIn", "Back to sign in")}
          </button>
        </div>
      )}
    </>
  );
}

function VerifyEmailContent({ portal }: { portal: VerifyPortal }) {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const email = searchParams.get("email") || "";

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4 sm:p-8 relative">
      <div className="absolute top-2 end-2 p-2 sm:top-4 sm:end-4 sm:p-4 z-20">
        <UtilityControls />
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-100 p-6 sm:p-8">
        <div className="flex items-center gap-2 mb-6">
          <div className="p-2 bg-linear-to-br from-[#2F80ED] to-[#14B8A6] rounded-lg">
            <Activity className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <span className="font-semibold text-lg sm:text-xl bg-linear-to-r from-[#2F80ED] to-[#14B8A6] bg-clip-text text-transparent">
            PulmoAI
          </span>
        </div>

        {token || portal !== "patient" ? (
          <LinkVerification key={token} token={token} portal={portal} />
        ) : (
          <EmailCodeVerification initialEmail={email} />
        )}
      </div>
    </div>
  );
}

/** Email verification screen shared by the patient, doctor and admin routes. */
export function VerifyEmailScreen({ portal }: { portal: VerifyPortal }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      }
    >
      <VerifyEmailContent portal={portal} />
    </Suspense>
  );
}
