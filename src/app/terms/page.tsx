"use client";

import LegalPageLayout, {
  type LegalSection,
} from "@/components/legal/LegalPageLayout";
import { useLocale } from "@/components/providers/LocaleProvider";

export default function TermsOfServicePage() {
  const { t } = useLocale();

  const sections: readonly LegalSection[] = [
    {
      id: "acceptance-and-scope",
      title: t("legalTermsAcceptanceTitle"),
      blocks: [
        { type: "paragraph", text: t("legalTermsAcceptanceBody1") },
        { type: "paragraph", text: t("legalTermsAcceptanceBody2") },
      ],
    },
    {
      id: "medical-disclaimer",
      title: t("legalTermsMedicalTitle"),
      blocks: [
        { type: "paragraph", text: t("legalTermsMedicalBody1") },
        { type: "paragraph", text: t("legalTermsMedicalBody2") },
      ],
    },
    {
      id: "accounts-and-roles",
      title: t("legalTermsAccountsTitle"),
      blocks: [
        { type: "paragraph", text: t("legalTermsAccountsIntro") },
        {
          type: "list",
          items: [
            t("legalTermsAccountsItem1"),
            t("legalTermsAccountsItem2"),
            t("legalTermsAccountsItem3"),
          ],
        },
      ],
    },
    {
      id: "acceptable-use",
      title: t("legalTermsUseTitle"),
      blocks: [
        { type: "paragraph", text: t("legalTermsUseIntro") },
        {
          type: "list",
          items: [
            t("legalTermsUseItem1"),
            t("legalTermsUseItem2"),
            t("legalTermsUseItem3"),
            t("legalTermsUseItem4"),
          ],
        },
      ],
    },
    {
      id: "clinical-content",
      title: t("legalTermsClinicalTitle"),
      blocks: [
        { type: "paragraph", text: t("legalTermsClinicalBody1") },
        { type: "paragraph", text: t("legalTermsClinicalBody2") },
      ],
    },
    {
      id: "intellectual-property",
      title: t("legalTermsIpTitle"),
      blocks: [
        {
          type: "list",
          items: [
            t("legalTermsIpItem1"),
            t("legalTermsIpItem2"),
            t("legalTermsIpItem3"),
          ],
        },
      ],
    },
    {
      id: "contact",
      title: t("legalTermsContactTitle"),
      blocks: [
        {
          type: "contact",
          intro: t("legalTermsContactIntro"),
          helpLabel: t("legalContactHelpCta"),
        },
      ],
    },
  ];

  return (
    <LegalPageLayout
      badge={t("legalTermsBadge")}
      title={t("legalTermsTitle")}
      subtitle={t("legalTermsSubtitle")}
      sections={sections}
    />
  );
}
