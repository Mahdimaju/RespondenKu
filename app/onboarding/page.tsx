import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { OnboardingForm } from "@/components/onboarding-form";

export const metadata: Metadata = {
  title: "Lengkapi Profil Demografi",
};

async function OnboardingContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/onboarding");
  }
  if (user.profile) {
    redirect("/feed");
  }

  return (
    <div className="w-full max-w-2xl">
      <div className="mb-6">
        <span className="inline-block rounded-md bg-amber-bg px-2.5 py-1 text-xs font-semibold text-amber-fg">
          Langkah Wajib 1x • Silent Pre-Screening
        </span>
        <h1 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">
          Halo {user.name}, lengkapi profil demografi Anda
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Data ini dipakai sistem untuk mencocokkan kuesioner di feed secara otomatis dan tidak
          pernah ditampilkan bersama nama maupun email Anda kepada peneliti.
        </p>
      </div>

      <OnboardingForm mode="onboarding" />
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <BrandMark href="/" />
          <ThemeToggle />
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-4xl flex-1 justify-center px-4 py-8 sm:px-6 sm:py-12"
      >
        <Suspense
          fallback={
            <div className="w-full max-w-2xl rounded-xl border border-border bg-surface p-6 text-sm text-muted">
              Memeriksa status profil akun Anda...
            </div>
          }
        >
          <OnboardingContent />
        </Suspense>
      </main>
    </div>
  );
}
