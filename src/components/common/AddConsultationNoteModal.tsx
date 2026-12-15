"use client";

import { useState, useEffect } from "react";
import { X, Loader2, FileText } from "lucide-react";
import { consultationService } from "@/services/consultation.service";
import api from "@/services/api";
import { ConsultationNoteModalProps, ConsultationNoteRecord } from "@/types/modal.types";
import { useToast } from "@/hooks/useToast";
import { useLocale } from "@/components/providers/LocaleProvider";

interface PatientSelectOption {
  id: string;
  name: string;
}

function getInitialNoteForm(noteToEdit?: ConsultationNoteRecord | null) {
  if (noteToEdit) {
    return {
      patientId: noteToEdit.patientId || "",
      diagnosis: noteToEdit.diagnosis || "",
      primarySymptom: noteToEdit.primarySymptom || noteToEdit.notes || "",
      urgency: noteToEdit.status || "Stable",
      medicalHistory: noteToEdit.medicalHistory || noteToEdit.notes || "",
    };
  }
  return { patientId: "", diagnosis: "", primarySymptom: "", urgency: "Stable", medicalHistory: "" };
}

export default function AddConsultationNoteModal({ isOpen, onClose, onSave, noteToEdit }: ConsultationNoteModalProps) {
  if (!isOpen) return null;

  return (
    <AddConsultationNoteModalBody
      key={noteToEdit?.id || "new"}
      onClose={onClose}
      onSave={onSave}
      noteToEdit={noteToEdit}
    />
  );
}

function AddConsultationNoteModalBody({
  onClose,
  onSave,
  noteToEdit,
}: Omit<ConsultationNoteModalProps, "isOpen">) {
  const { t } = useLocale();
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [patients, setPatients] = useState<PatientSelectOption[]>([]);
  const [formData, setFormData] = useState(() => getInitialNoteForm(noteToEdit));

  useEffect(() => {
    let active = true;
    api.get<PatientSelectOption[]>("/doctor/patient-select").then((res) => {
      if (active) setPatients(res.data);
    }).catch((err) => {
      console.error("Failed to load patients list", err);
      if (active) toast.fromError(err, "failedLoadPatientsList", "Couldn't load your patient list.");
    });
    return () => {
      active = false;
    };
    // Mount-only load; `toast` changes with the language and must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      let saved: ConsultationNoteRecord;
      if (noteToEdit) {
        saved = await consultationService.updateNote(noteToEdit.id, formData);
      } else {
        saved = await consultationService.createNote(formData);
      }
      onSave(saved);
      toast.success(
        noteToEdit
          ? t("toastNoteUpdated", "Consultation note updated")
          : t("toastNoteCreated", "Consultation note saved"),
      );
      onClose();
    } catch (err: unknown) {
      toast.fromError(err, "failedSaveNote", "Failed to save the note.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-xl w-full p-4 sm:p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 sm:p-2.5 bg-blue-50 text-[#2F80ED] rounded-xl shrink-0">
              <FileText className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">{noteToEdit ? "Edit Consultation Note" : "New Consultation Note"}</h2>
              <p className="text-xs text-slate-500">Record patient diagnosis and examination notes</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          {!noteToEdit && (
            <div>
              <label htmlFor="select-patient-input" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Select Patient</label>
              <select id="select-patient-input"
                required
                value={formData.patientId}
                onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">-- Choose Patient --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} 
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="diagnosis-title-input" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Diagnosis / Title</label>
              <input id="diagnosis-title-input"
                type="text"
                required
                value={formData.diagnosis}
                onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                placeholder="e.g. COPD Stage II — Stable"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div>
              <label htmlFor="status-urgency-input" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Status / Urgency</label>
              <select id="status-urgency-input"
                value={formData.urgency}
                onChange={(e) => setFormData({ ...formData, urgency: e.target.value })}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="Stable">Stable</option>
                <option value="Active">Active</option>
                <option value="Critical">Critical</option>
                <option value="Progressive">Progressive</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="primary-symptom-input" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Primary Symptom</label>
            <input id="primary-symptom-input"
              type="text"
              required
              value={formData.primarySymptom}
              onChange={(e) => setFormData({ ...formData, primarySymptom: e.target.value })}
              placeholder="e.g. Mild dyspnea on exertion"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label htmlFor="detailed-examination-notes-input" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Detailed Examination Notes</label>
            <textarea id="detailed-examination-notes-input"
              rows={3}
              value={formData.medicalHistory}
              onChange={(e) => setFormData({ ...formData, medicalHistory: e.target.value })}
              placeholder="Enter comprehensive clinical notes..."
              className="w-full px-4 py-2.5 border border-slate-200 text-slate-700 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 resize-none"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-4 sm:pt-5 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-5 py-2.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-800 cursor-pointer text-center">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center justify-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-xs sm:text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {noteToEdit ? "Update Note" : "Save Note"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}