import api from "./api";
import type { CxrCategory, VisionPrediction } from "@/types/vision.types";

export interface PredictCxrOptions {
  includeGradcam?: boolean;
  patientId?: string;
  notes?: string;
}

export const visionService = {
  async predictCxr(
    category: CxrCategory,
    file: File,
    options: PredictCxrOptions = {},
  ): Promise<VisionPrediction> {
    const form = new FormData();
    form.append("file", file);
    form.append("include_gradcam", String(options.includeGradcam ?? true));
    if (options.patientId) {
      form.append("patientId", options.patientId);
    }
    if (options.notes) {
      form.append("notes", options.notes);
    }

    const response = await api.post<VisionPrediction>(
      `/vision/predict/${category}`,
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120_000,
      },
    );
    return response.data;
  },

  async getGradcamBlob(analysisId: string): Promise<Blob> {
    const response = await api.get<Blob>(
      `/vision/analyses/${analysisId}/gradcam`,
      { responseType: "blob" },
    );
    return response.data;
  },
};

export default visionService;
