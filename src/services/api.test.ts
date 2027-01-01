import { afterEach, describe, expect, it, vi } from "vitest";

describe("shared API client configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("uses NEXT_PUBLIC_API_URL and trims trailing slashes", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://pulmo-ai-backend.onrender.com/");
    vi.resetModules();

    const { default: api } = await import("@/services/api");
    expect(api.defaults.baseURL).toBe("https://pulmo-ai-backend.onrender.com");
  });

  it("falls back to localhost when NEXT_PUBLIC_API_URL is unset or blank", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "   ");
    vi.resetModules();

    const { default: api } = await import("@/services/api");
    expect(api.defaults.baseURL).toBe("http://localhost:3000");
  });
});
