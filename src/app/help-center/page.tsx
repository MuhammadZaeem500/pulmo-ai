"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Bot,
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  Copy,
  FileText,
  LifeBuoy,
  LogIn,
  Mail,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { UtilityControls } from "@/components/ui/UtilityControls";
import Footer from "@/components/landing/Footer";
import type { TranslationKey } from "@/i18n";

const SUPPORT_EMAIL = "zaeemsheikh102@gmail.com";

type CategoryId = "account" | "appointments" | "records" | "ai";
type CategoryFilter = CategoryId | "all";
type Audience = "patients" | "doctors" | "admins";
type CopyState = "idle" | "copied" | "error";

interface CategoryDefinition {
  id: CategoryId;
  icon: LucideIcon;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
}

interface FaqDefinition {
  id: string;
  category: CategoryId;
  audience: Audience;
  questionKey: TranslationKey;
  answerKey: TranslationKey;
}

const CATEGORIES: readonly CategoryDefinition[] = [
  {
    id: "account",
    icon: UserRound,
    titleKey: "helpCategoryAccountTitle",
    descriptionKey: "helpCategoryAccountDesc",
  },
  {
    id: "appointments",
    icon: CalendarClock,
    titleKey: "helpCategoryAppointmentsTitle",
    descriptionKey: "helpCategoryAppointmentsDesc",
  },
  {
    id: "records",
    icon: FileText,
    titleKey: "helpCategoryRecordsTitle",
    descriptionKey: "helpCategoryRecordsDesc",
  },
  {
    id: "ai",
    icon: Bot,
    titleKey: "helpCategoryAiTitle",
    descriptionKey: "helpCategoryAiDesc",
  },
];

const AUDIENCE_LABEL_KEYS: Record<Audience, TranslationKey> = {
  patients: "helpAudiencePatients",
  doctors: "helpAudienceDoctors",
  admins: "helpAudienceAdmins",
};

const FAQS: readonly FaqDefinition[] = [
  {
    id: "account-sign-in",
    category: "account",
    audience: "patients",
    questionKey: "helpFaqAccountSignInQ",
    answerKey: "helpFaqAccountSignInA",
  },
  {
    id: "account-reset",
    category: "account",
    audience: "patients",
    questionKey: "helpFaqAccountResetQ",
    answerKey: "helpFaqAccountResetA",
  },
  {
    id: "account-roles",
    category: "account",
    audience: "admins",
    questionKey: "helpFaqAccountRolesQ",
    answerKey: "helpFaqAccountRolesA",
  },
  {
    id: "appointments-book",
    category: "appointments",
    audience: "patients",
    questionKey: "helpFaqAppointmentsBookQ",
    answerKey: "helpFaqAppointmentsBookA",
  },
  {
    id: "appointments-change",
    category: "appointments",
    audience: "patients",
    questionKey: "helpFaqAppointmentsChangeQ",
    answerKey: "helpFaqAppointmentsChangeA",
  },
  {
    id: "appointments-availability",
    category: "appointments",
    audience: "doctors",
    questionKey: "helpFaqAppointmentsAvailabilityQ",
    answerKey: "helpFaqAppointmentsAvailabilityA",
  },
  {
    id: "records-view",
    category: "records",
    audience: "patients",
    questionKey: "helpFaqRecordsViewQ",
    answerKey: "helpFaqRecordsViewA",
  },
  {
    id: "records-add",
    category: "records",
    audience: "doctors",
    questionKey: "helpFaqRecordsAddQ",
    answerKey: "helpFaqRecordsAddA",
  },
  {
    id: "records-access",
    category: "records",
    audience: "patients",
    questionKey: "helpFaqRecordsAccessQ",
    answerKey: "helpFaqRecordsAccessA",
  },
  {
    id: "ai-assistant",
    category: "ai",
    audience: "patients",
    questionKey: "helpFaqAiAssistantQ",
    answerKey: "helpFaqAiAssistantA",
  },
  {
    id: "ai-disclaimer",
    category: "ai",
    audience: "patients",
    questionKey: "helpFaqAiDisclaimerQ",
    answerKey: "helpFaqAiDisclaimerA",
  },
  {
    id: "ai-tracker",
    category: "ai",
    audience: "patients",
    questionKey: "helpFaqAiTrackerQ",
    answerKey: "helpFaqAiTrackerA",
  },
];

export default function HelpCenterPage() {
  const { t } = useLocale();
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const copyResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimer.current) clearTimeout(copyResetTimer.current);
    };
  }, []);

  const filteredFaqs =
    activeCategory === "all"
      ? FAQS
      : FAQS.filter((faq) => faq.category === activeCategory);

  const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t("helpEmailSubject"))}`;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
    if (copyResetTimer.current) {
      clearTimeout(copyResetTimer.current);
    }
    copyResetTimer.current = setTimeout(() => setCopyState("idle"), 2400);
  };

  const handleCategorySelect = (category: CategoryFilter) => {
    setActiveCategory(category);
    document.getElementById("faq")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const copyButtonLabel =
    copyState === "copied"
      ? t("helpCopied")
      : copyState === "error"
        ? t("helpCopyFailed")
        : t("helpCopyEmail");
  const CopyIcon = copyState === "copied" ? Check : Copy;

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-50 overflow-x-clip border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
          <Link href="/" className="group flex shrink-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-teal-400 text-white shadow-md shadow-blue-500/20">
              <Activity className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Pulmo<span className="text-teal-500">AI</span>
            </span>
          </Link>

          <div className="flex min-w-0 items-center gap-2 sm:gap-5">
            <Link
              href="/"
              className="hidden items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-teal-300 sm:flex"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("helpBackHome")}
            </Link>
            <Link
              href="/auth/patient/sign-in"
              className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 transition hover:text-blue-600 dark:text-slate-200 dark:hover:text-teal-300 whitespace-nowrap"
            >
              <LogIn className="h-4 w-4" />
              {t("helpSignIn")}
            </Link>
            <UtilityControls />
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-teal-500 text-white">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-white/10 via-transparent to-transparent" />
          <div className="relative mx-auto max-w-4xl px-6 pt-16 pb-12 text-center lg:pt-20 lg:pb-16">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-medium text-white shadow-inner backdrop-blur-md">
              <LifeBuoy className="h-3.5 w-3.5 text-teal-200" />
              <span>{t("helpBadge")}</span>
            </div>

            <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
              {t("helpTitle")}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-blue-100/90 sm:text-lg">
              {t("helpSubtitle")}
            </p>
          </div>
        </section>

        {/* Topic categories */}
        <section className="border-b border-slate-100 bg-slate-50/50 py-16 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {t("helpBrowseTopics")}
            </h2>

            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {CATEGORIES.map((category) => {
                const Icon = category.icon;
                const isActive = activeCategory === category.id;

                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => handleCategorySelect(category.id)}
                    aria-pressed={isActive}
                    className={`group flex w-full flex-col rounded-3xl bg-white p-6 text-start shadow-sm ring-1 transition-all hover:-translate-y-1 hover:shadow-md dark:bg-slate-900 ${
                      isActive
                        ? "ring-2 ring-blue-500"
                        : "ring-slate-200/80 dark:ring-slate-800"
                    }`}
                  >
                    <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-teal-400 text-white shadow-md shadow-blue-500/20">
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {t(category.titleKey)}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {t(category.descriptionKey)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ accordion */}
        <section id="faq" className="scroll-mt-24 py-16 lg:py-20">
          <div className="mx-auto max-w-4xl px-6 lg:px-8">
            <div className="text-center">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {t("helpFaqTitle")}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
                {t("helpFaqSubtitle")}
              </p>
            </div>

            <div
              className="mt-8 flex flex-wrap justify-center gap-2"
              role="group"
              aria-label={t("helpBrowseTopics")}
            >
              <button
                type="button"
                onClick={() => setActiveCategory("all")}
                aria-pressed={activeCategory === "all"}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  activeCategory === "all"
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                {t("helpAllTopics")}
              </button>
              {CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setActiveCategory(category.id)}
                  aria-pressed={activeCategory === category.id}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    activeCategory === category.id
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  {t(category.titleKey)}
                </button>
              ))}
            </div>

            <div className="mt-8 space-y-3">
              {filteredFaqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;

                  return (
                    <div
                      key={faq.id}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      <h3>
                        <button
                          id={`faq-trigger-${faq.id}`}
                          type="button"
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          aria-expanded={isOpen}
                          aria-controls={`faq-panel-${faq.id}`}
                          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start"
                        >
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                              {t(faq.questionKey)}
                            </span>
                            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:bg-blue-950 dark:text-blue-300">
                              {t(AUDIENCE_LABEL_KEYS[faq.audience])}
                            </span>
                          </span>
                          <ChevronDown
                            className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      </h3>
                      <div
                        id={`faq-panel-${faq.id}`}
                        role="region"
                        aria-labelledby={`faq-trigger-${faq.id}`}
                        hidden={!isOpen}
                        className="px-5 pb-5"
                      >
                        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                          {t(faq.answerKey)}
                        </p>
                      </div>
                    </div>
                  );
              })}
            </div>
          </div>
        </section>

        {/* Direct support contact */}
        <section className="pb-20">
          <div className="mx-auto max-w-4xl px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-teal-500 p-8 text-white shadow-2xl shadow-blue-500/20 sm:p-10">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-white/15 via-transparent to-transparent" />
              <div className="relative">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md">
                    <LifeBuoy className="h-6 w-6 text-teal-200" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {t("helpContactTitle")}
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm text-blue-100/90 sm:text-base">
                      {t("helpContactSubtitle")}
                    </p>
                  </div>
                </div>

                <div className="mt-6 rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-md">
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
                    {t("helpEmailLabel")}
                  </p>
                  <p className="mt-1 break-all text-lg font-bold text-white sm:text-xl">
                    {SUPPORT_EMAIL}
                  </p>

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <a
                      href={mailtoHref}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50 dark:text-white"
                    >
                      <Mail className="h-4 w-4" />
                      {t("helpEmailLabel")}
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyEmail()}
                      aria-live="polite"
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/40 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
                    >
                      <CopyIcon className="h-4 w-4" />
                      {copyButtonLabel}
                    </button>
                  </div>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/5 p-4">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-teal-200" />
                    <p className="text-sm text-blue-50">{t("helpResponseTime")}</p>
                  </div>
                  <div className="rounded-2xl border border-white/15 bg-white/5 p-4">
                    <p className="text-sm font-semibold text-white">
                      {t("helpIncludeTitle")}
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm text-blue-50">
                      <li className="flex gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-200" />
                        {t("helpIncludeRole")}
                      </li>
                      <li className="flex gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-200" />
                        {t("helpIncludeSummary")}
                      </li>
                      <li className="flex gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-200" />
                        {t("helpIncludeScreenshots")}
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    {t("helpBackHome")}
                  </Link>
                  <Link
                    href="/auth/patient/sign-in"
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50 dark:text-white"
                  >
                    <LogIn className="h-4 w-4" />
                    {t("helpSignIn")}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
