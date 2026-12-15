"use client";

import { useState } from "react";
import { Pill } from "lucide-react";
import { prescriptionService } from "@/services/prescription.service";
import { useToast } from "@/hooks/useToast";
import { usePatientSelectOptions } from "@/hooks/usePatientSelectOptions";
import { useLocale } from "@/components/providers/LocaleProvider";
import RecordModalShell from "@/components/common/RecordModalShell";

interface PatientOption {
  id: string;
  name: string;
}

export default function AddPrescriptionModal({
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
  const patients = usePatientSelectOptions<PatientOption>(isOpen);
  const [formData, setFormData] = useState({
    patientId: "",
    medicationName: "",
    dosage: "",
    frequency: "",
    duration: "",
    instructions: "",
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      await prescriptionService.createPrescription(formData);
      onSave(formData);
      setFormData({ patientId: "", medicationName: "", dosage: "", frequency: "", duration: "", instructions: "" });
      toast.success(t("toastPrescriptionIssued", "Prescription issued"));
      onClose();
    } catch (err: unknown) {
      toast.fromError(err, "failedIssuePrescription", "Failed to issue the prescription.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RecordModalShell
      icon={<Pill className="w-5 h-5 sm:w-6 sm:h-6" />}
      iconWrapperClassName="p-2 sm:p-2.5 bg-blue-50 text-blue-600 rounded-xl shrink-0"
      title="New Prescription"
      subtitle="Issue medications and clinical notes for patient"
      onClose={onClose}
      onSubmit={(event) => void handleSubmit(event)}
      submitting={submitting}
      submitLabel="Issue Prescription"
      submitClassName="flex items-center justify-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-xs sm:text-sm font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
    >
      <div>
        <label htmlFor="select-patient-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Select Patient</label>
        <select id="select-patient-input"
          required
          value={formData.patientId}
          onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
          className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 bg-white focus:outline-none focus:border-blue-500"
        >
          <option value="">-- Choose Patient --</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="medication-name-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Medication Name</label>
        <input id="medication-name-input"
          type="text"
          required
          value={formData.medicationName}
          onChange={(e) => setFormData({ ...formData, medicationName: e.target.value })}
          placeholder="e.g. Tiotropium (Spiriva)"
          className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:border-blue-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div>
          <label htmlFor="dosage-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Dosage</label>
          <input id="dosage-input"
            type="text"
            required
            value={formData.dosage}
            onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
            placeholder="e.g. 18 mcg"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-700 text-sm focus:outline-none focus:border-blue-500"
          />
        </div>
        <div>
          <label htmlFor="frequency-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Frequency</label>
          <input id="frequency-input"
            type="text"
            required
            value={formData.frequency}
            onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
            placeholder="e.g. Once daily"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:border-blue-500"
          />
        </div>
        <div>
          <label htmlFor="duration-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Duration</label>
          <input id="duration-input"
            type="text"
            required
            value={formData.duration}
            onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
            placeholder="e.g. 3 months"
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      <div>
        <label htmlFor="instructions-doctor-note-input" className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">Instructions / Doctor Note</label>
        <textarea id="instructions-doctor-note-input"
          rows={3}
          value={formData.instructions}
          onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
          placeholder="Enter patient instructions..."
          className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:border-blue-500 resize-none"
        />
      </div>
    </RecordModalShell>
  );
}
