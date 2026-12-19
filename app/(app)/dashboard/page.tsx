import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCreatorSurveys } from "@/lib/queries";
import { DashboardSurveys } from "@/components/dashboard-surveys";

export const metadata: Metadata = {
  title: "Surveiku & Ekspor Data Bersih",
};

async function DashboardContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.profile) redirect("/onboarding");

  const surveys = getCreatorSurveys(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
            Surveiku & Ekspor Data
          </h1>
          <p className="mt-1 text-sm text-muted">
            Pantau keterisian kuota responden valid, hasil saringan anti-curang, dan unduh data
            numerik anonim siap masuk SPSS atau R.
          </p>
        </div>

        <Link
          href="/surveys/create"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
        >
          + Pasang Kuesioner Baru
        </Link>
      </div>

      <DashboardSurveys initialSurveys={surveys} />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Memuat daftar kuesioner penelitian Anda...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
