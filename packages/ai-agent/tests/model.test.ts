import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_MODEL_ID, getLunaModel } from "../src/model.js";

afterEach(() => vi.unstubAllEnvs());

describe("Luna model configuration", () => {
  it("requires a TokenHarbor API key", () => {
    vi.stubEnv("TOKENHARBOR_API_KEY", "");

    expect(() => getLunaModel()).toThrow("TOKENHARBOR_API_KEY is required");
  });

  it("uses DeepSeek V4.1 Flash by default", () => {
    vi.stubEnv("TOKENHARBOR_API_KEY", "test-token");
    vi.stubEnv("LUNA_AI_MODEL", "");

    expect(getLunaModel().modelId).toBe(DEFAULT_MODEL_ID);
    expect(DEFAULT_MODEL_ID).toBe("deepseek-v4.1-flash");
  });

  it("allows a TokenHarbor catalog model override", () => {
    vi.stubEnv("TOKENHARBOR_API_KEY", "test-token");
    vi.stubEnv("LUNA_AI_MODEL", "deepseek-v4-flash");

    expect(getLunaModel().modelId).toBe("deepseek-v4-flash");
  });
});
