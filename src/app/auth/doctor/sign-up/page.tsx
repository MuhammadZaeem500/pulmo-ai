"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { authService } from "@/services/auth.service";
import { useRouter } from "next/navigation";
import {
  Stethoscope,
  ArrowLeft,
  Eye,
  EyeOff,
  ChevronRight,
  Upload,
  ShieldCheck,
  CheckCircle2,
  FileText,
  X,
} from "lucide-react";
import AuthHeroBanner from "@/components/doctor/AuthHeroBanner";
import { UtilityControls } from "@/components/ui/UtilityControls";
import { useLocale } from "@/components/providers/LocaleProvider";
import AuthStepper from "@/components/doctor/AuthStepper";
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from "firebase/auth";
import "@/lib/firebase";
import { useStatusToasts } from "@/hooks/useStatusToasts";
import { useToast } from "@/hooks/useToast";

type DocFieldKey =
  | "cnicFront"
  | "cnicBack"
  | "practiceLicense"
  | "pmdcCertificate";

export default function DoctorRegisterPage() {
  const { t } = useLocale();
  const toast = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [step, setStep] = useState(1);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [error, setError] = useState("");
  const [recaptchaKey, setRecaptchaKey] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const [confirmationResult, setConfirmationResult] =
    useState<ConfirmationResult | null>(null);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    specialty: "",
    hospital: "",
    pmdcNumber: "",
    medicalRegNumber: "",
    qualifications: "",
    experience: "",
    cnicFront: null as File | null,
    cnicBack: null as File | null,
    practiceLicense: null as File | null,
    pmdcCertificate: null as File | null,
    otp: ["", "", "", "", "", ""],
  });
  useStatusToasts({ error });

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendTimer]);

  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {}
        recaptchaVerifierRef.current = null;
      }
    };
  }, []);

  const formatE164Phone = (raw: string) => {
    const digits = raw.replace(/[^\d+]/g, "");
    if (digits.startsWith("+")) return digits;
    if (digits.startsWith("0")) return `+92${digits.slice(1)}`;
    if (digits.startsWith("92")) return `+${digits}`;
    return `+92${digits}`;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleFileChange = (field: DocFieldKey, file: File | null) => {
    if (file) {
      const allowedTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "application/pdf",
      ];
      if (!allowedTypes.includes(file.type)) {
        setError("Invalid file format. Please upload JPG, PNG, or PDF only.");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError("File size must be under 10MB.");
        return;
      }
    }
    setError("");
    setFormData((prev) => ({ ...prev, [field]: file }));
  };

  const triggerSendOtp = async (): Promise<boolean> => {
    if (!formData.phone.trim()) {
      setError("Phone number is required before sending OTP.");
      return false;
    }

    setSendingOtp(true);
    setError("");

    try {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {}
        recaptchaVerifierRef.current = null;
      }

      const containerId = `recaptcha-container-${Date.now()}`;
      const mountEl = document.getElementById("recaptcha-host");
      if (mountEl) {
        mountEl.innerHTML = `<div id="${containerId}"></div>`;
      }

      const auth = getAuth();
      const verifier = new RecaptchaVerifier(auth, containerId, {
        size: "invisible",
      });
      await verifier.render();
      recaptchaVerifierRef.current = verifier;

      const formattedPhone = formatE164Phone(formData.phone);
      const confirmation = await signInWithPhoneNumber(
        auth,
        formattedPhone,
        verifier,
      );

      setConfirmationResult(confirmation);
      setResendTimer(60);
      return true;
    } catch (err: unknown) {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {}
        recaptchaVerifierRef.current = null;
      }
      const mountEl = document.getElementById("recaptcha-host");
      if (mountEl) {
        mountEl.innerHTML = "";
      }
      setRecaptchaKey((k) => k + 1);
      const errMsg = err instanceof Error ? err.message : "";
      setError(
        errMsg ||
          "Failed to send SMS OTP. Make sure the number uses +92 format.",
      );
      return false;
    } finally {
      setSendingOtp(false);
    }
  };

  const handleOtpChange = (value: string, index: number) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      const next = [...formData.otp];
      next[index] = "";
      setFormData((prev) => ({ ...prev, otp: next }));
      return;
    }

    if (clean.length > 1) {
      const digits = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      digits.forEach((digit, idx) => {
        next[idx] = digit;
      });
      setFormData((prev) => ({ ...prev, otp: next }));
      otpRefs.current[Math.min(digits.length, 5)]?.focus();
      return;
    }

    const next = [...formData.otp];
    next[index] = clean;
    setFormData((prev) => ({ ...prev, otp: next }));

    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
  ) => {
    if (e.key === "Backspace" && !formData.otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleContinue = async (e: React.FormEvent) => {
    try {
      e.preventDefault();
      setError("");

      if (step === 1) {
        if (
          !formData.firstName.trim() ||
          !formData.lastName.trim() ||
          !formData.email.trim() ||
          !formData.phone.trim()
        ) {
          setError("Please fill in all required personal information fields.");
          return;
        }
        if (formData.password !== formData.confirmPassword) {
          setError("Passwords do not match!");
          return;
        }
        if (formData.password.length < 6) {
          setError("Password must be at least 6 characters long.");
          return;
        }
      }

      if (step === 2) {
        if (
          !formData.specialty ||
          !formData.hospital.trim() ||
          !formData.pmdcNumber.trim()
        ) {
          setError(
            "Specialty, Hospital Affiliation, and PMDC Number are required.",
          );
          return;
        }
      }

      if (step === 3) {
        if (
          !formData.cnicFront ||
          !formData.cnicBack ||
          !formData.practiceLicense
        ) {
          setError(
            "Please upload CNIC Front, CNIC Back, and your Approved Medical Practice License.",
          );
          return;
        }
        const sent = await triggerSendOtp();
        if (sent) {
          setStep(4);
        }
        return;
      }

      if (step < 4) {
        setStep(step + 1);
        return;
      }

      if (step === 4) {
        const otpCode = formData.otp.join("").trim();
        if (otpCode.length !== 6) {
          setError("Please enter the complete 6-digit OTP code.");
          return;
        }
        if (!confirmationResult) {
          setError("OTP session expired. Please click Resend OTP.");
          return;
        }

        setLoading(true);
        try {
          const credential = await confirmationResult.confirm(otpCode);
          const phoneIdToken = await credential.user.getIdToken();

          const result = await authService.signupDoctor({
            ...formData,
            phone: formatE164Phone(formData.phone),
            firebaseUid: credential.user.uid,
            idToken: phoneIdToken,
            otp: otpCode,
          });
          toast.success(t("toastPhoneVerified", "Phone verified"), t("toastAccountCreated", "Account created"));
          if (result?.verificationEmailSent === false) {
            // The account exists, but the verification link never left the server.
            toast.error(
              t("verificationEmailLinkFailedTitle", "We couldn't send your verification email"),
              t(
                "verificationEmailLinkFailedDesc",
                "Your account was created, but the verification email did not go out. Sign in later and use Resend verification email to get a new link."
              )
            );
          }
          router.push("/auth/doctor/sign-up/consultation-hours");
        } catch (err: unknown) {
          const code = (err as { code?: string })?.code;
          if (code === "auth/invalid-verification-code") {
            setError("Invalid 6-digit OTP code. Please try again.");
          } else if (code === "auth/code-expired") {
            setError("OTP expired. Click Resend OTP to get a new code.");
          } else {
            setError(authService.formatAuthError(err));
          }
        } finally {
          setLoading(false);
        }
      }
    } catch (err) {
      toast.fromError(err, "failedSignUpStep", "Unable to continue. Please try again.");
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setError("");
      setStep(step - 1);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="min-h-screen flex w-full bg-white font-sans overflow-hidden">
      <div className="absolute top-2 end-2 p-2 sm:top-4 sm:end-4 sm:p-4 z-20">
        <UtilityControls />
      </div>
      <div key={recaptchaKey} id="recaptcha-host" />
      <AuthHeroBanner />

      <div className="w-full lg:w-1/2 flex flex-col justify-between gap-6 p-6 sm:p-12 overflow-y-auto max-h-dvh">
        <div>
          <div className="flex flex-col items-start gap-3 mb-6">
            <Link
              href="/auth/doctor/sign-in"
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {t("backToLogin", "Back to Login")}
            </Link>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-semibold border border-blue-100">
              <Stethoscope className="w-3.5 h-3.5" />
              {t("doctorRegistrationBadge", "Doctor Registration")}
            </div>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {t("createDoctorAccount", "Create Doctor Account")}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {step === 1 && t("doctorStep1Subtitle", "Start with your personal information.")}
            {step === 2 && t("doctorStep2Subtitle", "Enter your professional credentials.")}
            {step === 3 && t("doctorStep3Subtitle", "Upload your verification documents.")}
            {step === 4 &&
              `${t("doctorStep4SubtitlePrefix", "Enter the 6-digit OTP sent to")} ${formatE164Phone(formData.phone || "") || formData.email}`}
          </p>

          <AuthStepper currentStep={step} />

          {error && (
            <div className="my-4 p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl font-medium">
              {error}
            </div>
          )}

          <form onSubmit={(event) => void handleContinue(event)} className="space-y-4 max-w-md mt-4">
            <div className={step !== 1 ? "hidden" : "space-y-4"}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="first-name-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t("firstName", "First Name")} *
                  </label>
                  <input id="first-name-input"
                    type="text"
                    name="firstName"
                    placeholder="Sarah"
                    value={formData.firstName}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                  />
                </div>
                <div>
                  <label htmlFor="last-name-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t("lastName", "Last Name")} *
                  </label>
                  <input id="last-name-input"
                    type="text"
                    name="lastName"
                    placeholder="Mitchell"
                    value={formData.lastName}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="email-address-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("emailAddress", "Email Address")} *
                </label>
                <input id="email-address-input"
                  type="email"
                  name="email"
                  placeholder={t("emailPlaceholder", "doctor@hospital.com")}
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                />
              </div>
              <div>
                <label htmlFor="phone-number-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("phoneNumber", "Phone Number")} *
                </label>
                <input id="phone-number-input"
                  type="tel"
                  name="phone"
                  placeholder="+92 300 0000000"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                />
              </div>
              <div>
                <label htmlFor="password-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("passwordLabel", "Password")} *
                </label>
                <div className="relative">
                  <input id="password-input"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder={t("passwordTooShort", "Password must be at least 8 characters")}
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50 pe-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="confirm-password-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("confirmPasswordLabel", "Confirm Password")} *
                </label>
                <div className="relative">
                  <input id="confirm-password-input"
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    placeholder={t("confirmPasswordPlaceholder", "Confirm your password")}
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50 pe-10"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className={step !== 2 ? "hidden" : "space-y-4"}>
              <div>
                <label htmlFor="specialty-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("specialty", "Specialty")} *
                </label>
                <select id="specialty-input"
                  name="specialty"
                  value={formData.specialty}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                >
                  <option value="">{t("selectSpecialtyPlaceholder", "Select your specialty...")}</option>
                  <option value="Pulmonologist">{t("pulmonologist", "Pulmonologist")}</option>
                  <option value="Respiratory Specialist">
                    {t("respiratorySpecialist", "Respiratory Specialist")}
                  </option>
                  <option value="Chest Physician">{t("chestPhysician", "Chest Physician")}</option>
                  <option value="Intensivist / Critical Care">
                    {t("intensivist", "Intensivist / Critical Care")}
                  </option>
                  <option value="General Physician">{t("generalPhysician", "General Physician")}</option>
                  <option value="Internal Medicine">{t("internalMedicine", "Internal Medicine")}</option>
                  <option value="Paediatric Pulmonologist">
                    {t("paediatricPulmonologist", "Paediatric Pulmonologist")}
                  </option>
                  <option value="Thoracic Surgeon">{t("thoracicSurgeon", "Thoracic Surgeon")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="hospital-affiliation-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("hospitalAffiliation", "Hospital Affiliation")} *
                </label>
                <input id="hospital-affiliation-input"
                  type="text"
                  name="hospital"
                  placeholder="e.g. Aga Khan University Hospital"
                  value={formData.hospital}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                />
              </div>
              <div>
                <label htmlFor="pmdc-reg-number-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("pmdcRegNumberLabel", "PMDC Registration Number *")}
                </label>
                <input id="pmdc-reg-number-input"
                  type="text"
                  name="pmdcNumber"
                  placeholder="e.g. PMDC-12345-M"
                  value={formData.pmdcNumber}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  {t("pmdcRegNumberHint", "As shown on your PMDC registration certificate.")}
                </p>
              </div>
              <div>
                <label htmlFor="medical-reg-number-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("medicalRegNumberLabel", "Medical Registration Number")}{" "}
                  <span className="text-slate-400 font-normal">{t("optionalParens", "(optional)")}</span>
                </label>
                <input id="medical-reg-number-input"
                  type="text"
                  name="medicalRegNumber"
                  placeholder="Provincial / National reg. number"
                  value={formData.medicalRegNumber}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                />
              </div>
              <div>
                <label htmlFor="qualifications-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("qualifications", "Qualifications")}
                </label>
                <input id="qualifications-input"
                  type="text"
                  name="qualifications"
                  placeholder="e.g. MBBS, FCPS, MD, MRCP"
                  value={formData.qualifications}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                />
              </div>
              <div>
                <label htmlFor="years-of-experience-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t("yearsOfExperience", "Years of Experience")}
                </label>
                <input id="years-of-experience-input"
                  type="number"
                  name="experience"
                  placeholder="e.g. 8"
                  value={formData.experience}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-slate-800 bg-slate-50/50"
                />
              </div>
            </div>

            <div className={step !== 3 ? "hidden" : "space-y-4"}>
              <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-800 text-xs leading-relaxed">
                <span className="font-semibold">{t("verificationRequiredTitle", "Verification required.")}</span>{" "}
                {t("verificationRequiredBody", "All documents are encrypted and reviewed by our medical compliance team within 24–48 hours. Accepted formats: JPG, PNG, PDF.")}
              </div>
              {(
                [
                  {
                    label: t("cnicFrontLabel", "CNIC — Front Side *"),
                    key: "cnicFront",
                    desc: t("cnicFrontDesc", "Clear photo of your national ID (front)"),
                  },
                  {
                    label: t("cnicBackLabel", "CNIC — Back Side *"),
                    key: "cnicBack",
                    desc: t("cnicBackDesc", "Clear photo of your national ID (back)"),
                  },
                  {
                    label: t("practiceLicenseLabel", "Approved Medical Practice License *"),
                    key: "practiceLicense",
                    desc: t("practiceLicenseDesc", "Current, valid practice license issued by PMDC or provincial authority"),
                  },
                  {
                    label: t("pmdcCertificateLabel", "PMDC Registration Certificate"),
                    key: "pmdcCertificate",
                    desc: t("pmdcCertificateDesc", "Official PMDC certificate (optional but recommended)"),
                  },
                ] as const
              ).map((doc) => {
                const selectedFile = formData[doc.key];
                return (
                  <div key={doc.key}>
                    <p className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {doc.label}
                    </p>

                    {selectedFile ? (
                      <div className="flex items-center justify-between p-3.5 border border-emerald-200 bg-emerald-50/50 rounded-xl">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span className="truncate">
                                {selectedFile.name}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {formatFileSize(selectedFile.size)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleFileChange(doc.key, null)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                          title={t("removeFile", "Remove file")}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label htmlFor={`doctor-document-${doc.key}`} className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-xl cursor-pointer bg-slate-50/50 transition-colors">
                        <span className="sr-only">{doc.label}</span>
                        <div className="flex items-center gap-3 w-full">
                          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                            <Upload className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-800">
                              {t("clickToUpload", "Click to upload")}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {doc.desc}
                            </p>
                          </div>
                        </div>
                        <input id={`doctor-document-${doc.key}`}
                          type="file"
                          className="hidden"
                          accept=".jpg,.jpeg,.png,.pdf"
                          onChange={(e) =>
                            handleFileChange(
                              doc.key,
                              e.target.files?.[0] || null,
                            )
                          }
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>

            <div className={step !== 4 ? "hidden" : "space-y-6"}>
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3 border border-blue-100">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">
                  {t("otpSentViaSms", "OTP sent via SMS to your phone")}
                </h3>
                <p className="text-xs text-blue-600 font-medium mt-0.5">
                  {formatE164Phone(formData.phone || "") || t("noPhoneEntered", "No phone entered")}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {t("accountEmailPrefix", "Account email:")} {formData.email || t("noEmailEntered", "No email entered")}
                </p>
              </div>
              <div className="flex justify-between gap-1.5 sm:gap-2">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={formData.otp[idx]}
                    onChange={(e) => handleOtpChange(e.target.value, idx)}
                    onKeyDown={(e) => handleOtpKeyDown(e, idx)}
                    className="w-10 h-12 sm:w-12 sm:h-14 text-center text-lg font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 bg-slate-50/50"
                  />
                ))}
              </div>
              <div className="text-center text-xs text-slate-500">
                {resendTimer > 0 ? (
                  <>
                    {t("resendOtpIn", "Resend OTP in")}{" "}
                    <span className="text-blue-600 font-semibold">
                      {resendTimer}s
                    </span>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={sendingOtp}
                    onClick={() => void triggerSendOtp()}
                    className="text-blue-600 font-semibold hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {sendingOtp ? t("sendingOTP", "Sending...") : t("resendOTP", "Resend OTP")}
                  </button>
                )}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="w-1/3 py-3 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors"
                >
                  {t("back", "Back")}
                </button>
              )}
              <button
                type="submit"
                disabled={loading || sendingOtp}
                className={`${step > 1 ? "w-2/3" : "w-full"} py-3 px-4 rounded-xl bg-linear-to-r from-blue-600 to-teal-500 text-white font-semibold text-sm hover:opacity-95 transition-opacity flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 disabled:opacity-50`}
              >
                {loading
                  ? t("processing", "Processing...")
                  : sendingOtp
                    ? t("sendingOTP", "Sending...")
                    : step === 4
                      ? t("completeRegistration", "Complete Registration")
                      : t("continueButton", "Continue")}
                {step < 4 && <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          </form>
        </div>

        <div className="mt-8 w-full max-w-md flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <span>{t("alreadyRegistered", "Already registered?")}</span>
          <Link
            href="/auth/doctor/sign-in"
            className="text-blue-600 font-semibold hover:underline"
          >
            {t("signInHere", "Sign in here")}
          </Link>
        </div>
      </div>
    </div>
  );
}