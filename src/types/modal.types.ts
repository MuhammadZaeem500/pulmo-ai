import { ReactNode } from "react";
import { SecurityAlert, User } from "@/types/admin.types";

export interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidth?: string;
}

export interface ConsultationNoteRecord {
  id: string;
  patientId?: string;
  patientName?: string;
  diagnosis?: string;
  primarySymptom?: string;
  status?: string;
  urgency?: string;
  medicalHistory?: string;
  notes?: string;
  date?: string;
  [key: string]: unknown;
}

export interface MedicalRecordEntry {
  id: string;
  primarySymptom?: string;
  durationInDays?: number;
  diagnosis?: string;
  symptomsDiscussed?: string;
  recommendations?: string;
  confidenceScore?: number;
  urgencyLevel?: string;
  urgency?: string;
  medicalHistory?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface EditNoteModalProps extends BaseModalProps {
  onSave: (savedNote: ConsultationNoteRecord) => void;
  noteToEdit?: ConsultationNoteRecord | null;
}

export interface ActionModalProps extends BaseModalProps {
  onSave: () => void;
}

export interface AddMedicalRecordModalProps extends BaseModalProps {
  onSave: (newRecord: MedicalRecordEntry) => void;
}

export interface ConsultationNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (savedNote: ConsultationNoteRecord) => void;
  noteToEdit?: ConsultationNoteRecord | null;
}

export interface SecurityAlertModalProps {
  alert: SecurityAlert | null;
  isOpen: boolean;
  onClose: () => void;
  onResolve: (alertId: number) => void;
}

export interface UserDetailsModalProps {
  user: User | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleSuspend: (userId: number) => void;
}
