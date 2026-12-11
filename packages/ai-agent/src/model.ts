import { createAnthropic } from "@ai-sdk/anthropic";

export const DEFAULT_MODEL_ID = "deepseek-v4.1-flash";
const TOKENHARBOR_BASE_URL = "https://tokenharbor.ai/v1";

export function getLunaModel() {
  const apiKey = process.env.TOKENHARBOR_API_KEY;
  if (!apiKey) {
    throw new Error("TOKENHARBOR_API_KEY is required to run the Luna AI agent");
  }

  const tokenharbor = createAnthropic({ apiKey, baseURL: TOKENHARBOR_BASE_URL });
  return tokenharbor(process.env.LUNA_AI_MODEL || DEFAULT_MODEL_ID);
}
