"use client";

import { useId, useState } from "react";
import { AlertTriangle, Eye, EyeOff, Loader2, ScanLine, ShieldAlert } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useToast } from "@/hooks/useToast";
import visionService from "@/services/vision.service";
import {
  CXR_CATEGORY_LABELS,
  formatConfidencePercent,
  formatProbabilityRows,
  gradcamDataUrl,
  isLowConfidence,
} from "@/lib/vision";
import { CXR_CATEGORIES, type CxrCategory, type VisionPrediction } from "@/types/vision.types";

const ACCEPTED_IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/bmp";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const candidate = error as {
    status?: unknown;
    response?: { status?: unknown };
  };
  if (typeof candidate.response?.status === "number") {
    return candidate.response.status;
  }
  if (typeof candidate.status === "number") {
    return candidate.status;
  }
  return undefined;
}

interface CxrAnalysisPanelProps {
  /** Required for doctor accounts; ignored for patients. */
  patientId?: string;
}

export default function CxrAnalysisPanel({ patientId }: CxrAnalysisPanelProps) {
  const { t } = useLocale();
  const toast = useToast();
  const idPrefix = useId();
  const [category, setCategory] = useState<CxrCategory>("infectious");
  const [file, setFile] = useState<File | null>(null);
  const [includeGradcam, setIncludeGradcam] = useState(true);
  const [showGradcam, setShowGradcam] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [serviceUnavailable, setServiceUnavailable] = useState(false);
  const [result, setResult] = useState<VisionPrediction | null>(null);

  const categoryId = `${idPrefix}-cxr-category`;
  const fileId = `${idPrefix}-cxr-file`;
  const gradcamId = `${idPrefix}-cxr-gradcam`;

  const handleFileChange = (selected: File | null) => {
    if (!selected) {
      setFile(null);
      return;
    }
    if (!selected.type.startsWith("image/")) {
      toast.error(t("cxrUnsupportedFile", "Please choose a PNG, JPEG, WEBP or BMP image."));
      setFile(null);
      return;
    }
    if (selected.size > MAX_IMAGE_BYTES) {
      toast.error(t("cxrFileTooLarge", "The image must be 10 MB or less."));
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const handleAnalyze = async () => {
    if (!file || analyzing) return;
    try {
      setAnalyzing(true);
      setServiceUnavailable(false);
      const prediction = await visionService.predictCxr(category, file, {
        includeGradcam,
        patientId,
      });
      setResult(prediction);
      setShowGradcam(Boolean(prediction.gradcamPngBase64));
      toast.success(t("cxrAnalysisSuccess", "Chest X-ray analysis complete"));
    } catch (error: unknown) {
      if (getHttpStatus(error) === 503) {
        setServiceUnavailable(true);
      }
      toast.fromError(
        error,
        "cxrAnalysisFailed",
        "The chest X-ray analysis failed. Please try again.",
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const probabilityRows = result ? formatProbabilityRows(result.probabilities) : [];
  const gradcamSrc = gradcamDataUrl(result?.gradcamPngBase64);
  const lowConfidence =
    result !== null &&
    isLowConfidence(
      result.confidence,
      result.lowConfidenceThreshold,
      result.lowConfidence,
    );

  return (
    <section
      aria-labelledby={`${idPrefix}-cxr-title`}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-xl bg-blue-50 p-2 text-[#2F80ED]">
          <ScanLine className="h-5 w-5" />
        </div>
        <div>
          <h2 id={`${idPrefix}-cxr-title`} className="text-base font-bold text-slate-900">
            {t("cxrAnalysisTitle", "Chest X-ray AI Analysis")}
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            {t(
              "cxrAnalysisSubtitle",
              "Research and decision-support only. Results are advisory and require physician review.",
            )}
          </p>
        </div>
      </div>

      <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {t(
            "cxrDisclaimer",
            "This AI output is not a clinical diagnosis. Every finding is advisory and pending review by a qualified physician.",
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={categoryId}
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            {t("cxrCategoryLabel", "Pulmonary category")}
          </label>
          <select
            id={categoryId}
            value={category}
            onChange={(event) => setCategory(event.target.value as CxrCategory)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#2F80ED] focus:outline-none focus:ring-2 focus:ring-[#2F80ED]/20"
          >
            {CXR_CATEGORIES.map((value) => {
              const label = CXR_CATEGORY_LABELS[value];
              return (
                <option key={value} value={value}>
                  {t(label.key, label.fallback)}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label
            htmlFor={fileId}
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-600"
          >
            {t("cxrImageLabel", "Chest X-ray image")}
          </label>
          <input
            id={fileId}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES}
            onChange={(event) => handleFileChange(event.target.files?.[0] ?? null)}
            className="block w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 file:me-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700"
          />
          {file && (
            <p className="mt-1 truncate text-[11px] text-slate-500">{file.name}</p>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <label
          htmlFor={gradcamId}
          className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700"
        >
          <input
            id={gradcamId}
            type="checkbox"
            checked={includeGradcam}
            onChange={(event) => setIncludeGradcam(event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[#2F80ED]"
          />
          {t("cxrIncludeGradcam", "Include Grad-CAM heatmap")}
        </label>

        <button
          type="button"
          onClick={() => void handleAnalyze()}
          disabled={!file || analyzing}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2F80ED] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2668c7] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {analyzing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ScanLine className="h-3.5 w-3.5" />
          )}
          {analyzing
            ? t("cxrAnalyzing", "Analyzing...")
            : t("cxrAnalyzeButton", "Analyze X-ray")}
        </button>
      </div>

      {serviceUnavailable && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">
              {t(
                "cxrDegradedTitle",
                "Chest X-ray analysis is temporarily unavailable",
              )}
            </p>
            <p className="mt-0.5 leading-relaxed">
              {t(
                "cxrDegradedMessage",
                "The AI inference service is running in degraded mode or is unreachable, so no prediction was generated. This can happen while model weights are not yet available. Please try again later.",
              )}
            </p>
          </div>
        </div>
      )}

      {result && (
        <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
          {lowConfidence && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {t(
                  "cxrLowConfidenceWarning",
                  "Low confidence — this result must be reviewed by a doctor.",
                )}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {t("cxrPredictedClassLabel", "Predicted class")}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {result.predictedClass}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {t("cxrConfidenceLabel", "Confidence")}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatConfidencePercent(result.confidence)}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold text-slate-800">
              {t("cxrProbabilitiesTitle", "Class probabilities")}
            </h3>
            <ul className="space-y-2">
              {probabilityRows.map((row) => (
                <li key={row.label} className="text-xs">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-700">{row.label}</span>
                    <span className="font-semibold text-slate-900">{row.percent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#2F80ED]"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {result.positiveFindings.length > 0 && (
            <div>
              <h3 className="mb-1.5 text-xs font-bold text-slate-800">
                {t("cxrPositiveFindingsLabel", "Findings above threshold")}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {result.positiveFindings.map((finding) => (
                  <span
                    key={finding}
                    className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#2F80ED]"
                  >
                    {finding}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-100 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-800">
                {t("cxrGradcamTitle", "Grad-CAM heatmap")}
              </h3>
              {gradcamSrc && (
                <button
                  type="button"
                  onClick={() => setShowGradcam((visible) => !visible)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {showGradcam ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  {showGradcam
                    ? t("cxrHideGradcam", "Hide Grad-CAM")
                    : t("cxrShowGradcam", "Show Grad-CAM")}
                </button>
              )}
            </div>
            {gradcamSrc ? (
              showGradcam ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={gradcamSrc}
                  alt={t(
                    "cxrGradcamAlt",
                    "Grad-CAM heatmap overlaid on the chest X-ray",
                  )}
                  className="mt-3 aspect-square w-full max-w-xs rounded-xl border border-slate-100 object-contain"
                />
              ) : null
            ) : (
              <p className="mt-2 text-[11px] text-slate-500">
                {t("cxrGradcamUnavailable", "No Grad-CAM heatmap was generated for this analysis.")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
            <span>
              {t("cxrModelLabel", "Model")}: {result.modelName}
            </span>
            <span>
              {t("cxrCheckpointLabel", "Checkpoint")}: {result.checkpointVersion}
            </span>
            <span>
              {t("cxrGradcamLayerLabel", "Grad-CAM layer")}: {result.gradcamTargetLayer}
            </span>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500">
            {t(
              "cxrResultDisclaimer",
              "AI output is advisory, not a diagnosis, and must be reviewed by a qualified physician.",
            )}
          </p>
        </div>
      )}
    </section>
  );
}
