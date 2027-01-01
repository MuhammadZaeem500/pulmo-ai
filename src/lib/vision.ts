import type { CxrCategory } from "@/types/vision.types";

export const CXR_CATEGORY_LABELS: Record<CxrCategory, { key: string; fallback: string }> = {
  infectious: { key: "cxrCategoryInfectious", fallback: "Infectious" },
  obstructive: { key: "cxrCategoryObstructive", fallback: "Obstructive" },
  restrictive: { key: "cxrCategoryRestrictive", fallback: "Restrictive" },
  vascular: { key: "cxrCategoryVascular", fallback: "Vascular" },
};

export interface ProbabilityEntry {
  label: string;
  value: number;
  percent: number;
}

/** Turns the backend probability map into display rows sorted high-to-low. */
export function formatProbabilityRows(
  probabilities: Record<string, number>,
): ProbabilityEntry[] {
  return Object.entries(probabilities)
    .map(([label, raw]) => {
      const value = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 1) : 0;
      return { label, value, percent: Math.round(value * 100) };
    })
    .sort((a, b) => b.value - a.value);
}

export function formatConfidencePercent(confidence: number): string {
  if (!Number.isFinite(confidence)) return "0%";
  const clamped = Math.min(Math.max(confidence, 0), 1);
  return `${Math.round(clamped * 100)}%`;
}

export function gradcamDataUrl(base64: string | null | undefined): string | null {
  if (!base64) return null;
  return `data:image/png;base64,${base64}`;
}

export function isLowConfidence(
  confidence: number,
  threshold: number,
  flag?: boolean,
): boolean {
  if (typeof flag === "boolean") return flag;
  if (!Number.isFinite(confidence)) return true;
  const effectiveThreshold = Number.isFinite(threshold) ? threshold : 0.6;
  return confidence < effectiveThreshold;
}
