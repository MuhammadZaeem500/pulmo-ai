"use client";

import LegalPageLayout, {
  type LegalSection,
} from "@/components/legal/LegalPageLayout";
import { useLocale } from "@/components/providers/LocaleProvider";

export default function PrivacyPolicyPage() {
  const { t } = useLocale();

  const sections: readonly LegalSection[] = [
    {
      id: "overview",
      title: t("legalPrivacyOverviewTitle"),
      blocks: [
        { type: "paragraph", text: t("legalPrivacyOverviewBody1") },
        { type: "paragraph", text: t("legalPrivacyOverviewBody2") },
      ],
    },
    {
      id: "information-we-collect",
      title: t("legalPrivacyCollectTitle"),
      blocks: [
        { type: "paragraph", text: t("legalPrivacyCollectIntro") },
        {
          type: "list",
          items: [
            t("legalPrivacyCollectItem1"),
            t("legalPrivacyCollectItem2"),
            t("legalPrivacyCollectItem3"),
            t("legalPrivacyCollectItem4"),
          ],
        },
      ],
    },
    {
      id: "how-we-use-information",
      title: t("legalPrivacyUseTitle"),
      blocks: [
        { type: "paragraph", text: t("legalPrivacyUseIntro") },
        {
          type: "list",
          items: [
            t("legalPrivacyUseItem1"),
            t("legalPrivacyUseItem2"),
            t("legalPrivacyUseItem3"),
            t("legalPrivacyUseItem4"),
            t("legalPrivacyUseItem5"),
          ],
        },
      ],
    },
    {
      id: "storage-security-access",
      title: t("legalPrivacyStorageTitle"),
      blocks: [
        { type: "paragraph", text: t("legalPrivacyStorageBody") },
        {
          type: "list",
          items: [
            t("legalPrivacyStorageItem1"),
            t("legalPrivacyStorageItem2"),
            t("legalPrivacyStorageItem3"),
            t("legalPrivacyStorageItem4"),
          ],
        },
      ],
    },
    {
      id: "third-party-services",
      title: t("legalPrivacyThirdPartyTitle"),
      blocks: [
        { type: "paragraph", text: t("legalPrivacyThirdPartyIntro") },
        {
          type: "list",
          items: [
            t("legalPrivacyThirdPartyItem1"),
            t("legalPrivacyThirdPartyItem2"),
            t("legalPrivacyThirdPartyItem3"),
            t("legalPrivacyThirdPartyItem4"),
          ],
        },
      ],
    },
    {
      id: "your-rights",
      title: t("legalPrivacyRightsTitle"),
      blocks: [
        { type: "paragraph", text: t("legalPrivacyRightsIntro") },
        {
          type: "list",
          items: [
            t("legalPrivacyRightsItem1"),
            t("legalPrivacyRightsItem2"),
            t("legalPrivacyRightsItem3"),
            t("legalPrivacyRightsItem4"),
          ],
        },
      ],
    },
    {
      id: "contact",
      title: t("legalPrivacyContactTitle"),
      blocks: [
        {
          type: "contact",
          intro: t("legalPrivacyContactIntro"),
          helpLabel: t("legalContactHelpCta"),
        },
      ],
    },
  ];

  return (
    <LegalPageLayout
      badge={t("legalPrivacyBadge")}
      title={t("legalPrivacyTitle")}
      subtitle={t("legalPrivacySubtitle")}
      sections={sections}
    />
  );
}
