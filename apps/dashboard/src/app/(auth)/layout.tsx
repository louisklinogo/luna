import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/workspace-auth";

function AuthLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <p role="status" className="text-sm text-muted-foreground">Loading account...</p>
    </main>
  );
}

async function RedirectSignedInUser({ children }: { children: ReactNode }) {
  if (await getCurrentSession()) redirect("/chat");
  return children;
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AuthLoading />}>
      <RedirectSignedInUser>
        <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-background p-6">
          <Link href="/" className="text-lg font-semibold text-foreground">Luna</Link>
          {children}
        </main>
      </RedirectSignedInUser>
    </Suspense>
  );
}
