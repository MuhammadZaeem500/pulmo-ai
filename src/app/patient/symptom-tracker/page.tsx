"use client";

import { useState, useEffect } from "react";
import { Plus, TrendingUp, Loader2, Trash2, AlertCircle } from "lucide-react";
import SymptomCard from "@/components/common/SymptomCard";
import Modal from "@/components/common/Modal";
import { symptomService } from "@/services/symptom.service";
import { useLocale } from "@/components/providers/LocaleProvider";
import { getLocalizedErrorMessage } from "@/lib/error";
import { useToast } from "@/hooks/useToast";

export default function SymptomTrackerPage() {
  const { t, localeTag } = useLocale();
  const toast = useToast();
  const [symptoms, setSymptoms] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  // Create Modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    symptomText: "",
    urgency: "MEDIUM" as "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY",
    recommendedSpecialist: "Pulmonologist",
  });

  // View History Modal state
  const [selectedAssessment, setSelectedAssessment] = useState<Record<string, unknown> | null>(null);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function fetchSymptoms() {
      try {
        setLoading(true);
        const data = await symptomService.getAssessments();
        setSymptoms(Array.isArray(data) ? data : (data as { data?: unknown[] })?.data || []);
      } catch (err: unknown) {
        console.error("Failed to load symptom history:", err);
        setError(getLocalizedErrorMessage(err, t, "failedLoadSymptoms", "Failed to load your symptom history."));
        setSymptoms([]);
      } finally {
        setLoading(false);
      }
    }
    void fetchSymptoms();
    // `t` is intentionally excluded: switching language must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogSymptomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!formData.symptomText.trim()) return;

    try {
      setSubmitting(true);
      const newAssessment = await symptomService.createAssessment({
        symptomText: formData.symptomText,
        urgency: formData.urgency,
        recommendedSpecialist: formData.recommendedSpecialist,
        modelName: "PulmoAI-Diagnostic",
        modelVersion: "v1.0",
        predictions: [
          { condition: "Primary Assessment Match", confidence: 0.88, rank: 1 },
          { condition: "Secondary Observation", confidence: 0.65, rank: 2 },
        ],
      });

      setSymptoms((prev) => [newAssessment, ...(prev || [])]);
      setIsCreateModalOpen(false);
      toast.success(
        t("toastSymptomLogged", "Symptom logged"),
        t("toastSymptomLoggedDesc", "It has been added to your symptom timeline."),
      );
      setFormData({ 
        symptomText: "", 
        urgency: "MEDIUM", 
        recommendedSpecialist: "Pulmonologist" 
      });
    } catch (err: unknown) {
      toast.fromError(err, "failedLogSymptom", "Failed to log the symptom.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAssessment = async (id: string) => {
    if (!confirm(t("confirmDeleteSymptom", "Are you sure you want to delete this symptom record?"))) return;

    try {
      setDeleting(true);
      await symptomService.deleteAssessment(id);
      setSymptoms((prev) => (prev || []).filter((s) => s?.id !== id));
      setIsHistoryModalOpen(false);
      setSelectedAssessment(null);
      toast.success(t("toastSymptomDeleted", "Symptom record deleted"));
    } catch (err: unknown) {
      toast.fromError(err, "failedDeleteSymptom", "Failed to delete the symptom record.");
    } finally {
      setDeleting(false);
    }
  };

  const openHistoryModal = (assessment: Record<string, unknown>) => {
    setSelectedAssessment(assessment);
    setIsHistoryModalOpen(true);
  };

  const formatSeverityLabel = (urgency: string) => {
    switch (urgency) {
      case "LOW": return "Mild";
      case "MEDIUM": return "Moderate";
      case "HIGH":
      case "EMERGENCY": return "Severe";
      default: return "Moderate";
    }
  };

  const getTrendIconType = (urgency: string): 'right' | 'down' | 'up' => {
    switch (urgency) {
      case "LOW": return "down";
      case "MEDIUM": return "right";
      case "HIGH":
      case "EMERGENCY": return "up";
      default: return "right";
    }
  };

  const urgencyLabel = (urgency: string) => {
    switch (urgency) {
      case "LOW": return t("low", "Low");
      case "MEDIUM": return t("medium", "Medium");
      case "HIGH": return t("high", "High");
      case "EMERGENCY": return t("emergency", "Emergency");
      default: return urgency;
    }
  };

  const formatShortDate = (value: unknown) => {
    if (!value) return "";
    const date = new Date(String(value));
    return Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleDateString(localeTag, { month: "short", day: "numeric", year: "numeric" });
  };

  const safeSymptoms = Array.isArray(symptoms) ? symptoms.filter(Boolean) : [];
  const totalCount = safeSymptoms.length;
  const improvingCount = safeSymptoms.filter((s) => s?.urgency === "LOW" || s?.urgency === "MEDIUM").length;
  const attentionCount = safeSymptoms.filter((s) => s?.urgency === "HIGH" || s?.urgency === "EMERGENCY").length;

  return (
    <div className="p-2 sm:p-4 lg:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8 relative w-full font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight mb-1">
            {t("symptomTrackerTitle", "Symptom Tracker")}
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm font-medium">
            {t("symptomTrackerSubtitle", "Monitor and track your symptoms over time")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 sm:px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer text-xs sm:text-sm w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          {t("logSymptom", "Log Symptom")}
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6">
        <div className="bg-white p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-gray-100 shadow-xs">
          <p className="text-xs sm:text-sm font-medium text-gray-500">{t("totalSymptomsLogged", "Total Symptoms Logged")}</p>
          <p className="text-2xl sm:text-3xl font-bold text-blue-600 mt-1 sm:mt-2">{totalCount}</p>
        </div>
        <div className="bg-white p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-gray-100 shadow-xs">
          <p className="text-xs sm:text-sm font-medium text-gray-500">{t("improvingStable", "Improving / Stable")}</p>
          <p className="text-2xl sm:text-3xl font-bold text-[#14B8A6] mt-1 sm:mt-2">{improvingCount}</p>
        </div>
        <div className="bg-white p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-gray-100 shadow-xs">
          <p className="text-xs sm:text-sm font-medium text-gray-500">{t("needAttention", "Need Attention")}</p>
          <p className="text-2xl sm:text-3xl font-bold text-rose-600 mt-1 sm:mt-2">{attentionCount}</p>
        </div>
      </div>

      {/* Timeline */}
      <div className="space-y-3 sm:space-y-4">
        <h2 className="text-base sm:text-lg font-bold text-gray-900 px-1">{t("symptomTimeline", "Symptom Timeline")}</h2>
        
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-7 h-7 sm:w-8 sm:h-8 animate-spin text-blue-600" />
          </div>
        ) : error ? (
          <p role="alert" className="text-rose-600 text-xs px-1">{error}</p>
        ) : safeSymptoms.length === 0 ? (
          <div className="text-center py-8 bg-white rounded-xl border border-gray-100 shadow-xs">
            <p className="text-gray-400 text-xs sm:text-sm">{t("noSymptomsLogged", "No symptoms logged yet")}</p>
          </div>
        ) : (
          <div className="space-y-2.5 sm:space-y-3">
            {safeSymptoms.map((item, idx) => (
              item ? (
                <SymptomCard
                  key={String(item.id || idx)}
                  symptom={String(item.symptomText || "")}
                  severity={formatSeverityLabel(String(item.urgency || "MEDIUM"))}
                  date={formatShortDate(item.createdAt)}
                  trendIcon={getTrendIconType(String(item.urgency || "MEDIUM"))}
                  onViewHistory={() => openHistoryModal(item)}
                />
              ) : null
            ))}
          </div>
        )}
      </div>

      {/* Trends Footer */}
      <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-xs space-y-1.5 sm:space-y-2">
        <div className="flex items-center gap-2 text-blue-600 font-semibold text-sm sm:text-base">
          <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
          <h3>{t("symptomTrends", "Symptom Trends")}</h3>
        </div>
        <p className="text-gray-500 text-xs sm:text-sm leading-relaxed">
          {t("symptomTrendsDesc", "Track patterns in your symptoms to better understand your health journey and share insights with your healthcare provider.")}
        </p>
      </div>

      {/* 1. CREATE SYMPTOM MODAL */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={t("logNewSymptom", "Log New Symptom")}
      >
        <form onSubmit={(event) => void handleLogSymptomSubmit(event)} className="space-y-3.5 sm:space-y-4">
          <div>
            <label htmlFor="symptom-description-input" className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
              {t("symptomDescription", "Symptom Description")}
            </label>
            <textarea id="symptom-description-input"
              rows={3}
              value={formData.symptomText}
              onChange={(e) => setFormData({ ...formData, symptomText: e.target.value })}
              placeholder={t("symptomPlaceholder", "e.g., Shortness of breath, dry cough...")}
              className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 text-[10px] sm:text-sm text-gray-900 bg-gray-50/50 resize-none"
              required
            />
          </div>

          <div>
            <label htmlFor="severity-urgency-level-input" className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
              {t("severityUrgencyLevel", "Severity / Urgency Level")}
            </label>
            <select id="severity-urgency-level-input"
              value={formData.urgency}
              onChange={(e) => setFormData({ ...formData, urgency: e.target.value as "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY" })}
              className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 text-[10px] sm:text-sm text-gray-900 bg-gray-50/50"
            >
              <option value="LOW">{t("low", "Low")}</option>
              <option value="MEDIUM">{t("medium", "Medium")}</option>
              <option value="HIGH">{t("high", "High")}</option>
              <option value="EMERGENCY">{t("emergency", "Emergency")}</option>
            </select>
          </div>

          <div>
            <label htmlFor="recommended-specialist-input" className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
              {t("recommendedSpecialistLabel", "Recommended Specialist")}
            </label>
            <input id="recommended-specialist-input"
              type="text"
              value={formData.recommendedSpecialist}
              onChange={(e) => setFormData({ ...formData, recommendedSpecialist: e.target.value })}
              className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 text-[10px] sm:text-sm text-gray-900 bg-gray-50/50"
              placeholder={t("pulmonologist", "Pulmonologist")}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-3 sm:pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="px-4 py-2.5 text-xs sm:text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer text-center"
            >
              {t("cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {t("saveSymptom", "Save Symptom")}
            </button>
          </div>
        </form>
      </Modal>

      {/* 2. VIEW HISTORY & DELETE MODAL */}
      <Modal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        title={t("symptomAssessmentDetails", "Symptom Assessment Details")}
      >
        {selectedAssessment && (
          <div className="space-y-4 sm:space-y-6 text-xs sm:text-sm">
            <div className="bg-slate-50 p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border border-gray-100 space-y-2">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-blue-600">
                {t("loggedOn", "Logged on")}{" "}
                {selectedAssessment.createdAt ? new Date(String(selectedAssessment.createdAt)).toLocaleString(localeTag) : ""}
              </span>
              <p className="text-gray-900 font-medium text-sm sm:text-base">
                &ldquo;{String(selectedAssessment.symptomText || "")}&rdquo;
              </p>
              <div className="flex items-center gap-2 sm:gap-3 pt-1">
                <span className="text-xs text-gray-500">{t("urgencyColon", "Urgency:")}</span>
                <span className="px-2.5 py-0.5 sm:py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-700">
                  {urgencyLabel(String(selectedAssessment.urgency || ""))}
                </span>
              </div>
            </div>

            {/* AI Predictions / Specialist section */}
            <div className="space-y-2.5 sm:space-y-3">
              <h4 className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-gray-700">
                {t("aiDiagnosticPredictions", "AI Diagnostic Predictions")}
              </h4>
              {selectedAssessment.predictions && (selectedAssessment.predictions as unknown[]).length > 0 ? (
                <div className="space-y-2">
                  {(selectedAssessment.predictions as Array<Record<string, unknown>>).map((pred, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl bg-white shadow-2xs">
                      <span className="text-xs sm:text-sm font-medium text-gray-800">{String(pred?.condition || "")}</span>
                      <span className="text-xs font-bold text-teal-600">
                        {pred?.confidence ? Math.round(Number(pred.confidence) * 100) : 0}% {t("matchPercent", "Match")}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-500">{t("noAiPredictions", "No AI predictions attached.")}</p>
              )}

              {Boolean(selectedAssessment.recommendedSpecialist) && (
                <div className="pt-1 text-xs text-gray-600 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>{t("recommendedSpecialistColon", "Recommended Specialist:")} <strong>{String(selectedAssessment.recommendedSpecialist)}</strong></span>
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 sm:pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => void handleDeleteAssessment(String(selectedAssessment.id || ""))}
                disabled={deleting}
                className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs sm:text-sm font-medium rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {t("deleteRecord", "Delete Record")}
              </button>

              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs sm:text-sm font-medium rounded-xl transition-colors cursor-pointer text-center"
              >
                {t("close", "Close")}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}