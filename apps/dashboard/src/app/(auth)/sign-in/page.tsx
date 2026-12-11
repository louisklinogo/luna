import { connection } from "next/server";
import { AuthForm } from "@/components/auth/auth-form";

export const instant = false;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackURL?: string | string[] }>;
}) {
  await connection();
  const query = await searchParams;
  const callbackURL = Array.isArray(query.callbackURL) ? query.callbackURL[0] : query.callbackURL;
  const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  return <AuthForm mode="signin" googleEnabled={googleEnabled} callbackURL={callbackURL} />;
}
