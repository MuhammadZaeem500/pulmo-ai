"use client";

import LegalPageLayout, {
  type LegalSection,
} from "@/components/legal/LegalPageLayout";
import { useLocale } from "@/components/providers/LocaleProvider";

export default function CookiePolicyPage() {
  const { t } = useLocale();

  const sections: readonly LegalSection[] = [
    {
      id: "what-cookies-are",
      title: t("legalCookiesWhatTitle"),
      blocks: [
        { type: "paragraph", text: t("legalCookiesWhatBody1") },
        { type: "paragraph", text: t("legalCookiesWhatBody2") },
      ],
    },
    {
      id: "types-of-storage",
      title: t("legalCookiesTypesTitle"),
      blocks: [
        { type: "paragraph", text: t("legalCookiesTypesIntro") },
        {
          type: "table",
          headers: [
            t("legalCookiesTableHeaderCategory"),
            t("legalCookiesTableHeaderPurpose"),
            t("legalCookiesTableHeaderExamples"),
          ],
          rows: [
            [
              t("legalCookiesRowEssentialCategory"),
              t("legalCookiesRowEssentialPurpose"),
              t("legalCookiesRowEssentialExamples"),
            ],
            [
              t("legalCookiesRowPreferencesCategory"),
              t("legalCookiesRowPreferencesPurpose"),
              t("legalCookiesRowPreferencesExamples"),
            ],
            [
              t("legalCookiesRowSecurityCategory"),
              t("legalCookiesRowSecurityPurpose"),
              t("legalCookiesRowSecurityExamples"),
            ],
          ],
        },
      ],
    },
    {
      id: "managing-storage",
      title: t("legalCookiesManageTitle"),
      blocks: [
        { type: "paragraph", text: t("legalCookiesManageIntro") },
        {
          type: "list",
          items: [
            t("legalCookiesManageItem1"),
            t("legalCookiesManageItem2"),
            t("legalCookiesManageItem3"),
            t("legalCookiesManageItem4"),
          ],
        },
      ],
    },
    {
      id: "updates",
      title: t("legalCookiesUpdatesTitle"),
      blocks: [{ type: "paragraph", text: t("legalCookiesUpdatesBody") }],
    },
    {
      id: "contact",
      title: t("legalCookiesContactTitle"),
      blocks: [
        {
          type: "contact",
          intro: t("legalCookiesContactIntro"),
          helpLabel: t("legalContactHelpCta"),
        },
      ],
    },
  ];

  return (
    <LegalPageLayout
      badge={t("legalCookiesBadge")}
      title={t("legalCookiesTitle")}
      subtitle={t("legalCookiesSubtitle")}
      sections={sections}
    />
  );
}
