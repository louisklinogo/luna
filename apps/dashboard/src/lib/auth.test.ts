import { afterEach, expect, it, vi } from "vitest";

vi.mock("@better-auth/drizzle-adapter", () => ({ drizzleAdapter: () => ({}) }));
vi.mock("better-auth", () => ({ betterAuth: (options: unknown) => options }));
vi.mock("better-auth/plugins", () => ({ emailOTP: (options: unknown) => ({ options }) }));
vi.mock("@luna/database", () => ({
  accounts: {},
  sessions: {},
  users: {},
  verifications: {},
  getDatabase: () => ({}),
}));

import { createAuth } from "./auth";

afterEach(() => vi.unstubAllEnvs());

it("uses hashed email codes and allows verified providers to link legacy users", () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");
  vi.stubEnv("GOOGLE_CLIENT_ID", "google-client-id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-client-secret");

  const auth = createAuth() as unknown as {
    account: { accountLinking: { requireLocalEmailVerified: boolean } };
    plugins: Array<{ options: Record<string, unknown> }>;
    socialProviders: { google: { requireEmailVerification?: boolean } };
  };
  const emailOtp = auth.plugins[0].options;

  expect(auth.account.accountLinking.requireLocalEmailVerified).toBe(false);
  expect(auth.socialProviders.google.requireEmailVerification).toBe(false);
  expect(emailOtp).toMatchObject({
    otpLength: 6,
    expiresIn: 300,
    allowedAttempts: 3,
    storeOTP: "hashed",
  });
});
