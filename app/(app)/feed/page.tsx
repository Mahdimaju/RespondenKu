import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getMatchedFeedForUser } from "@/lib/queries";
import { FeedList } from "@/components/feed-list";

export const metadata: Metadata = {
  title: "Feed Kuesioner Cocok Untukmu",
};

async function FeedContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.profile) redirect("/onboarding");

  const matched = getMatchedFeedForUser({
    userId: user.id,
    trustScore: user.trustScore,
    profile: user.profile,
  });

  const trustStatus =
    user.trustScore >= 80
      ? "Sangat Baik"
      : user.trustScore >= 60
        ? "Cukup Baik"
        : user.trustScore >= 30
          ? "Dibatasi Poin Rendah"
          : "Ditangguhkan";

  const remainingForSeedBonus = Math.max(0, 3 - user.completedValidCount);

  return (
    <div className="space-y-6">
      <section
        aria-label="Ringkasan reputasi dan bonus responden"
        className="flex flex-col justify-between gap-4 rounded-xl border border-border-strong bg-surface p-4 sm:flex-row sm:items-center sm:p-5"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                user.trustScore >= 80
                  ? "bg-emerald-bg text-emerald-fg"
                  : user.trustScore >= 60
                    ? "bg-amber-bg text-amber-fg"
                    : "bg-rose-bg text-rose-fg"
              }`}
            >
              Trust Score: {user.trustScore}/100 ({trustStatus})
            </span>

            {!user.seedBonusClaimed && (
              <span className="rounded-md bg-amber-bg px-2.5 py-0.5 text-xs font-semibold text-amber-fg tabular-nums">
                Bonus Beta +50 Poin: {remainingForSeedBonus} survei valid lagi
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            Daftar di bawah telah disaring otomatis sesuai profil demografi Anda tanpa membocorkan
            kriteria rahasia peneliti.
          </p>
        </div>

        <Link
          href="/surveys/create"
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted"
        >
          + Pasang Kuesioner Sendiri
        </Link>
      </section>

      <div>
        <div className="mb-3 flex items-baseline justify-between">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            Kuesioner Cocok Untukmu ({matched.length})
          </h1>
        </div>
        <FeedList initialItems={matched} />
      </div>
    </div>
  );
}

export default function FeedPage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Mencocokkan kuesioner aktif dengan profil demografi Anda...
        </div>
      }
    >
      <FeedContent />
    </Suspense>
  );
}
