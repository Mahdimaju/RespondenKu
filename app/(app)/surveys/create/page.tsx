import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SurveyBuilder } from "@/components/survey-builder";

export const metadata: Metadata = {
  title: "Buat Kuesioner & Hitung Escrow",
};

async function CreateSurveyContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.profile) redirect("/onboarding");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
          Pasang Kuesioner Penelitian
        </h1>
        <p className="mt-1 text-sm text-muted">
          Susun pernyataan Likert dengan cepat lewat fitur Tempel Massal, pilih target demografi
          rahasia, dan kunci poin ke rekening escrow survei.
        </p>
      </div>

      <SurveyBuilder currentBalance={user.pointsBalance} />
    </div>
  );
}

export default function CreateSurveyPage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Menyiapkan pembuat kuesioner...
        </div>
      }
    >
      <CreateSurveyContent />
    </Suspense>
  );
}
