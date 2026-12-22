"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Mail, Lock, Loader2, Eye, EyeOff, AlertTriangle, CheckCircle2 } from "lucide-react";
import { authService, isEmailNotVerifiedError, isSocialLinkRequiredError } from "@/services/auth.service";
import { UtilityControls } from "@/components/ui/UtilityControls";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useStatusToasts } from "@/hooks/useStatusToasts";
import { useToast } from "@/hooks/useToast";

export default function Login() {
  const router = useRouter();
  const { t } = useLocale();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);

  // Set when the backend answers EMAIL_NOT_VERIFIED, so we can offer a resend.
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");
  useStatusToasts({ error, success: successMessage, info: resendNotice });

  const handleResendVerification = async () => {
    if (!unverifiedEmail) return;
    setResending(true);
    setResendNotice("");
    try {
      const result = await authService.resendEmailOtp(unverifiedEmail);
      setResendNotice(
        result?.message ||
          t(
            "verifyOtpResent",
            "If this email still needs verifying, a new code is on its way."
          )
      );
    } catch (err: unknown) {
      setResendNotice(authService.formatAuthError(err));
    } finally {
      setResending(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setUnverifiedEmail(null);
    setResendNotice("");
    setLoading(true);

    try {
      const response = await authService.login({ email, password, expectedRole: "PATIENT" });
      if (response?.user?.role && response.user.role !== "PATIENT") {
        authService.clearAuthSession();
        setError(t("accessDeniedPatientOnly", "Access denied. This portal is for patients only."));
        return;
      }
      toast.success(t("toastSignedIn", "Signed in successfully"));
      router.push("/patient/dashboard");
    } catch (err: unknown) {
      if (isEmailNotVerifiedError(err)) {
        setUnverifiedEmail(email.trim());
        return;
      }
      setError(authService.formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSocialLogin = async (provider: "google" | "github") => {
    setError("");
    setSuccessMessage("");
    setSocialLoading(provider);

    try {
      const response = provider === "google"
        ? await authService.loginWithGoogle("PATIENT")
        : await authService.loginWithGithub("PATIENT");

      // Unverified provider email: the 6-digit code must be entered first.
      if (response?.requiresEmailVerification) {
        toast.info(
          t("socialVerifyEmailTitle", "Verify your email"),
          t("socialVerifyEmailDesc", "Enter the 6-digit code we emailed you to finish signing up.")
        );
        router.push(
          `/auth/patient/verify-email?email=${encodeURIComponent(response.email ?? "")}`
        );
        return;
      }

      if (response?.user?.role && response.user.role !== "PATIENT") {
        await authService.logout().catch(() => authService.clearAuthSession());
        toast.error(
          t("socialRoleMismatchTitle", "Wrong sign-in portal"),
          `This account is registered as ${response.user.role}. Please sign in through the ${response.user.role.toLowerCase()} portal.`
        );
        return;
      }
      if (response?.isNewUser === true) {
        toast.success(t("toastAccountCreated", "Account created"));
      } else {
        toast.success(t("toastSignedIn", "Signed in successfully"));
      }
      router.push("/patient/dashboard");
    } catch (err: unknown) {
      if (isSocialLinkRequiredError(err)) {
        toast.error(
          t("socialLinkRequiredTitle", "This email is already registered"),
          t(
            "socialLinkRequiredDesc",
            "Sign in with your password, or use a Google account or a GitHub account with a verified email address."
          )
        );
      } else {
        toast.fromError(
          err,
          "socialSignInFailed",
          "We couldn't sign you in with that account. Please try again."
        );
      }
    } finally {
      setSocialLoading(null);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setError(t("forgotPasswordEmailPrompt", "Please enter your email in the field above, then click 'Forgot password?'."));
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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      <div className="absolute top-2 end-2 p-2 sm:top-4 sm:end-4 sm:p-4 z-20">
        <UtilityControls />
      </div>
      <div className="hidden lg:flex bg-linear-to-br from-[#2F80ED] to-[#14B8A6] items-center justify-center p-8 xl:p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxwYXRo dD0iQzM2IDE4YzMuMzE0IDAgNiAyLjY4NiA2IDZzLTIuNjg2IDYtNiA2LTYtMi42ODYtNi02IDIuNjg2LTYgNi02em0wIDE4YzMuMzE0IDAgNiAyLjY4NiA2IDZzLTIuNjg2IDYtNiA2LTYtMi42ODYtNi02IDIuNjg2LTYgNi02eiIgZmlsbD5pPSIjZmZmIiBmaWxsLW9wYWNpdHk9IjIuMDUiLz48L2c+PC9zdmc+')] opacity-20"></div>
        <div className="text-white text-center relative z-10 max-w-lg">
          <div className="w-24 h-24 xl:w-32 xl:h-32 mx-auto mb-6 xl:mb-8 bg-white/15 backdrop-blur-sm rounded-3xl flex items-center justify-center shadow-inner">
            <Activity className="w-12 h-12 xl:w-20 xl:h-20" />
          </div>
          <h2 className="text-2xl xl:text-4xl font-bold mb-3 xl:mb-4">
            {t("welcomeBack", "Welcome Back to PulmoAI")}
          </h2>
          <p className="text-base xl:text-xl opacity-90 leading-relaxed">
            {t("welcomeBackDesc", "Access your AI-powered health dashboard and continue your wellness journey")}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center p-4 sm:p-8 bg-[#F8FAFC]">
        <div className="w-full max-w-md mx-auto">
          <div className="mb-6 sm:mb-8">
            <div className="flex items-center gap-2 mb-4 sm:mb-6">
              <div className="p-2 bg-linear-to-br from-[#2F80ED] to-[#14B8A6] rounded-lg">
                <Activity className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <span className="font-semibold text-lg sm:text-xl bg-linear-to-r from-[#2F80ED] to-[#14B8A6] bg-clip-text text-transparent">
                PulmoAI
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 mb-2">
              {t("loginTitle", "Login to your account")}
            </h1>
            <p className="text-sm sm:text-base text-gray-500">
              {t("loginSubtitle", "Enter your credentials to continue")}
            </p>
          </div>

          <form onSubmit={(event) => void handleLogin(event)} className="space-y-6">
            {unverifiedEmail && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="text-xs text-amber-800">
                    <p className="font-semibold mb-1">
                      {t("emailNotVerifiedTitle", "Email not verified")}
                    </p>
                    <p>
                      {t(
                        "emailNotVerifiedCodeDesc",
                        "Your account is not active yet. Enter the 6-digit code we emailed to"
                      )}{" "}
                      <span className="font-medium">{unverifiedEmail}</span>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    router.push(`/auth/patient/verify-email?email=${encodeURIComponent(unverifiedEmail)}`)
                  }
                  className="mt-3 w-full py-2 bg-amber-600 text-white rounded-lg text-xs font-medium hover:bg-amber-700 transition-colors cursor-pointer"
                >
                  {t("verifyOtpEnterCode", "Enter verification code")}
                </button>

                <button
                  type="button"
                  onClick={() => void handleResendVerification()}
                  disabled={resending}
                  className="mt-2 w-full py-2 border border-amber-300 bg-white text-amber-800 rounded-lg text-xs font-medium hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {resending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Mail className="w-3.5 h-3.5" />
                  )}
                  {t("verifyOtpResend", "Resend code")}
                </button>

                {resendNotice && (
                  <p className="mt-2 flex items-start gap-1.5 text-[11px] text-teal-700">
                    <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>{resendNotice}</span>
                  </p>
                )}
              </div>
            )}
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
            <div>
              <label htmlFor="email-input" className="block text-sm mb-2 text-gray-700 font-medium">{t("emailLabel", "Email")}</label>
              <div className="relative">
                <Mail className="absolute start-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input id="email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full ps-11 pe-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-[#2F80ED] focus:ring-2 focus:ring-[#2F80ED]/20 transition-all text-slate-900 bg-white"
                  placeholder={t("enterEmail", "Enter your email")}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="password-input" className="block text-sm mb-2 text-gray-700 font-medium">
                {t("passwordLabel", "Password")}
              </label>
              <div className="relative">
                <Lock className="absolute start-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input id="password-input"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full ps-11 pe-11 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-[#2F80ED] focus:ring-2 focus:ring-[#2F80ED]/20 transition-all text-slate-900 bg-white"
                  placeholder={t("enterPassword", "Enter your password")}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 accent-[#2F80ED]"
                />
                <span className="text-sm text-gray-700">{t("rememberMe", "Remember me")}</span>
              </label>
              <button
                type="button"
                onClick={() => void handleForgotPassword()}
                className="text-sm text-[#2F80ED] hover:underline cursor-pointer font-medium"
              >
                {t("forgotPassword", "Forgot password?")}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || socialLoading !== null}
              className="w-full py-3 bg-linear-to-r from-[#2F80ED] to-[#14B8A6] text-white rounded-lg hover:opacity-90 transition-opacity shadow-lg shadow-[#2F80ED]/20 cursor-pointer font-medium disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin text-white" />}
              <span>{loading ? t("loggingIn", "Logging in...") : t("loginButton", "Login")}</span>
            </button>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-[#F8FAFC] text-gray-500">
                  {t("continueWith", "Or continue with")}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mt-6">
              <button
                type="button"
                onClick={() => void handleSocialLogin("google")}
                disabled={loading || socialLoading !== null}
                className="flex items-center justify-center gap-2 py-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors bg-white cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {socialLoading === "google" ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.13 0-5.78-2.11-6.73-4.96H1.15v3.14C3.16 21.32 7.22 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.62H1.15C.42 8.1 0 9.77 0 11.5s.42 3.4 1.15 4.88l4.12-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.16 2.68 1.15 6.62l4.12 3.14c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                )}
                <span className="text-sm font-medium text-gray-700">
                  {socialLoading === "google" ? t("connecting", "Connecting...") : t("google", "Google")}
                </span>
              </button>

              {/* <button
                type="button"
                onClick={() => void handleSocialLogin("github")}
                disabled={loading || socialLoading !== null}
                className="flex items-center justify-center gap-2 py-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors bg-white cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {socialLoading === "github" ? (
                  <Loader2 className="w-4 h-4 animate-spin text-slate-800" />
                ) : (
                  <svg
                    className="w-5 h-5 fill-current text-gray-800"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                  </svg>
                )}
                <span className="text-sm font-medium text-gray-700">
                  {socialLoading === "github" ? t("connecting", "Connecting...") : t("github", "GitHub")}
                </span>
              </button> */}
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-gray-600">
            {t("noAccount", "Don't have an account?")}{" "}
            <button
              type="button"
              onClick={() => router.push("/auth/patient/sign-up")}
              className="text-[#2F80ED] hover:underline font-medium cursor-pointer"
            >
              {t("signUpLink", "Sign up")}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
