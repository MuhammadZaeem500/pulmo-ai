import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CxrAnalysisPanel from "@/components/vision/CxrAnalysisPanel";
import type { VisionPrediction } from "@/types/vision.types";

const predictCxrMock = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  fromError: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
  loading: vi.fn(),
  update: vi.fn(),
  dismiss: vi.fn(),
}));

vi.mock("@/services/vision.service", () => ({
  default: { predictCxr: predictCxrMock },
}));

vi.mock("@/hooks/useToast", () => ({
  useToast: () => toastMock,
}));

vi.mock("@/components/providers/LocaleProvider", () => ({
  useLocale: () => ({
    t: (key: string, fallback?: string) => fallback ?? key,
  }),
}));

function makePrediction(overrides: Partial<VisionPrediction> = {}): VisionPrediction {
  return {
    analysisId: "analysis-1",
    fileId: "file-1",
    category: "infectious",
    task: "multiclass",
    modelName: "ensemble",
    checkpointVersion: "infectious-15ckpt-abc123",
    predictedClass: "Normal",
    confidence: 0.82,
    probabilities: { COVID: 0.05, Normal: 0.8, "Viral Pneumonia": 0.15 },
    lowConfidence: false,
    lowConfidenceThreshold: 0.6,
    positiveFindings: [],
    gradcamTargetLayer: "features.norm5",
    gradcamPngBase64: "aGVsbG8=",
    gradcamUrl: "/vision/analyses/analysis-1/gradcam",
    disclaimer: "Research and decision-support only. Pending physician review.",
    metadata: {},
    createdAt: "2027-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function chooseFile(name = "cxr.png", type = "image/png") {
  const file = new File(["xray"], name, { type });
  const input = screen.getByLabelText("Chest X-ray image");
  fireEvent.change(input, { target: { files: [file] } });
  return file;
}

describe("CxrAnalysisPanel", () => {
  beforeEach(() => {
    predictCxrMock.mockReset();
    Object.values(toastMock).forEach((fn) => fn.mockReset());
  });

  it("renders the research-only notice and disables analysis until a file is chosen", () => {
    render(<CxrAnalysisPanel />);

    expect(screen.getByText(/not a clinical diagnosis/i)).toBeTruthy();
    const analyzeButton = screen.getByRole("button", {
      name: "Analyze X-ray",
    }) as HTMLButtonElement;
    expect(analyzeButton.disabled).toBe(true);

    chooseFile();
    expect(analyzeButton.disabled).toBe(false);
  });

  it("rejects unsupported files and oversized files", () => {
    render(<CxrAnalysisPanel />);

    chooseFile("notes.txt", "text/plain");
    expect(toastMock.error).toHaveBeenCalledWith(
      expect.stringContaining("PNG"),
    );

    const huge = new File(["x"], "huge.png", { type: "image/png" });
    Object.defineProperty(huge, "size", { value: 11 * 1024 * 1024 });
    const input = screen.getByLabelText("Chest X-ray image");
    fireEvent.change(input, { target: { files: [huge] } });
    expect(toastMock.error).toHaveBeenCalledWith(
      expect.stringContaining("10 MB"),
    );
  });

  it("submits the selected category and Grad-CAM option, then renders probabilities and overlay", async () => {
    predictCxrMock.mockResolvedValue(makePrediction());
    render(<CxrAnalysisPanel />);

    fireEvent.change(screen.getByLabelText("Pulmonary category"), {
      target: { value: "restrictive" },
    });
    const file = chooseFile();
    fireEvent.click(screen.getByLabelText("Include Grad-CAM heatmap"));
    fireEvent.click(screen.getByRole("button", { name: "Analyze X-ray" }));

    await waitFor(() => {
      expect(screen.getByText("82%")).toBeTruthy();
    });
    expect(screen.getAllByText("Normal").length).toBeGreaterThanOrEqual(2);
    expect(predictCxrMock).toHaveBeenCalledWith(
      "restrictive",
      file,
      { includeGradcam: false, patientId: undefined },
    );
    expect(screen.getByText("82%")).toBeTruthy();
    expect(screen.getByText("80%")).toBeTruthy();
    expect(screen.getByText("Viral Pneumonia")).toBeTruthy();
    expect(toastMock.success).toHaveBeenCalled();
    expect(screen.queryByText(/Low confidence/i)).toBeNull();

    const overlay = screen.getByAltText(
      "Grad-CAM heatmap overlaid on the chest X-ray",
    ) as HTMLImageElement;
    expect(overlay.src).toBe("data:image/png;base64,aGVsbG8=");

    fireEvent.click(screen.getByRole("button", { name: "Hide Grad-CAM" }));
    expect(
      screen.queryByAltText("Grad-CAM heatmap overlaid on the chest X-ray"),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show Grad-CAM" }));
    expect(
      screen.getByAltText("Grad-CAM heatmap overlaid on the chest X-ray"),
    ).toBeTruthy();
  });

  it("shows the doctor-review warning for low confidence results", async () => {
    predictCxrMock.mockResolvedValue(
      makePrediction({ confidence: 0.41, lowConfidence: true }),
    );
    render(<CxrAnalysisPanel patientId="patient-1" />);

    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: "Analyze X-ray" }));

    await waitFor(() => {
      expect(screen.getByText(/Low confidence/i)).toBeTruthy();
    });
    expect(predictCxrMock).toHaveBeenCalledWith(
      "infectious",
      expect.any(File),
      { includeGradcam: true, patientId: "patient-1" },
    );
    expect(screen.getByText("41%")).toBeTruthy();
  });

  it("surfaces analysis failures through the shared toast helper", async () => {
    const error = new Error("service unavailable");
    predictCxrMock.mockRejectedValue(error);
    render(<CxrAnalysisPanel />);

    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: "Analyze X-ray" }));

    await waitFor(() => {
      expect(toastMock.fromError).toHaveBeenCalledWith(
        error,
        "cxrAnalysisFailed",
        "The chest X-ray analysis failed. Please try again.",
      );
    });
  });

  it("shows an inline degraded 503 state without rendering a prediction", async () => {
    const unavailable = Object.assign(new Error("service unavailable"), {
      isAxiosError: true,
      response: {
        status: 503,
        data: {
          statusCode: 503,
          code: "INFERENCE_WEIGHTS_MISSING",
          message:
            "[infectious] model weights are missing: no checkpoints are staged.",
        },
      },
    });
    predictCxrMock.mockRejectedValue(unavailable);
    render(<CxrAnalysisPanel />);

    expect(screen.getByText(/not a clinical diagnosis/i)).toBeTruthy();
    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: "Analyze X-ray" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toMatch(
        /temporarily unavailable/i,
      );
    });
    expect(screen.getByRole("alert").textContent).toMatch(/degraded mode/i);
    expect(screen.queryByText("Predicted class")).toBeNull();
    expect(toastMock.fromError).toHaveBeenCalledWith(
      unavailable,
      "cxrAnalysisFailed",
      "The chest X-ray analysis failed. Please try again.",
    );
  });

  it("shows the unavailable message when no Grad-CAM was returned", async () => {
    predictCxrMock.mockResolvedValue(
      makePrediction({ gradcamPngBase64: null }),
    );
    render(<CxrAnalysisPanel />);

    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: "Analyze X-ray" }));

    await waitFor(() => {
      expect(
        screen.getByText("No Grad-CAM heatmap was generated for this analysis."),
      ).toBeTruthy();
    });
  });
});
