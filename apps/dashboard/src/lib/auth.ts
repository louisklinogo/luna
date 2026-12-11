import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { Resend } from "resend";
import {
  accounts,
  getDatabase,
  sessions,
  users,
  verifications,
} from "@luna/database";

type OtpType = "sign-in" | "email-verification" | "forget-password" | "change-email";

const otpCopy: Record<OtpType, { subject: string; title: string; instruction: string }> = {
  "sign-in": {
    subject: "Your Luna sign-in code",
    title: "Sign in to Luna",
    instruction: "Use this one-time code to sign in to your Luna account.",
  },
  "email-verification": {
    subject: "Verify your Luna email",
    title: "Verify your email",
    instruction: "Use this one-time code to verify your email address for Luna.",
  },
  "forget-password": {
    subject: "Your Luna account code",
    title: "Confirm your Luna account",
    instruction: "Use this one-time code to continue with your Luna account.",
  },
  "change-email": {
    subject: "Verify your new Luna email",
    title: "Verify your new email",
    instruction: "Use this one-time code to verify your new email address for Luna.",
  },
};

async function sendVerificationOtp({ email, otp, type }: { email: string; otp: string; type: OtpType }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.AUTH_EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error("Email sign-in requires RESEND_API_KEY and AUTH_EMAIL_FROM");
  }

  const copy = otpCopy[type];
  const { error } = await new Resend(apiKey).emails.send({
    from,
    to: [email],
    subject: copy.subject,
    text: `${copy.instruction}\n\nYour code is ${otp}. It expires in 5 minutes. Do not share this code.`,
    html: [
      "<!doctype html>",
      '<html lang="en"><body style="margin:0;padding:32px;font-family:Arial,sans-serif;color:#202020">',
      `<h1 style="font-size:22px">${copy.title}</h1>`,
      `<p>${copy.instruction}</p>`,
      `<p style="font-size:28px;font-weight:700;letter-spacing:6px">${otp}</p>`,
      "<p>This code expires in 5 minutes. Do not share it with anyone.</p>",
      "</body></html>",
    ].join(""),
  });

  if (error) throw new Error("Resend could not deliver a Luna authentication email");
}

function buildAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not configured");

  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const googleProvider = googleClientId && googleClientSecret
    ? {
        google: {
          clientId: googleClientId,
          clientSecret: googleClientSecret,
          prompt: "select_account" as const,
          requireEmailVerification: false,
        },
      }
    : undefined;

  return betterAuth({
    database: drizzleAdapter(getDatabase(), {
      provider: "pg",
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
      },
    }),
    secret,
    baseURL: process.env.BETTER_AUTH_URL,
    account: {
      // Let a verified provider email link legacy accounts created before email verification.
      accountLinking: { requireLocalEmailVerified: false },
    },
    ...(googleProvider ? { socialProviders: googleProvider } : {}),
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 5 * 60,
        allowedAttempts: 3,
        storeOTP: "hashed",
        sendVerificationOTP: sendVerificationOtp,
      }),
    ],
  });
}

type AuthInstance = ReturnType<typeof buildAuth>;
let authInstance: AuthInstance | undefined;

export function createAuth(): AuthInstance {
  return authInstance ??= buildAuth();
}
