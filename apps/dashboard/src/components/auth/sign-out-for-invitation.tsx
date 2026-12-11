"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/workspace-button";
import { authClient } from "@/lib/auth-client";

export function SignOutForInvitation() {
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <Button variant="secondary" className="mt-6 w-full" onClick={() => void signOut()}>
      Sign out
    </Button>
  );
}
