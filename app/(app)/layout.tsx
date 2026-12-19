import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.profile) {
    redirect("/onboarding");
  }

  return (
    <AppShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        pointsBalance: user.pointsBalance,
        trustScore: user.trustScore,
      }}
    >
      {children}
    </AppShell>
  );
}

function ShellFallback() {
  return (
    <div
      role="status"
      className="flex min-h-screen items-center justify-center bg-background p-6 text-sm text-muted"
    >
      Memuat ruang kerja RespondenKu...
    </div>
  );
}

export default function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
