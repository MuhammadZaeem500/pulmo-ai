"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, FileText, Plus, Loader2, Edit2, Trash2 } from "lucide-react";
import { consultationService } from "@/services/consultation.service";
import AddConsultationNoteModal from "@/components/common/AddConsultationNoteModal";
import { ConsultationNoteRecord } from "@/types/modal.types";
import { useToast } from "@/hooks/useToast";
import { useLocale } from "@/components/providers/LocaleProvider";

export default function ConsultationNotesPage() {
  const { t } = useLocale();
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [notes, setNotes] = useState<ConsultationNoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState<ConsultationNoteRecord | null>(null);

  const fetchNotes = useCallback(async () => {
    try {
      setLoading(true);
      const data = await consultationService.getNotes(searchQuery);
      setNotes(data);
    } catch (err) {
      console.error("Failed to load notes", err);
      toast.fromError(err, "failedLoadNotes", "Couldn't load consultation notes.");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchNotes();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchNotes]);

  const handleOpenCreateModal = () => {
    setSelectedNote(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (note: ConsultationNoteRecord) => {
    setSelectedNote(note);
    setIsModalOpen(true);
  };

  const handleNoteSaved = () => {
    void fetchNotes();
  };

  // 2. Add delete note handler function
  const handleDeleteNote = async (noteId: string, patientName: string) => {
    if (
      !confirm(
        t("confirmDeleteNoteFor", "Are you sure you want to delete the consultation note for {name}?").replace(
          "{name}",
          patientName,
        ),
      )
    )
      return;

    try {
      await consultationService.deleteNote(noteId); // Ensure this method exists in your consultation.service.ts
      setNotes((prev) => prev.filter((note) => note.id !== noteId));
      toast.success(t("toastNoteDeleted", "Consultation note deleted"));
    } catch (err: unknown) {
      toast.fromError(err, "failedDeleteNote", "Failed to delete the consultation note.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Consultation Notes</h1>
          <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">{notes.length} total notes</p>
        </div>
        <button
          onClick={handleOpenCreateModal}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          New Note
        </button>
      </div>

      <div className="relative max-w-full">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search notes by patient or diagnosis..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 bg-slate-50/50"
        />
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="space-y-4">
          {notes.map((note) => (
            <div key={note.id} className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-5 border border-slate-100 shadow-xs hover:border-blue-200 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 sm:gap-4">
                <div className="p-2.5 sm:p-3 bg-blue-50 text-blue-600 rounded-xl mt-0.5 shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <h3 className="text-sm font-bold text-slate-900">{note.patientName}</h3>
                    <span className="text-xs text-slate-400 font-medium">{note.date}</span>
                  </div>
                  <p className="text-xs font-bold text-blue-600 mt-1">{note.diagnosis} — {note.status}</p>
                  <p className="text-xs text-slate-500 mt-1">{note.notes}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-center">
                {/* Edit Button */}
                <button 
                  onClick={() => handleOpenEditModal(note)}
                  className="p-2 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  title="Edit Note"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                
                {/* Delete Button */}
                <button
                  onClick={() => void handleDeleteNote(note.id, note.patientName || "patient")}
                  className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                  title="Delete Note"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          {notes.length === 0 && (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-100">
              <p className="text-slate-500 text-sm">No consultation notes found.</p>
            </div>
          )}
        </div>
      )}

      <AddConsultationNoteModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleNoteSaved}
        noteToEdit={selectedNote}
      />
    </div>
  );
}