import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isProfileLocked } from "@/lib/domain";
import { OnboardingForm } from "@/components/onboarding-form";
import { LogoutButton } from "@/components/logout-button";

export const metadata: Metadata = {
  title: "Profil Demografi & Trust Score",
};

async function ProfileContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.profile) redirect("/onboarding");

  const locked = isProfileLocked(user.profile.lockedUntil);
  const trustLabel =
    user.trustScore >= 80
      ? "Sangat Baik (Akses Penuh)"
      : user.trustScore >= 60
        ? "Waspada (Tetap Teliti Membaca)"
        : user.trustScore >= 30
          ? "Dibatasi (Hanya Survei <= 12 Poin)"
          : "Ditangguhkan Sementara (Cooldown 7 Hari)";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
            Profil Demografi & Reputasi
          </h1>
          <p className="mt-1 text-sm text-muted">
            {user.name} • {user.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <LogoutButton />
        </div>
      </div>

      <section
        aria-labelledby="trust-heading"
        className="grid grid-cols-1 gap-4 rounded-xl border border-border-strong bg-surface p-5 sm:grid-cols-3"
      >
        <div className="sm:col-span-2">
          <h2 id="trust-heading" className="text-base font-bold text-foreground">
            Trust Score Responden
          </h2>
          <p className="mt-1 text-xs text-muted">
            Skor reputasi melindungi peneliti dari pengisian asal klik. Respons valid menambah +1
            (maksimal 100), sedangkan kegagalan speeding atau attention check mengurangi 10 poin.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-md px-2.5 py-1 font-bold ${
                user.trustScore >= 80
                  ? "bg-emerald-bg text-emerald-fg"
                  : user.trustScore >= 60
                    ? "bg-amber-bg text-amber-fg"
                    : "bg-rose-bg text-rose-fg"
              }`}
            >
              Status: {trustLabel}
            </span>
            <span className="rounded-md bg-surface-muted px-2.5 py-1 font-semibold text-foreground tabular-nums">
              Respons Valid Selesai: {user.completedValidCount}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-start justify-center rounded-lg border border-border bg-surface-muted p-4 sm:items-end">
          <span className="text-xs font-medium text-muted">Skor Saat Ini</span>
          <span className="mt-0.5 text-3xl font-bold text-foreground tabular-nums">
            {user.trustScore}
            <span className="text-base font-normal text-muted">/100</span>
          </span>
        </div>
      </section>

      <section aria-labelledby="demographics-heading">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="demographics-heading" className="text-lg font-bold text-foreground">
            Atribut Pencocokan Responden (Silent Pre-Screening)
          </h2>
          <Link href="/wallet" className="text-xs font-semibold text-primary-text hover:underline">
            Lihat Riwayat Poin & Dompet
          </Link>
        </div>
        <OnboardingForm existingProfile={user.profile} isLocked={locked} mode="profile" />
      </section>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Memuat profil demografi dan skor reputasi...
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
