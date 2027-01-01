"use client";

import { useState, useEffect, useCallback } from "react";
import MedicalRecordCard from "@/components/common/MedicalRecordCard";
import AddMedicalRecordModal from "@/components/common/AddMedicalRecordModal";
import Modal from "@/components/common/Modal";
import {
  Search,
  Download,
  Plus,
  Loader2,
  FileText,
  Stethoscope,
  FlaskConical,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { medicalRecordsService } from "@/services/medical-records.service";
import CxrAnalysisPanel from "@/components/vision/CxrAnalysisPanel";
import { MedicalRecordEntry } from "@/types/modal.types";
import { getLocalizedErrorMessage } from "@/lib/error";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useToast } from "@/hooks/useToast";

interface ConsultationHistoryItem {
  id: string;
  diagnosis?: string;
  notes?: string;
  chiefComplaint?: string;
  visitNotes?: string;
  primarySymptom?: string;
  doctor?: string;
  createdAt?: string;
}

interface DiagnosticTestHistoryItem {
  id: string;
  testName?: string;
  name?: string;
  description?: string;
  status?: string;
  createdAt?: string;
}

interface HistoryModalItem {
  id: string;
  type: string;
  createdAt?: string;
  diagnosis?: string;
  primarySymptom?: string;
  chiefComplaint?: string;
  visitNotes?: string;
  testName?: string;
  status?: string;
  description?: string;
  urgencyLevel?: string;
  urgency?: string;
  recommendations?: string;
  medicalHistory?: string;
}

export default function MedicalHistory() {
  const { t, localeTag } = useLocale();
  const toast = useToast();
  const notifyDownloadUnavailable = () =>
    toast.info(
      t("toastDownloadUnavailable", "Downloads aren't available yet"),
      t("toastDownloadUnavailableDesc", "PDF export of your records is coming soon."),
    );
  const [searchQuery, setSearchQuery] = useState("");
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecordEntry[]>([]);
  const [consultations, setConsultations] = useState<ConsultationHistoryItem[]>([]);
  const [tests, setTests] = useState<DiagnosticTestHistoryItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<HistoryModalItem | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [recordToEdit, setRecordToEdit] = useState<MedicalRecordEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [reloadToken, setReloadToken] = useState(0);
  const retryLoad = useCallback(() => {
    setLoading(true);
    setError("");
    setReloadToken((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const data = await medicalRecordsService.getCompleteHistory();
        if (active) {
          setMedicalRecords(data?.medicalRecords || []);
          setConsultations(data?.consultations || []);
          setTests(data?.tests || []);
          setError("");
        }
      } catch (err: unknown) {
        console.error("Failed to load medical history:", err);
        if (active) {
          setError(
            getLocalizedErrorMessage(err, t, "failedLoadMedicalHistory", "Failed to load your medical history."),
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // `t` is intentionally excluded: switching language must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadToken]);

  /** Translates backend enum-like values (e.g. "HIGH", "Pending"). */
  const translateValue = (value: string | undefined, fallbackKey: string, fallback: string) => {
    if (!value) return t(fallbackKey, fallback);
    return t(value.trim().toLowerCase(), value);
  };

  const handleSaveRecord = (savedRecord: MedicalRecordEntry) => {
    setMedicalRecords((prevRecords) => {
      const index = prevRecords.findIndex((r) => r.id === savedRecord.id);
      if (index >= 0) {
        const updated = [...prevRecords];
        updated[index] = savedRecord;
        return updated;
      }
      return [savedRecord, ...prevRecords];
    });
  };

  const handleOpenDetails = (
    item: MedicalRecordEntry | ConsultationHistoryItem | DiagnosticTestHistoryItem,
    type: string
  ) => {
    setSelectedItem({
      id: item.id,
      type,
      createdAt: typeof item.createdAt === "string" ? item.createdAt : undefined,
      diagnosis:
        "diagnosis" in item && typeof item.diagnosis === "string"
          ? item.diagnosis
          : undefined,
      primarySymptom:
        "primarySymptom" in item && typeof item.primarySymptom === "string"
          ? item.primarySymptom
          : undefined,
      chiefComplaint:
        "chiefComplaint" in item && typeof item.chiefComplaint === "string"
          ? item.chiefComplaint
          : undefined,
      visitNotes:
        "visitNotes" in item && typeof item.visitNotes === "string"
          ? item.visitNotes
          : undefined,
      testName:
        "testName" in item && typeof item.testName === "string"
          ? item.testName
          : undefined,
      status:
        "status" in item && typeof item.status === "string"
          ? item.status
          : undefined,
      description:
        "description" in item && typeof item.description === "string"
          ? item.description
          : undefined,
      urgencyLevel:
        "urgencyLevel" in item && typeof item.urgencyLevel === "string"
          ? item.urgencyLevel
          : undefined,
      urgency:
        "urgency" in item && typeof item.urgency === "string"
          ? item.urgency
          : undefined,
      recommendations:
        "recommendations" in item && typeof item.recommendations === "string"
          ? item.recommendations
          : undefined,
      medicalHistory:
        "medicalHistory" in item && typeof item.medicalHistory === "string"
          ? item.medicalHistory
          : undefined,
    });
    setIsDetailsModalOpen(true);
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!confirm(t("confirmDeleteRecord", "Are you sure you want to delete this medical record?")))
      return;

    try {
      setDeleting(true);
      await medicalRecordsService.deleteRecord(recordId);
      setMedicalRecords((prev) => prev.filter((r) => r.id !== recordId));
      setIsDetailsModalOpen(false);
      toast.success(t("toastRecordDeleted", "Medical record deleted"));
    } catch (err: unknown) {
      toast.fromError(err, "failedDeleteMedicalRecord", "Failed to delete the medical record.");
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString(localeTag, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const filteredRecords = medicalRecords.filter(
    (record) =>
      (record?.diagnosis?.toLowerCase() || "").includes(
        searchQuery.toLowerCase(),
      ) ||
      (record?.primarySymptom?.toLowerCase() || "").includes(
        searchQuery.toLowerCase(),
      ),
  );

  const filteredConsultations = consultations.filter(
    (c) =>
      (c?.diagnosis?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
      (c?.chiefComplaint?.toLowerCase() || "").includes(
        searchQuery.toLowerCase(),
      ),
  );

  const filteredTests = tests.filter(
    (t) =>
      (t?.testName?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
      (t?.description?.toLowerCase() || "").includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="p-2 sm:p-4 lg:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8 relative w-full font-sans">
      {/* Sleek Top Header & Action Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight mb-1">
            {t("medicalHistoryTitle", "Medical History")}
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm font-medium">
            {t("medicalHistorySubtitle", "View and manage your complete medical records and consultations")}
          </p>
        </div>

        {/* Compact Side-by-Side Action Buttons */}
        <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setRecordToEdit(null);
              setIsAddModalOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 px-3 py-2 bg-[#2F80ED] text-white rounded-xl hover:bg-[#2668c7] transition-colors cursor-pointer shadow-xs font-medium text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            {t("addRecord", "Add Record")}
          </button>

          <button type="button" onClick={notifyDownloadUnavailable} className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 text-white rounded-xl hover:bg-slate-700 transition-colors cursor-pointer shadow-xs font-medium text-xs">
            <Download className="w-3.5 h-3.5" />
            {t("download", "Download")}
          </button>
        </div>
      </div>

      <CxrAnalysisPanel />

      {/* Sleek Search Bar */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("searchMedicalHistory", "Search medical history...")}
            aria-label={t("searchMedicalHistory", "Search medical history...")}
            className="w-full ps-10 pe-4 py-2 border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-[#2F80ED] focus:ring-2 focus:ring-[#2F80ED]/20 text-xs text-gray-900 shadow-xs"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-600 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={retryLoad}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {t("tryAgain", "Try Again")}
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-7 h-7 animate-spin text-[#2F80ED]" />
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-8">
          {/* Section 1: Disease Records & Intakes */}
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900 mb-2.5 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#2F80ED]" />
              {t("diseaseRecordsIntakes", "Disease Records & Intakes")}
            </h2>
            <div className="space-y-2.5">
              {filteredRecords.map((record) => (
                <MedicalRecordCard
                  key={record.id}
                  date={formatDate(record.createdAt)}
                  diagnosis={record.diagnosis || record.primarySymptom || t("medicalRecord", "Medical Record")}
                  symptoms={record.primarySymptom || t("noneSpecified", "None specified")}
                  urgency={translateValue(record.urgencyLevel || record.urgency, "normal", "Normal")}
                  urgencyLabel={t("urgencyLevel", "Urgency Level")}
                  recommendations={
                    record.recommendations || record.medicalHistory || t("none", "None")
                  }
                  onViewDetails={() => handleOpenDetails(record, "record")}
                  onDownloadReport={notifyDownloadUnavailable}
                />
              ))}

              {filteredRecords.length === 0 && (
                <div className="text-center py-6 bg-white rounded-xl border border-gray-100 shadow-xs">
                  <p className="text-gray-400 text-xs">
                    {t("noMedicalRecordsFound", "No medical records found.")}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Doctor Consultations & Notes */}
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900 mb-2.5 flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-emerald-600" />
              {t("doctorConsultationsNotes", "Doctor Consultations & Notes")}
            </h2>
            <div className="space-y-2.5">
              {filteredConsultations.map((consultation) => (
                <MedicalRecordCard
                  key={consultation.id}
                  date={formatDate(consultation.createdAt)}
                  diagnosis={
                    consultation.diagnosis ||
                    consultation.chiefComplaint ||
                    t("consultationVisit", "Consultation Visit")
                  }
                  symptoms={
                    consultation.chiefComplaint || t("noChiefComplaint", "No chief complaint recorded.")
                  }
                  urgency={t("stable", "Stable")}
                  urgencyLabel={t("status", "Status")}
                  recommendations={
                    consultation.visitNotes || t("noSpecificNotes", "No specific notes provided.")
                  }
                  onViewDetails={() =>
                    handleOpenDetails(consultation, "consultation")
                  }
                  onDownloadReport={notifyDownloadUnavailable}
                />
              ))}

              {filteredConsultations.length === 0 && (
                <div className="text-center py-6 bg-white rounded-xl border border-gray-100 shadow-xs">
                  <p className="text-gray-400 text-xs">
                    {t("noConsultationsRecorded", "No doctor consultations recorded yet.")}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Recommended Diagnostic Tests */}
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900 mb-2.5 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-purple-600" />
              {t("recommendedDiagnosticTests", "Recommended Diagnostic Tests")}
            </h2>
            <div className="space-y-2.5">
              {filteredTests.map((test) => (
                <MedicalRecordCard
                  key={test.id}
                  date={formatDate(test.createdAt)}
                  diagnosis={test.testName || test.name || t("diagnosticTest", "Diagnostic Test")}
                  symptoms={test.description || t("noDescriptionProvided", "No description provided.")}
                  urgency={translateValue(test.status, "pending", "Pending")}
                  urgencyLabel={t("testStatus", "Test Status")}
                  recommendations={t("diagnosticTestRecommendation", "Diagnostic Test Recommendation")}
                  onViewDetails={() => handleOpenDetails(test, "test")}
                  onDownloadReport={notifyDownloadUnavailable}
                />
              ))}

              {filteredTests.length === 0 && (
                <div className="text-center py-6 bg-white rounded-xl border border-gray-100 shadow-xs">
                  <p className="text-gray-400 text-xs">
                    {t("noRecommendedTestsFound", "No recommended diagnostic tests found.")}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Medical Record Modal */}
      <AddMedicalRecordModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setRecordToEdit(null);
        }}
        onSave={handleSaveRecord}
        recordToEdit={recordToEdit}
      />

      {/* View Details Modal */}
      <Modal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        title={
          selectedItem?.type === "consultation"
            ? t("consultationDetails", "Consultation Details")
            : selectedItem?.type === "test"
              ? t("diagnosticTestDetails", "Diagnostic Test Details")
              : t("diseaseRecordDetails", "Disease Record & Intake Details")
        }
      >
        {selectedItem && (
          <div className="space-y-3.5 text-xs">
            {/* Header timestamp & main title */}
            <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                {t("loggedOn", "Logged on")} {formatDate(selectedItem.createdAt)}
              </span>
              <p className="text-gray-900 font-semibold text-sm">
                {selectedItem.type === "consultation"
                  ? selectedItem.diagnosis || t("consultationVisit", "Consultation Visit")
                  : selectedItem.type === "test"
                    ? selectedItem.testName
                    : selectedItem.diagnosis || selectedItem.primarySymptom}
              </p>
            </div>

            {selectedItem.type === "consultation" ? (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl border border-gray-100 bg-white space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {t("chiefComplaintSymptoms", "Chief Complaint / Symptoms")}
                  </span>
                  <p className="font-medium text-gray-800">
                    {selectedItem.chiefComplaint ||
                      t("noChiefComplaint", "No chief complaint recorded.")}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {t("visitNotesObservations", "Visit Notes / Observations")}
                  </span>
                  <div className="p-2.5 bg-gray-50 rounded-xl text-gray-700 text-xs leading-relaxed border border-gray-100">
                    {selectedItem.visitNotes || t("noSpecificNotes", "No specific notes provided.")}
                  </div>
                </div>
              </div>
            ) : selectedItem.type === "test" ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl border border-gray-100 bg-white space-y-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      {t("testStatus", "Test Status")}
                    </span>
                    <p className="font-medium text-purple-600 pt-0.5">
                      {translateValue(selectedItem.status, "pending", "Pending")}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl border border-gray-100 bg-white space-y-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      {t("category", "Category")}
                    </span>
                    <p className="font-medium text-gray-800 pt-0.5">
                      {t("diagnosticTest", "Diagnostic Test")}
                    </p>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {t("testDescriptionInstructions", "Test Description / Instructions")}
                  </span>
                  <div className="p-2.5 bg-gray-50 rounded-xl text-gray-700 text-xs leading-relaxed border border-gray-100">
                    {selectedItem.description || t("noDescriptionProvided", "No description provided.")}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl border border-gray-100 bg-white space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {t("urgencyLevel", "Urgency Level")}
                  </span>
                  <p className="font-medium text-slate-800 pt-0.5">
                    {translateValue(
                      selectedItem.urgencyLevel || selectedItem.urgency,
                      "normal",
                      "Normal",
                    )}
                  </p>
                </div>

                <div className="p-3 rounded-xl border border-gray-100 bg-white space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {t("symptomsDiscussed", "Symptoms Discussed")}
                  </span>
                  <p className="font-medium text-gray-800">
                    {selectedItem.primarySymptom || t("none", "None")}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {t("medicalNotesRecommendations", "Medical Notes & Recommendations")}
                  </span>
                  <div className="p-2.5 bg-gray-50 rounded-xl text-gray-700 text-xs leading-relaxed border border-gray-100">
                    {selectedItem.recommendations ||
                      selectedItem.medicalHistory ||
                      t("noRecommendationsRecorded", "No recommendations recorded.")}
                  </div>
                </div>
              </div>
            )}

            {/* Modal Footer Actions */}
            <div className="flex items-center justify-between pt-2.5 border-t border-gray-100">
              {selectedItem.type === "record" ? (
                <button
                  type="button"
                  onClick={() => void handleDeleteRecord(selectedItem.id)}
                  disabled={deleting}
                  className="flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-medium rounded-xl transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deleting ? t("deleting", "Deleting...") : t("deleteRecord", "Delete Record")}
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => setIsDetailsModalOpen(false)}
                className="px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-xl transition-colors cursor-pointer"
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