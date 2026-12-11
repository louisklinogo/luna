"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/workspace-fields";
import { authClient } from "@/lib/auth-client";
import { safeAuthReturnTo } from "@/lib/auth-return-to";

const emailSchema = z.string().trim().email();
const otpSchema = z.string().regex(/^\d{6}$/);
const signUpSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
});

export function AuthForm({
  mode,
  googleEnabled = false,
  callbackURL: callbackURLInput,
}: {
  mode: "signin" | "signup";
  googleEnabled?: boolean;
  callbackURL?: string;
}) {
  const router = useRouter();
  const callbackURL = safeAuthReturnTo(callbackURLInput);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState<"email" | "verify">("email");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const signup = mode === "signup";

  async function sendCode(targetEmail: string) {
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: targetEmail,
        type: "sign-in",
      });
      if (result.error) {
        setError("We couldn't send a sign-in code. Check the email address and try again.");
        return;
      }
      setStep("verify");
    } catch {
      setError("We couldn't send a sign-in code. Try again in a moment.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitEmail(formData: FormData) {
    setError(null);

    let parsedEmail: string;
    let parsedName = "";
    if (signup) {
      const parsed = signUpSchema.safeParse({
        name: formData.get("name"),
        email: formData.get("email"),
      });
      if (!parsed.success) {
        setError("Enter your name and a valid email address.");
        return;
      }
      parsedEmail = parsed.data.email;
      parsedName = parsed.data.name;
    } else {
      const parsed = emailSchema.safeParse(formData.get("email"));
      if (!parsed.success) {
        setError("Enter a valid email address.");
        return;
      }
      parsedEmail = parsed.data;
    }

    setEmail(parsedEmail);
    setName(parsedName);
    await sendCode(parsedEmail);
  }

  async function verifyCode(formData: FormData) {
    setError(null);
    const parsedOtp = otpSchema.safeParse(formData.get("otp"));
    if (!parsedOtp.success) {
      setError("Enter the six-digit code from your email.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authClient.signIn.emailOtp({
        email,
        otp: parsedOtp.data,
        name: name || email.split("@")[0] || "Luna user",
      });
      if (result.error) {
        setError("That code is invalid or expired. Request a new code and try again.");
        return;
      }

      router.replace(callbackURL);
      router.refresh();
    } catch {
      setError("We couldn't verify that code. Try again in a moment.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function continueWithGoogle() {
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
          callbackURL,
      });
      if (result.error) setError("We couldn't sign in with Google. Try the email code instead.");
    } catch {
      setError("We couldn't reach Google sign-in. Try the email code instead.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function returnToEmailStep() {
    setError(null);
    setStep("email");
  }

  const verifying = step === "verify";
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle><h1>{verifying ? "Check your inbox" : signup ? "Create your Luna account" : "Sign in to Luna"}</h1></CardTitle>
        <CardDescription>
          {verifying ? `Enter the six-digit code we sent to ${email}.`
            : signup ? (callbackURL.startsWith("/invite/") ? "Create an account to accept your workspace invitation." : "Create an account to set up your business workspace.")
            : (googleEnabled ? "Use Google or sign in with an email code." : "Sign in with a code sent to your email.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {googleEnabled && !verifying && (
          <>
            <Button variant="outline" disabled={isSubmitting} onClick={() => void continueWithGoogle()}>Continue with Google</Button>
            <Separator />
          </>
        )}
        <form onSubmit={(event) => {
          event.preventDefault();
          if (isSubmitting) return;
          const data = new FormData(event.currentTarget);
          void (verifying ? verifyCode(data) : submitEmail(data));
        }}>
          <FieldGroup>
            {verifying ? (
              <Input name="otp" label="Sign-in code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
            ) : (
              <>
                {signup && <Input name="name" label="Full name" autoComplete="name" defaultValue={name} maxLength={120} required />}
                <Input name="email" label="Email" type="email" autoComplete="email" defaultValue={email} required />
              </>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={isSubmitting}>
              {verifying ? (isSubmitting ? "Checking code…" : "Verify code") : (isSubmitting ? "Sending code…" : "Send sign-in code")}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        {verifying ? (
          <>
            <Button variant="outline" size="sm" disabled={isSubmitting} onClick={returnToEmailStep}>Change email</Button>
            <Button variant="ghost" size="sm" disabled={isSubmitting} onClick={() => void sendCode(email)}>Resend code</Button>
          </>
        ) : (
          <Link className="text-sm text-primary underline-offset-4 hover:underline"
            href={`${signup ? "/sign-in" : "/sign-up"}?callbackURL=${encodeURIComponent(callbackURL)}`}>
            {signup ? "Already have an account? Sign in" : "New to Luna? Create an account"}
          </Link>
        )}
      </CardFooter>
    </Card>
  );
}
