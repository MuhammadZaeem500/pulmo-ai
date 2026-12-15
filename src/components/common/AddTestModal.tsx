"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { testService } from "@/services/test.service";
import { useToast } from "@/hooks/useToast";
import { usePatientSelectOptions } from "@/hooks/usePatientSelectOptions";
import { useLocale } from "@/components/providers/LocaleProvider";
import RecordModalShell from "@/components/common/RecordModalShell";

interface TestPatientOption {
  id: string;
  name: string;
  details?: string;
}

export default function AddTestModal({
  isOpen,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data?: Record<string, unknown>) => void;
}) {
  const { t } = useLocale();
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const patients = usePatientSelectOptions<TestPatientOption>(isOpen);
  const [formData, setFormData] = useState({
    patientId: "",
    testName: "",
    description: "",
    status: "Pending",
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      await testService.createTest(formData);
      onSave(formData);
      setFormData({ patientId: "", testName: "", description: "", status: "Pending" });
      toast.success(t("toastTestRecommended", "Diagnostic test recommended"));
      onClose();
    } catch (err: unknown) {
      toast.fromError(err, "failedRecommendTest", "Failed to recommend the test.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RecordModalShell
      icon={<FlaskConical className="w-5 h-5 sm:w-6 sm:h-6" />}
      iconWrapperClassName="p-2 sm:p-2.5 bg-teal-50 text-teal-600 rounded-xl shrink-0"
      title="Recommend Diagnostic Test"
      subtitle="Order lab tests or clinical scans for patient"
      onClose={onClose}
      onSubmit={(event) => void handleSubmit(event)}
      submitting={submitting}
      submitLabel="Save Test Recommendation"
      submitClassName="flex items-center justify-center gap-2 px-6 py-2.5 bg-teal-600 text-white text-xs sm:text-sm font-medium rounded-xl hover:bg-teal-700 disabled:opacity-50 cursor-pointer shadow-sm"
    >
      <div>
        <label htmlFor="select-patient-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Select Patient</label>
        <select id="select-patient-input"
          required
          value={formData.patientId}
          onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
          className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm bg-white text-slate-900 focus:outline-none focus:border-teal-500"
        >
          <option value="">-- Choose Patient --</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.details})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <div>
          <label htmlFor="test-name-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Test Name</label>
          <input id="test-name-input"
            type="text"
            required
            value={formData.testName}
            onChange={(e) => setFormData({ ...formData, testName: e.target.value })}
            placeholder="e.g. HRCT Chest"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-teal-500"
          />
        </div>
        <div>
          <label htmlFor="status-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Status</label>
          <select id="status-input"
            value={formData.status}
            onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm bg-white text-slate-900 focus:outline-none focus:border-teal-500"
          >
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="description-instructions-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Description / Instructions</label>
        <textarea id="description-instructions-input"
          rows={3}
          required
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="e.g. Compare with previous scan from March 2026..."
          className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-teal-500 resize-none"
        />
      </div>
    </RecordModalShell>
  );
}
