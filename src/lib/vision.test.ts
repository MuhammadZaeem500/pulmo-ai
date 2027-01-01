import { describe, expect, it } from "vitest";
import {
  formatConfidencePercent,
  formatProbabilityRows,
  gradcamDataUrl,
  isLowConfidence,
} from "@/lib/vision";

describe("vision display helpers", () => {
  it("sorts probabilities descending and clamps invalid values", () => {
    const rows = formatProbabilityRows({
      COVID: 0.1,
      Normal: 0.8,
      Other: Number.NaN,
    });
    expect(rows.map((row) => row.label)).toEqual(["Normal", "COVID", "Other"]);
    expect(rows[0]).toEqual({ label: "Normal", value: 0.8, percent: 80 });
    expect(rows[2]).toEqual({ label: "Other", value: 0, percent: 0 });
  });

  it("formats confidence percentages", () => {
    expect(formatConfidencePercent(0.826)).toBe("83%");
    expect(formatConfidencePercent(Number.NaN)).toBe("0%");
    expect(formatConfidencePercent(1.4)).toBe("100%");
  });

  it("flags low-confidence predictions", () => {
    expect(isLowConfidence(0.59, 0.6)).toBe(true);
    expect(isLowConfidence(0.6, 0.6)).toBe(false);
    expect(isLowConfidence(0.9, 0.6, true)).toBe(true);
    expect(isLowConfidence(0.1, 0.6, false)).toBe(false);
  });

  it("builds Grad-CAM data URLs only when base64 is present", () => {
    expect(gradcamDataUrl("abc")).toBe("data:image/png;base64,abc");
    expect(gradcamDataUrl(null)).toBeNull();
    expect(gradcamDataUrl("")).toBeNull();
  });
});
