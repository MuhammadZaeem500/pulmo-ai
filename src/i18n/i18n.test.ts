import { describe, expect, it } from "vitest";
import { de } from "./de";
import { en } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { ur } from "./ur";

const dictionaries: Record<string, Record<string, string>> = {
  en,
  es,
  fr,
  de,
  ur,
};

describe("locale dictionaries", () => {
  const baseKeys = Object.keys(en).sort();
  const cxrKeys = baseKeys.filter((key) => key.startsWith("cxr"));

  it.each(["es", "fr", "de", "ur"])(
    "%s has the same keys as en",
    (locale) => {
      expect(Object.keys(dictionaries[locale]).sort()).toEqual(baseKeys);
    },
  );

  it("includes all CXR analysis keys in every locale", () => {
    expect(cxrKeys.length).toBeGreaterThan(0);
    for (const key of cxrKeys) {
      for (const [locale, dictionary] of Object.entries(dictionaries)) {
        expect(dictionary[key], `${locale}.${key}`).toBeTruthy();
      }
    }
  });

  it("keeps the English CXR disclaimer advisory and pending physician review", () => {
    expect(en.cxrDisclaimer.toLowerCase()).toContain("not a clinical diagnosis");
    expect(en.cxrDisclaimer.toLowerCase()).toContain("pending review");
    expect(en.cxrResultDisclaimer.toLowerCase()).toContain("advisory");
    expect(en.cxrResultDisclaimer.toLowerCase()).toContain("physician");
  });
});
