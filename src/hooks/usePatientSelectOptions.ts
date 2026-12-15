"use client";

import { useEffect, useState } from "react";
import api from "@/services/api";
import { useToast } from "@/hooks/useToast";

/**
 * Loads the doctor's patient picklist (`/doctor/patient-select`) whenever `isOpen` becomes true.
 */
export function usePatientSelectOptions<T extends { id: string; name: string }>(isOpen: boolean): T[] {
  const toast = useToast();
  const [patients, setPatients] = useState<T[]>([]);

  useEffect(() => {
    if (isOpen) {
      api.get<T[]>("/doctor/patient-select").then((res) => {
        setPatients(res.data);
      }).catch((err) => {
        console.error("Failed to load patients list", err);
        toast.fromError(err, "failedLoadPatientsList", "Couldn't load your patient list.");
      });
    }
  }, [isOpen, toast]);

  return patients;
}
