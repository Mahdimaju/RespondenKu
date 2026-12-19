import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getSurveyForTake } from "@/lib/queries";
import { SurveyTaker } from "@/components/survey-taker";

export const metadata: Metadata = {
  title: "Mode Fokus Pengisian Kuesioner",
};

async function TakeSurveyContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    const { id } = await params;
    redirect(`/login?next=/surveys/${id}/take`);
  }
  if (!user.profile) {
    redirect("/onboarding");
  }

  const { id } = await params;
  const survey = getSurveyForTake(id);
  if (!survey) {
    notFound();
  }

  if (survey.creatorId === user.id) {
    return (
      <main id="main-content" className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-xl border border-border-strong bg-surface p-6">
          <h1 className="text-xl font-bold text-foreground">
            Ini adalah kuesioner milik Anda sendiri
          </h1>
          <p className="mt-2 text-sm text-muted">
            Aturan Anti-Sybil melarang peneliti mengisi survei buatannya sendiri. Pantau progres
            responden dan unduh hasil data dari halaman Surveiku.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg"
          >
            Buka Surveiku & Ekspor Data
          </Link>
        </div>
      </main>
    );
  }

  return (
    <SurveyTaker
      survey={{
        id: survey.id,
        title: survey.title,
        description: survey.description,
        mode: survey.mode,
        externalUrl: survey.externalUrl,
        questionCount: survey.questionCount,
        minDurationSeconds: survey.minDurationSeconds,
        pointsReward: survey.pointsReward,
        questions: survey.questions.map((q) => ({
          id: q.id,
          orderIndex: q.orderIndex,
          type: q.type,
          text: q.text,
          options: q.options,
        })),
        isDemoGoogleForm: survey.id === "srv_demo_gform",
      }}
    />
  );
}

export default function TakeSurveyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div role="status" className="flex min-h-screen items-center justify-center bg-background p-6 text-sm text-muted">
          Membuka mode fokus kuesioner...
        </div>
      }
    >
      <TakeSurveyContent params={params} />
    </Suspense>
  );
}
