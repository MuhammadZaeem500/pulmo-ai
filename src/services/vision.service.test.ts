import { beforeEach, describe, expect, it, vi } from "vitest";

const postMock = vi.fn();
const getMock = vi.fn();

vi.mock("@/services/api", () => ({
  default: {
    post: (...args: unknown[]) => postMock(...args),
    get: (...args: unknown[]) => getMock(...args),
  },
}));

import visionService from "@/services/vision.service";

describe("visionService", () => {
  beforeEach(() => {
    postMock.mockReset();
    getMock.mockReset();
  });

  it("posts the image and options as multipart form data", async () => {
    postMock.mockResolvedValue({ data: { analysisId: "analysis-1" } });
    const file = new File(["xray"], "cxr.png", { type: "image/png" });

    const result = await visionService.predictCxr("infectious", file, {
      includeGradcam: false,
      patientId: "patient-1",
    });

    expect(result).toEqual({ analysisId: "analysis-1" });
    expect(postMock).toHaveBeenCalledTimes(1);
    const [url, body, config] = postMock.mock.calls[0];
    expect(url).toBe("/vision/predict/infectious");
    expect(body).toBeInstanceOf(FormData);
    const form = body as FormData;
    expect(form.get("include_gradcam")).toBe("false");
    expect(form.get("patientId")).toBe("patient-1");
    expect((form.get("file") as File).name).toBe("cxr.png");
    expect((config as { timeout: number }).timeout).toBe(120_000);
  });

  it("fetches Grad-CAM images as blobs", async () => {
    const blob = new Blob(["png"], { type: "image/png" });
    getMock.mockResolvedValue({ data: blob });

    const result = await visionService.getGradcamBlob("analysis-1");
    expect(result).toBe(blob);
    expect(getMock).toHaveBeenCalledWith("/vision/analyses/analysis-1/gradcam", {
      responseType: "blob",
    });
  });
});
