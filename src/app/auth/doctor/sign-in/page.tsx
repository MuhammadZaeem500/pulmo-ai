"use client";

import { activateOnKey } from '@/lib/a11y';
import { authService, isEmailNotVerifiedError } from "@/services/auth.service";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import Link from "next/link";
import { Stethoscope, ArrowLeft, Eye, EyeOff, Loader2, Clock } from "lucide-react";
import AuthHeroBanner from "@/components/doctor/AuthHeroBanner";
import { LanguageDropdown } from "@/components/ui/LanguageDropdown";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useStatusToasts } from "@/hooks/useStatusToasts";
import { useToast } from "@/hooks/useToast";

export default function DoctorLoginPage() {
  const router = useRouter();
  const { t } = useLocale();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);
  // Set when the backend answers EMAIL_NOT_VERIFIED before admin review even runs.
  const [emailUnverified, setEmailUnverified] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");

  const handleResendVerification = async () => {
    if (!emailUnverified) return;
    setResending(true);
    setResendNotice("");
    try {
      const result = await authService.resendVerificationEmail(emailUnverified);
      setResendNotice(
        result?.message ||
          "If the address is registered and unverified, a new link is on its way."
      );
    } catch (err: unknown) {
      setResendNotice(authService.formatAuthError(err));
    } finally {
      setResending(false);
    }
  };
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });
  useStatusToasts({ error, success: successMessage, info: resendNotice });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleDemoAccess = () => {
    setFormData({
      email: "doctor@hospital.com",
      password: "demopassword123",
      rememberMe: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setLoading(true);

    try {
      const response = await authService.login({
        email: formData.email,
        password: formData.password,
        expectedRole: "DOCTOR",
      });

      if (response.user && response.user.role && response.user.role !== "DOCTOR") {
        setError(t("accessDeniedDoctorOnly", "Access denied. This portal is for doctors only."));
        setLoading(false);
        return;
      }

      toast.success(t("toastSignedIn", "Signed in successfully"));
      router.push("/doctor/dashboard");
    } catch (err: unknown) {
      // Unverified email takes precedence: the account cannot be used at all yet.
      if (isEmailNotVerifiedError(err)) {
        setPendingVerification(false);
        setEmailUnverified(formData.email.trim());
        setResendNotice("");
        setError("");
        return;
      }

      // Detect pending/rejected verification messages from backend
      const errorObj = err as { response?: { data?: { message?: string } }; message?: string };
      const errorMessage =
        errorObj?.response?.data?.message || errorObj?.message || "";

      setEmailUnverified(null);

      if (
        errorMessage.toLowerCase().includes("pending verification") ||
        errorMessage.toLowerCase().includes("pending review")
      ) {
        setPendingVerification(true);
        authService.clearAuthSession();
        setError("");
      } else if (errorMessage.toLowerCase().includes("rejected")) {
        setPendingVerification(false);
        authService.clearAuthSession();
        setError(errorMessage);
      } else {
        setPendingVerification(false);
        setError(authService.formatAuthError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!formData.email) {
      setError(t("resetPasswordPrompt", "Please enter your doctor email address to reset your password."));
      return;
    }
    try {
      await authService.resetPassword(formData.email);
      setSuccessMessage(`${t("passwordResetSent", "Password reset link sent to")} ${formData.email}. ${t("checkInbox", "Please check your inbox.")}`);
      setError("");
    } catch (err: unknown) {
      setError(authService.formatAuthError(err));
    }
  };

  return (
    <div className="min-h-screen flex w-full bg-white font-sans overflow-hidden">
      <div className="absolute top-2 right-2 p-2 sm:top-4 sm:right-4 sm:p-4 z-20">
        <LanguageDropdown />
      </div>
      <AuthHeroBanner />

      <div className="w-full lg:w-1/2 flex flex-col justify-between p-8 sm:p-12 overflow-y-auto max-h-dvh">
        <div>
          <div className="flex flex-col items-start gap-3 mb-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {t("backToHome", "Back to Home")}
            </Link>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-semibold border border-blue-100">
              <Stethoscope className="w-3.5 h-3.5" />
              {t("doctorPortalBadge", "Doctor Portal")}
            </div>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {t("welcomeBackDoctor", "Welcome back, Doctor")}
          </h2>
          <p className="text-sm text-slate-500 mt-1 mb-6">
            {t("signInDoctorDesc", "Sign in to access your patient management dashboard.")}
          </p>

          {emailUnverified && (
            <div className="mb-4 max-w-md p-4 bg-amber-50 border border-amber-200 rounded-xl">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 shrink-0">
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-800">
                    {t("emailNotVerifiedTitle", "Email not verified")}
                  </h4>
                  <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                    {t(
                      "emailNotVerifiedDesc",
                      "Verify your email address to continue. Check your inbox for the link sent to"
                    )}{" "}
                    <span className="font-semibold">{emailUnverified}</span>.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleResendVerification()}
                    disabled={resending}
                    className="mt-3 py-2 px-3 border border-amber-300 bg-white text-amber-800 rounded-lg text-xs font-medium hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {resending
                      ? t("sending", "Sending...")
                      : t("resendVerificationEmail", "Resend verification email")}
                  </button>
                  {resendNotice && (
                    <p className="mt-2 text-[11px] text-teal-700">{resendNotice}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {pendingVerification && (
            <div className="mb-4 max-w-md p-4 bg-amber-50 border border-amber-200 rounded-xl">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 shrink-0">
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-800">{t("verificationPending", "Verification Pending")}</h4>
                  <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                    {t("verificationPendingDesc", "Your doctor account is currently being reviewed by an administrator. You will be able to sign in once your credentials and submitted documents have been verified and approved. This typically takes 1–2 business days.")}
                  </p>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 max-w-md p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl font-medium">
              {error}
            </div>
          )}

          {successMessage && (
            <div className="mb-4 max-w-md p-3 bg-teal-50 border border-teal-200 text-teal-700 text-xs rounded-xl font-medium">
              {successMessage}
            </div>
          )}

          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4 max-w-md">
            <div>
              <label htmlFor="email-address-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t("emailAddress", "Email Address")}
              </label>
              <input id="email-address-input"
                type="email"
                name="email"
                required
                placeholder={t("emailPlaceholder", "doctor@hospital.com")}
                value={formData.email}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 bg-slate-50/50"
              />
            </div>

            <div>
              <label htmlFor="password-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t("passwordLabel", "Password")}
              </label>
              <div className="relative">
                <input id="password-input"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  required
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 bg-slate-50/50 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs py-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formData.rememberMe}
                  onChange={handleChange}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-slate-600 font-medium">{t("keepMeSignedIn", "Keep me signed in")}</span>
              </label>
              <button
                type="button"
                onClick={() => void handleForgotPassword()}
                className="text-blue-600 font-semibold hover:underline cursor-pointer"
              >
                {t("forgotPassword", "Forgot password?")}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-linear-to-r from-blue-600 to-teal-500 text-white font-semibold text-sm hover:opacity-95 transition-opacity flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin text-white" />}
              <span>{loading ? t("signingInButton", "Signing in...") : t("signInToDoctorPortal", "Sign In to Doctor Portal")}</span>
            </button>
          </form>

          <div className="mt-6 max-w-md flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <span>{t("newDoctorText", "New doctor?")}</span>
            <Link
              href="/auth/doctor/sign-up"
              className="text-blue-600 font-semibold hover:underline"
            >
              {t("registerHereLink", "Register here")}
            </Link>
          </div>

          <div role="button" tabIndex={0} onKeyDown={activateOnKey}
            onClick={handleDemoAccess}
            className="mt-8 max-w-md p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-slate-100/80 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                {t("demoAccessTitle", "Demo Access")}
              </span>
              <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                {t("quickFillBadge", "Quick Fill")}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {t("demoAccessDesc", "Click here to auto-fill demo credentials and test the portal instantly.")}
            </p>
          </div>
        </div>

        <div className="mt-8" />
      </div>
    </div>
  );
}
