"use client";

import React, { useState } from "react";
import Link from "next/link";
import { authService } from "@/services/auth.service";
import { useRouter } from "next/navigation";
import { Stethoscope, Eye, EyeOff, ArrowLeft } from "lucide-react";
import AuthHeroBanner from "@/components/admin/AuthHeroBanner";
import { UtilityControls } from "@/components/ui/UtilityControls";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useStatusToasts } from "@/hooks/useStatusToasts";
import { useToast } from "@/hooks/useToast";
import { PasswordInput } from "@/components/ui/PasswordInput";

export default function AdminSignUpForm() {
  const { t } = useLocale();
  const toast = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    organization: "",
    role: "",
    password: "",
    confirmPassword: "",
    bootstrapKey: "",
  });
  useStatusToasts({ error });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      setError(t("agreeToTerms", "You must agree to the Terms of Service and Privacy Policy"));
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError(t("passwordMismatch", "Passwords do not match"));
      return;
    }
    if (formData.password.length < 6) {
      setError(t("passwordMin6", "Password must be at least 6 characters long."));
      return;
    }
    setLoading(true);
    setError("");

    try {
      const result = await authService.signupAdmin(formData);
      if (result?.verificationEmailSent === false) {
        toast.error(
          t("verificationEmailLinkFailedTitle", "We couldn't send your verification email"),
          t(
            "verificationEmailLinkFailedDesc",
            "Your account was created, but the verification email did not go out. Sign in later and use Resend verification email to get a new link."
          )
        );
      } else {
        toast.success(
          t("toastAccountCreated", "Account created"),
          t("toastCheckEmailVerify", "Check your email to verify your account")
        );
      }
      router.push("/auth/admin/sign-in");
    } catch (err: unknown) {
      setError(authService.formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex w-full bg-white font-sans overflow-hidden relative">
      <div className="absolute top-2 end-2 p-2 sm:top-4 sm:end-4 sm:p-4 z-20">
        <UtilityControls />
      </div>
      <AuthHeroBanner />

     
      <div className="flex-1 flex items-start justify-center p-6 sm:p-8 lg:items-center lg:p-16 bg-white overflow-y-auto max-h-dvh">
        <div className="w-full max-w-md space-y-6 my-auto">
         
          <Link href="/auth/admin/sign-in" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            {t("backToLogin", "Back to Login")}
          </Link>

          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white lg:hidden">
                <Stethoscope className="w-5 h-5" />
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">{t("createAnAccount", "Create an account")}</h2>
            </div>
            <p className="text-xs text-slate-400 font-medium">{t("registerAsAdmin", "Register as an administrator to access the platform.")}</p>
          </div>

         {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl font-medium">
              {error}
            </div>
          )}

          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="full-name-input" className="text-[11px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5">
                  {t("fullName", "Full Name")}
                </label>
                <input id="full-name-input"
                  type="text"
                  required
                  placeholder="Dr. Sarah Chen"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
              </div>

              <div>
                <label htmlFor="email-address-input" className="text-[11px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5">
                  {t("emailAddress", "Email Address")}
                </label>
                <input id="email-address-input"
                  type="email"
                  required
                  placeholder="sarah@hospital.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="org-institution-input" className="text-[11px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5">
                {t("orgInstitution", "Organization / Institution")}
              </label>
              <input id="org-institution-input"
                type="text"
                required
                placeholder="Metro General Hospital"
                value={formData.organization}
                onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
            </div>

            <div>
              <label htmlFor="admin-role-input" className="text-[11px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5">
                {t("adminRoleLabel", "Admin Role")}
              </label>
              <select id="admin-role-input"
                required
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              >
                <option value="">{t("selectARole", "Select a role")}</option>
                <option value="super-admin">{t("superAdministrator", "Super Administrator")}</option>
                <option value="clinical-admin">{t("clinicalAdministrator", "Clinical Administrator")}</option>
                <option value="it-security">{t("itSecurityAdministrator", "IT & Security Administrator")}</option>
              </select>
            </div>

            <div>
              <label htmlFor="password-input" className="text-[11px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5">
                {t("passwordLabel", "Password")}
              </label>
              <div className="relative">
                <input id="password-input"
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder={t("createStrongPassword", "Create a strong password")}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-4 py-3 pe-11 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute end-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirm-password-input" className="text-[11px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5">
                {t("confirmPasswordLabel", "Confirm Password")}
              </label>
              <div className="relative">
                <input id="confirm-password-input"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  placeholder={t("repeatPassword", "Repeat your password")}
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  className="w-full px-4 py-3 pe-11 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute end-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-bootstrap-key"
                className="text-[11px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5"
              >
                {t("adminBootstrapKey", "Admin bootstrap key")}
              </label>
              <PasswordInput
                id="admin-bootstrap-key"
                autoComplete="off"
                required
                placeholder={t("adminBootstrapKeyHint", "Provided by the system developer")}
                value={formData.bootstrapKey}
                onChange={(e) => setFormData({ ...formData, bootstrapKey: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                required
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500/20"
              />
              <span className="font-medium text-slate-600">
                {t("iAgreeTo", "I agree to the")} <Link href="/terms" className="text-blue-600 font-semibold hover:underline">{t("termsOfService", "Terms of Service")}</Link> {t("andWord", "and")} <Link href="/privacy" className="text-blue-600 font-semibold hover:underline">{t("privacyPolicyWord", "Privacy Policy")}</Link>
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all disabled:opacity-50"
            >
              {loading ? t("creatingAccount", "Creating Account...") : t("createAccountButton", "Create Account")}
            </button>

            <p className="text-center text-xs text-slate-500">
              {t("haveAccount", "Already have an account?")}{" "}
              <Link href="/auth/admin/sign-in" className="font-bold text-blue-600 hover:underline">
                {t("signInHere", "Sign in here")}
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}