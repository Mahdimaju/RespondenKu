"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { FeedSurveyCard } from "@/lib/queries";

export function FeedList({ initialItems }: { initialItems: FeedSurveyCard[] }) {
  const [modeFilter, setModeFilter] = useState<"ALL" | "NATIVE" | "GOOGLE_FORM">("ALL");
  const [sortBy, setSortBy] = useState<"POINTS" | "FASTEST">("POINTS");

  const visibleItems = useMemo(() => {
    const filtered = initialItems.filter((item) => {
      if (modeFilter === "ALL") return true;
      return item.mode === modeFilter;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "FASTEST") {
        return a.questionCount - b.questionCount || b.pointsReward - a.pointsReward;
      }
      return b.pointsReward - a.pointsReward;
    });
  }, [initialItems, modeFilter, sortBy]);

  if (initialItems.length === 0) {
    return (
      <div className="rounded-xl border border-border-strong bg-surface p-6 text-center sm:p-8">
        <h2 className="text-lg font-bold text-foreground">
          Belum ada kuesioner baru yang membutuhkan profil demografi Anda
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Semua survei aktif yang cocok dengan usia, domisili, dan kebiasaan digital Anda sudah
          selesai diisi, atau peneliti baru belum menargetkan segmen Anda hari ini.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/surveys/create"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
          >
            Pasang Kuesioner Anda Sendiri
          </Link>
          <Link
            href="/profile"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-strong bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
          >
            Periksa Tag Kebiasaan Digital
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface p-3.5 sm:flex-row sm:items-center">
        <div role="group" aria-label="Filter mode kuesioner" className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "ALL", label: `Semua (${initialItems.length})` },
              {
                id: "NATIVE",
                label: `Native (${initialItems.filter((i) => i.mode === "NATIVE").length})`,
              },
              {
                id: "GOOGLE_FORM",
                label: `Google Form (${initialItems.filter((i) => i.mode === "GOOGLE_FORM").length})`,
              },
            ] as const
          ).map((btn) => {
            const active = modeFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                aria-pressed={active}
                onClick={() => setModeFilter(btn.id)}
                className={`min-h-11 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary text-primary-fg"
                    : "border border-border-strong bg-background text-foreground hover:bg-surface-muted"
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="feed-sort" className="text-xs font-medium text-muted">
            Urutkan:
          </label>
          <select
            id="feed-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "POINTS" | "FASTEST")}
            className="min-h-11 rounded-lg border border-border-strong bg-background px-3 text-xs font-semibold text-foreground"
          >
            <option value="POINTS">Hadiah Poin Tertinggi</option>
            <option value="FASTEST">Waktu Tercepat</option>
          </select>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-center">
          <p className="text-sm font-semibold text-foreground">
            Tidak ada kuesioner untuk filter mode yang dipilih.
          </p>
          <button
            type="button"
            onClick={() => setModeFilter("ALL")}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg border border-border-strong bg-background px-4 text-xs font-semibold text-foreground hover:bg-surface-muted"
          >
            Tampilkan Semua Mode
          </button>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleItems.map((survey) => {
            const isHighReward = survey.pointsReward >= 15;
            const remaining = Math.max(0, survey.targetRespondents - survey.currentRespondents);
            const pct = Math.min(
              100,
              Math.round((survey.currentRespondents / survey.targetRespondents) * 100)
            );

            return (
              <li
                key={survey.id}
                className={`flex flex-col justify-between rounded-xl border bg-surface p-5 transition-colors ${
                  isHighReward
                    ? "border-primary/60 lg:col-span-2"
                    : "border-border-strong"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                        survey.mode === "NATIVE"
                          ? "bg-emerald-bg text-emerald-fg"
                          : "bg-surface-muted text-foreground"
                      }`}
                    >
                      {survey.mode === "NATIVE" ? "Native Terverifikasi" : "Tautan Google Form"}
                    </span>

                    <span className="inline-flex items-center rounded-md bg-amber-bg px-3 py-1 text-xs font-bold text-amber-fg tabular-nums">
                      +{survey.pointsReward} Poin
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-bold leading-snug text-foreground sm:text-lg">
                    {survey.title}
                  </h2>

                  {survey.description && (
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      {survey.description}
                    </p>
                  )}

                  <dl className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-muted tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <dt className="sr-only">Estimasi waktu</dt>
                      <dd>Estimasi ~{survey.estimatedMinutes} menit</dd>
                    </div>
                    <span aria-hidden="true">•</span>
                    <div className="flex items-center gap-1.5">
                      <dt className="sr-only">Jumlah pertanyaan</dt>
                      <dd>{survey.questionCount} Pertanyaan</dd>
                    </div>
                    <span aria-hidden="true">•</span>
                    <div>
                      <dt className="sr-only">Sisa kuota</dt>
                      <dd>Sisa {remaining} slot</dd>
                    </div>
                  </dl>

                  <div className="mt-3">
                    <div
                      role="progressbar"
                      aria-label={`Kuota terisi ${pct} persen`}
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
                    >
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  {survey.restrictedByTrustScore ? (
                    <p className="rounded-lg bg-rose-bg px-3 py-2.5 text-xs font-medium text-rose-fg">
                      Terkunci sementara: Trust Score di bawah 60 hanya dapat mengakses kuesioner
                      maksimal 12 poin.
                    </p>
                  ) : (
                    <Link
                      href={`/surveys/${survey.id}/take`}
                      className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors duration-150 ${
                        isHighReward
                          ? "bg-primary text-primary-fg hover:bg-primary-hover"
                          : "border border-primary bg-primary-soft text-primary-text hover:bg-primary hover:text-primary-fg"
                      }`}
                    >
                      <span>Isi Kuesioner</span>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M5 12h14M13 5l7 7-7 7" />
                      </svg>
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
