"use client";

import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  LifeBuoy,
  Mail,
} from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { UtilityControls } from "@/components/ui/UtilityControls";
import Footer from "@/components/landing/Footer";

export const SUPPORT_EMAIL = "zaeemsheikh102@gmail.com";

export type LegalBlock =
  | { type: "paragraph"; text: string }
  | { type: "list"; items: readonly string[] }
  | {
      type: "table";
      headers: readonly string[];
      rows: ReadonlyArray<readonly string[]>;
    }
  | { type: "contact"; intro: string; helpLabel: string };

export interface LegalSection {
  id: string;
  title: string;
  blocks: readonly LegalBlock[];
}

interface LegalPageLayoutProps {
  badge: string;
  title: string;
  subtitle: string;
  sections: readonly LegalSection[];
}

function LegalBlockContent({ block }: { block: LegalBlock }) {
  switch (block.type) {
    case "paragraph":
      return (
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {block.text}
        </p>
      );

    case "list":
      return (
        <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );

    case "table":
      return (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[560px] border-collapse text-start text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                {block.headers.map((header) => (
                  <th
                    key={header}
                    scope="col"
                    className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr
                  key={`row-${rowIndex}`}
                  className="border-t border-slate-200 dark:border-slate-800"
                >
                  {row.map((cell, cellIndex) => (
                    <td
                      key={`cell-${rowIndex}-${cellIndex}`}
                      className="px-4 py-3 align-top text-slate-600 dark:text-slate-300"
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "contact":
      return (
        <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-5 dark:border-blue-900 dark:bg-blue-950/40">
          <p className="text-sm leading-relaxed text-slate-700 dark:text-blue-100">
            {block.intro}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700"
            >
              <Mail className="h-4 w-4" />
              {SUPPORT_EMAIL}
            </a>
            <Link
              href="/help-center"
              className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-300 dark:hover:bg-slate-800"
            >
              <LifeBuoy className="h-4 w-4" />
              {block.helpLabel}
            </Link>
          </div>
        </div>
      );
  }
}

export default function LegalPageLayout({
  badge,
  title,
  subtitle,
  sections,
}: LegalPageLayoutProps) {
  const { t } = useLocale();

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-50 overflow-x-clip border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
          <Link href="/" className="group flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-teal-400 text-white shadow-md shadow-blue-500/20">
              <Activity className="h-6 w-6" />
            </div>
            <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Pulmo<span className="text-teal-500">AI</span>
            </span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-teal-300"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{t("helpBackHome")}</span>
            </Link>
            <Link
              href="/help-center"
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 transition hover:text-blue-600 dark:text-slate-200 dark:hover:text-teal-300"
            >
              <LifeBuoy className="h-4 w-4" />
              <span className="hidden sm:inline">{t("helpCenter")}</span>
            </Link>
            <UtilityControls />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-teal-500 text-white">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-white/10 via-transparent to-transparent" />
          <div className="relative mx-auto max-w-4xl px-6 py-16 text-center lg:py-20">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-medium text-white shadow-inner backdrop-blur-md">
              <LifeBuoy className="h-3.5 w-3.5 text-teal-200" />
              <span>{badge}</span>
            </div>

            <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
              {title}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-blue-100/90 sm:text-lg">
              {subtitle}
            </p>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-md">
              <CalendarDays className="h-3.5 w-3.5 text-teal-200" />
              <span>
                {t("legalLastUpdated")}: {t("legalLastUpdatedValue")}
              </span>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-6 py-12 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <nav
                aria-label={t("legalTocTitle")}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t("legalTocTitle")}
                </p>
                <ul className="mt-3 space-y-2">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="block text-sm font-medium text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-teal-300"
                      >
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </aside>

            <div className="min-w-0 space-y-10">
              {sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-28"
                >
                  <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                    {section.title}
                  </h2>
                  <div className="mt-4 space-y-4">
                    {section.blocks.map((block, blockIndex) => (
                      <LegalBlockContent
                        key={`${section.id}-${blockIndex}`}
                        block={block}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
