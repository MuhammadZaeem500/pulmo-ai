export const CXR_CATEGORIES = [
  "infectious",
  "obstructive",
  "restrictive",
  "vascular",
] as const;

export type CxrCategory = (typeof CXR_CATEGORIES)[number];

export interface VisionPrediction {
  analysisId: string;
  fileId: string;
  category: CxrCategory | string;
  task: string;
  modelName: string;
  checkpointVersion: string;
  predictedClass: string;
  confidence: number;
  probabilities: Record<string, number>;
  lowConfidence: boolean;
  lowConfidenceThreshold: number;
  positiveFindings: string[];
  gradcamTargetLayer: string;
  gradcamPngBase64: string | null;
  gradcamUrl: string | null;
  disclaimer: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}
