"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import type { QuestionType, SurveyMode, ValidationStatus } from "@/lib/domain";

interface PublicQuestion {
  id: string;
  orderIndex: number;
  type: QuestionType;
  text: string;
  options: string[] | null;
}

interface PublicAttentionCheck {
  id: string;
  insertAfterIndex: number;
  scale: 5 | 7;
  text: string;
}

type MergedItem =
  | {
      kind: "QUESTION";
      id: string;
      type: QuestionType;
      text: string;
      options: string[] | null;
    }
  | {
      kind: "ATTENTION";
      id: string;
      type: "LIKERT_5" | "LIKERT_7";
      text: string;
      options: null;
    };

interface SubmissionOutcome {
  status: ValidationStatus;
  reason: string;
  durationSeconds: number;
  minSeconds: number;
  pointsAwarded: number;
  seedBonusAwarded: number;
  trustScore: number;
  trustDelta: number;
  quotaJustFilled: boolean;
}

const ITEMS_PER_PAGE = 4;

export function SurveyTaker({
  survey,
}: {
  survey: {
    id: string;
    title: string;
    description: string;
    mode: SurveyMode;
    externalUrl: string | null;
    questionCount: number;
    minDurationSeconds: number;
    pointsReward: number;
    questions: PublicQuestion[];
    isDemoGoogleForm: boolean;
  };
}) {
  const router = useRouter();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [attentionChecks, setAttentionChecks] = useState<PublicAttentionCheck[]>([]);
  const [isStarting, setIsStarting] = useState(survey.mode === "NATIVE");
  const [startError, setStartError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, string | number | string[]>>({});
  const [completionCode, setCompletionCode] = useState("");
  const [pageIndex, setPageIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<SubmissionOutcome | null>(null);
  const errorAlertRef = useRef<HTMLDivElement>(null);

  const requestStartSession = useCallback(async () => {
    const res = await fetch(`/api/surveys/${survey.id}/start`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Gagal memulai sesi pengisian kuesioner.");
    }
    return data as {
      sessionId: string;
      startedAt: string;
      attentionChecks?: PublicAttentionCheck[];
    };
  }, [survey.id]);

  const startSession = useCallback(async () => {
    setIsStarting(true);
    setStartError(null);
    try {
      const data = await requestStartSession();
      setSessionId(data.sessionId);
      setStartedAt(data.startedAt);
      setAttentionChecks(Array.isArray(data.attentionChecks) ? data.attentionChecks : []);
      return true;
    } catch (err) {
      setStartError(
        err instanceof Error ? err.message : "Koneksi terputus saat memulai sesi kuesioner."
      );
      return false;
    } finally {
      setIsStarting(false);
    }
  }, [requestStartSession]);

  useEffect(() => {
    if (survey.mode !== "NATIVE") return;
    let cancelled = false;
    requestStartSession()
      .then((data) => {
        if (cancelled) return;
        setSessionId(data.sessionId);
        setStartedAt(data.startedAt);
        setAttentionChecks(Array.isArray(data.attentionChecks) ? data.attentionChecks : []);
      })
      .catch((err) => {
        if (cancelled) return;
        setStartError(
          err instanceof Error ? err.message : "Koneksi terputus saat memulai sesi kuesioner."
        );
      })
      .finally(() => {
        if (!cancelled) setIsStarting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [survey.mode, requestStartSession]);

  useEffect(() => {
    if (!startedAt || outcome) return;
    const updateElapsed = () => {
      const diff = Math.max(0, Math.floor((Date.now() - Date.parse(startedAt)) / 1000));
      setElapsedSec(diff);
    };
    updateElapsed();
    const id = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(id);
  }, [startedAt, outcome]);

  const mergedItems: MergedItem[] = useMemo(() => {
    if (survey.mode !== "NATIVE") return [];
    const list: MergedItem[] = [];
    survey.questions.forEach((q, idx) => {
      list.push({
        kind: "QUESTION",
        id: q.id,
        type: q.type,
        text: q.text,
        options: q.options,
      });
      for (const chk of attentionChecks) {
        if (chk.insertAfterIndex === idx) {
          list.push({
            kind: "ATTENTION",
            id: chk.id,
            type: chk.scale === 7 ? "LIKERT_7" : "LIKERT_5",
            text: chk.text,
            options: null,
          });
        }
      }
    });
    return list;
  }, [survey.mode, survey.questions, attentionChecks]);

  const totalItems = survey.mode === "NATIVE" ? mergedItems.length : 1;
  const totalPages = Math.max(1, Math.ceil(mergedItems.length / ITEMS_PER_PAGE));
  const currentSlice = mergedItems.slice(
    pageIndex * ITEMS_PER_PAGE,
    (pageIndex + 1) * ITEMS_PER_PAGE
  );

  const answeredCount = useMemo(() => {
    if (survey.mode === "GOOGLE_FORM") {
      return completionCode.trim().length > 0 ? 1 : 0;
    }
    return mergedItems.filter((item) => {
      const val = answers[item.id];
      if (val == null) return false;
      if (typeof val === "string") return val.trim().length > 0;
      if (Array.isArray(val)) return val.length > 0;
      return true;
    }).length;
  }, [survey.mode, mergedItems, answers, completionCode]);

  const progressPct = totalItems > 0 ? Math.round((answeredCount / totalItems) * 100) : 0;

  function setAnswer(itemId: string, value: string | number | string[]) {
    setAnswers((prev) => ({ ...prev, [itemId]: value }));
    setSubmitError(null);
  }

  function toggleCheckboxAnswer(itemId: string, option: string) {
    const current = Array.isArray(answers[itemId]) ? (answers[itemId] as string[]) : [];
    const next = current.includes(option)
      ? current.filter((o) => o !== option)
      : [...current, option];
    setAnswer(itemId, next);
  }

  function validateCurrentPage(): boolean {
    for (let i = 0; i < currentSlice.length; i += 1) {
      const item = currentSlice[i];
      const globalNum = pageIndex * ITEMS_PER_PAGE + i + 1;
      const val = answers[item.id];
      const missing =
        val == null ||
        (typeof val === "string" && val.trim() === "") ||
        (Array.isArray(val) && val.length === 0);
      if (missing) {
        setSubmitError(`Silakan jawab butir nomor ${globalNum} sebelum melanjutkan.`);
        requestAnimationFrame(() => errorAlertRef.current?.focus());
        return false;
      }
    }
    return true;
  }

  async function handleNextPage() {
    if (!validateCurrentPage()) return;
    setSubmitError(null);
    setPageIndex((p) => Math.min(totalPages - 1, p + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleOpenGoogleForm() {
    if (!sessionId) {
      await startSession();
    }
    if (survey.externalUrl) {
      window.open(survey.externalUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (survey.mode === "NATIVE" && !validateCurrentPage()) {
      return;
    }
    if (survey.mode === "GOOGLE_FORM") {
      if (!sessionId) {
        setSubmitError("Klik tombol Buka Google Form terlebih dahulu untuk memulai sesi waktu.");
        requestAnimationFrame(() => errorAlertRef.current?.focus());
        return;
      }
      if (!completionCode.trim()) {
        setSubmitError("Masukkan Completion Code dari halaman penutup Google Form.");
        requestAnimationFrame(() => errorAlertRef.current?.focus());
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/surveys/${survey.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          answers,
          completionCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Gagal mengirim jawaban kuesioner.");
        requestAnimationFrame(() => errorAlertRef.current?.focus());
        return;
      }

      setOutcome(data.result);
      router.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Koneksi terputus saat mengirim jawaban. Jawaban Anda masih tersimpan di layar.");
      requestAnimationFrame(() => errorAlertRef.current?.focus());
    } finally {
      setIsSubmitting(false);
    }
  }

  if (outcome) {
    const isValid = outcome.status === "VALID";
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <div
          className={`rounded-xl border p-6 ${
            isValid
              ? "border-emerald-fg/40 bg-surface"
              : "border-rose-fg/40 bg-surface"
          }`}
        >
          <span
            className={`inline-block rounded-md px-3 py-1 text-xs font-bold ${
              isValid ? "bg-emerald-bg text-emerald-fg" : "bg-rose-bg text-rose-fg"
            }`}
          >
            {isValid ? "VALID • POIN DICAIRKAN" : `DITOLAK • ${outcome.status}`}
          </span>

          <h1 className="mt-3 text-2xl font-bold text-foreground">
            {isValid
              ? `Selamat, Anda menerima +${outcome.pointsAwarded} Poin!`
              : "Respons belum memenuhi standar kualitas"}
          </h1>
          <p className="mt-2 text-sm text-muted">{outcome.reason}</p>

          {outcome.seedBonusAwarded > 0 && (
            <div className="mt-4 rounded-lg border border-amber-fg/30 bg-amber-bg p-3.5 text-xs font-semibold text-amber-fg">
              Bonus Seed Beta Terbuka: Anda mendapat tambahan +{outcome.seedBonusAwarded} Poin
              karena telah menyelesaikan 3 kuesioner valid!
            </div>
          )}

          <dl className="mt-5 grid grid-cols-3 gap-3 rounded-lg border border-border bg-surface-muted p-4 text-center">
            <div>
              <dt className="text-xs text-muted">Durasi Baca</dt>
              <dd className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                {outcome.durationSeconds} dtk
              </dd>
              <dd className="text-[11px] text-muted tabular-nums">
                (Min. {outcome.minSeconds} dtk)
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Poin Masuk</dt>
              <dd className="mt-0.5 text-base font-bold text-amber-fg tabular-nums">
                +{outcome.pointsAwarded + outcome.seedBonusAwarded}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Trust Score</dt>
              <dd className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                {outcome.trustScore}/100
              </dd>
              <dd className="text-[11px] text-muted tabular-nums">
                ({outcome.trustDelta >= 0 ? `+${outcome.trustDelta}` : outcome.trustDelta})
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/feed"
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
            >
              Kembali ke Feed Kuesioner
            </Link>
            <Link
              href="/wallet"
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border-strong bg-background px-4 text-sm font-semibold text-foreground hover:bg-surface-muted"
            >
              Cek Mutasi Dompet
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Distraction-free Focus Header (no bottom nav) */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface">
        <div className="mx-auto max-w-2xl px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/feed"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border-strong bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
              <span>Batal</span>
            </Link>

            <div className="text-center">
              <p className="text-xs font-bold text-foreground tabular-nums">
                Progres: {progressPct}% ({answeredCount}/{totalItems})
              </p>
              {startedAt && (
                <p className="text-[11px] text-muted tabular-nums">
                  Waktu berjalan: {elapsedSec} dtk (min. baca wajar {survey.minDurationSeconds} dtk)
                </p>
              )}
            </div>

            <ThemeToggle />
          </div>

          <div
            role="progressbar"
            aria-label="Progres pengisian kuesioner"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 rounded-xl border border-border bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded bg-amber-bg px-2.5 py-0.5 text-xs font-bold text-amber-fg tabular-nums">
              Hadiah +{survey.pointsReward} Poin
            </span>
            {survey.mode === "NATIVE" && (
              <span className="text-xs font-medium text-muted tabular-nums">
                Halaman {pageIndex + 1} dari {totalPages}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-lg font-bold text-foreground sm:text-xl">{survey.title}</h1>
          {survey.description && (
            <p className="mt-1 text-xs text-muted">{survey.description}</p>
          )}
        </div>

        {startError && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-fg/40 bg-rose-bg p-4 text-sm text-rose-fg"
          >
            <p className="font-semibold">{startError}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => void startSession()}
                className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-fg"
              >
                Coba Lagi
              </button>
              <Link
                href="/feed"
                className="inline-flex min-h-11 items-center rounded-lg border border-border-strong bg-surface px-4 text-xs font-semibold text-foreground"
              >
                Kembali ke Feed
              </Link>
            </div>
          </div>
        )}

        {submitError && (
          <div
            ref={errorAlertRef}
            role="alert"
            tabIndex={-1}
            className="mb-5 rounded-xl border border-rose-fg/40 bg-rose-bg p-4 text-sm font-medium text-rose-fg"
          >
            {submitError}
          </div>
        )}

        {isStarting ? (
          <div role="status" className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
            Menyiapkan lembar kuesioner dan pencatat waktu server...
          </div>
        ) : survey.mode === "NATIVE" ? (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {currentSlice.map((item, localIdx) => {
              const globalNum = pageIndex * ITEMS_PER_PAGE + localIdx + 1;
              const currentVal = answers[item.id];

              if (item.type === "LIKERT_5" || item.type === "LIKERT_7") {
                const scaleMax = item.type === "LIKERT_7" ? 7 : 5;
                const scaleNumbers = Array.from({ length: scaleMax }, (_, i) => i + 1);
                return (
                  <fieldset
                    key={item.id}
                    className="rounded-xl border border-border-strong bg-surface p-5"
                  >
                    <legend className="text-xs font-semibold text-muted tabular-nums">
                      Pernyataan {globalNum} dari {totalItems}
                    </legend>
                    <p className="mt-1.5 text-sm font-medium leading-relaxed text-foreground sm:text-base">
                      {item.text}
                    </p>

                    <div className="mt-4 flex items-center justify-between text-[11px] font-medium text-muted">
                      <span>1 = Sangat Tidak Setuju</span>
                      <span>{scaleMax} = Sangat Setuju</span>
                    </div>

                    <div
                      className={`mt-2 grid gap-2 ${
                        scaleMax === 7 ? "grid-cols-7" : "grid-cols-5"
                      }`}
                    >
                      {scaleNumbers.map((num) => {
                        const selected = Number(currentVal) === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            aria-pressed={selected}
                            aria-label={`Skala ${num} dari ${scaleMax}`}
                            onClick={() => setAnswer(item.id, num)}
                            className={`min-h-12 rounded-lg border text-sm font-bold tabular-nums transition-colors duration-150 ${
                              selected
                                ? "border-primary bg-primary text-primary-fg"
                                : "border-border-strong bg-background text-foreground hover:bg-surface-muted active:scale-[0.97]"
                            }`}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              }

              if (item.type === "MULTIPLE_CHOICE") {
                const opts = item.options || [];
                return (
                  <fieldset
                    key={item.id}
                    className="rounded-xl border border-border-strong bg-surface p-5"
                  >
                    <legend className="text-xs font-semibold text-muted tabular-nums">
                      Pertanyaan {globalNum} dari {totalItems}
                    </legend>
                    <p className="mt-1.5 text-sm font-medium text-foreground sm:text-base">
                      {item.text}
                    </p>
                    <div className="mt-3 space-y-2">
                      {opts.map((opt) => {
                        const selected = currentVal === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setAnswer(item.id, opt)}
                            className={`flex min-h-11 w-full items-center rounded-lg border px-3.5 py-2 text-left text-sm font-medium transition-colors ${
                              selected
                                ? "border-primary bg-primary-soft text-foreground"
                                : "border-border-strong bg-background text-foreground hover:bg-surface-muted"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              }

              if (item.type === "CHECKBOX") {
                const opts = item.options || [];
                const selectedList = Array.isArray(currentVal) ? (currentVal as string[]) : [];
                return (
                  <fieldset
                    key={item.id}
                    className="rounded-xl border border-border-strong bg-surface p-5"
                  >
                    <legend className="text-xs font-semibold text-muted tabular-nums">
                      Pertanyaan {globalNum} dari {totalItems} (Boleh pilih lebih dari satu)
                    </legend>
                    <p className="mt-1.5 text-sm font-medium text-foreground sm:text-base">
                      {item.text}
                    </p>
                    <div className="mt-3 space-y-2">
                      {opts.map((opt) => {
                        const checked = selectedList.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={checked}
                            onClick={() => toggleCheckboxAnswer(item.id, opt)}
                            className={`flex min-h-11 w-full items-center justify-between rounded-lg border px-3.5 py-2 text-left text-sm font-medium transition-colors ${
                              checked
                                ? "border-primary bg-primary-soft text-foreground"
                                : "border-border-strong bg-background text-foreground hover:bg-surface-muted"
                            }`}
                          >
                            <span>{opt}</span>
                            <span className="text-xs font-bold text-primary-text">
                              {checked ? "Terpilih" : ""}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              }

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-border-strong bg-surface p-5"
                >
                  <label
                    htmlFor={`q-input-${item.id}`}
                    className="block text-xs font-semibold text-muted tabular-nums"
                  >
                    Pertanyaan {globalNum} dari {totalItems}
                  </label>
                  <p className="mt-1.5 text-sm font-medium text-foreground sm:text-base">
                    {item.text}
                  </p>
                  <textarea
                    id={`q-input-${item.id}`}
                    rows={3}
                    value={typeof currentVal === "string" ? currentVal : ""}
                    onChange={(e) => setAnswer(item.id, e.target.value)}
                    placeholder="Tulis jawaban singkat Anda di sini..."
                    className="mt-3 block w-full rounded-lg border border-border-strong bg-background p-3 text-sm text-foreground placeholder:text-muted"
                  />
                </div>
              );
            })}

            <div className="flex items-center justify-between gap-3 pt-2">
              {pageIndex > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSubmitError(null);
                    setPageIndex((p) => Math.max(0, p - 1));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border-strong bg-surface px-5 text-sm font-semibold text-foreground hover:bg-surface-muted"
                >
                  Sebelumnya
                </button>
              ) : (
                <span />
              )}

              {pageIndex < totalPages - 1 ? (
                <button
                  type="button"
                  onClick={handleNextPage}
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-fg hover:bg-primary-hover sm:flex-none"
                >
                  <span>Lanjut</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 5l7 7-7 7" />
                  </svg>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting || Boolean(startError)}
                  className="inline-flex min-h-12 flex-1 items-center justify-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-fg hover:bg-primary-hover disabled:opacity-60 sm:flex-none"
                >
                  {isSubmitting ? "Memvalidasi Jawaban..." : `Kirim & Klaim +${survey.pointsReward} Poin`}
                </button>
              )}
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-xl border border-border-strong bg-surface p-5 sm:p-6">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Langkah 1: Buka Tautan Google Form Eksternal
              </h2>
              <p className="mt-1 text-xs text-muted">
                Timer kewajaran ({survey.minDurationSeconds} detik) dimulai saat Anda menekan tombol
                di bawah. Setelah selesai mengirim Google Form, salin Completion Code dari halaman
                penutup.
              </p>
              <button
                type="button"
                onClick={() => void handleOpenGoogleForm()}
                className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-primary bg-primary-soft px-4 text-sm font-semibold text-primary-text hover:bg-primary hover:text-primary-fg"
              >
                {sessionId ? "Buka Ulang Google Form (Timer Aktif)" : "Buka Google Form & Mulai Timer"}
              </button>
            </div>

            {survey.isDemoGoogleForm && (
              <div className="rounded-lg border border-amber-fg/30 bg-amber-bg p-3 text-xs text-amber-fg">
                Catatan Uji Coba [CONTOH BETA]: Untuk menguji verifikasi survei contoh ini, gunakan
                kode penutup <strong className="font-bold">RK-BETA26</strong> setelah timer melewati{" "}
                {survey.minDurationSeconds} detik.
              </div>
            )}

            <div className="border-t border-border pt-4">
              <label
                htmlFor="gform-completion-code"
                className="block text-sm font-bold text-foreground"
              >
                Langkah 2: Masukkan Completion Code
              </label>
              <input
                id="gform-completion-code"
                type="text"
                value={completionCode}
                onChange={(e) => setCompletionCode(e.target.value.toUpperCase())}
                placeholder="Contoh: RK-XXXXXX"
                className="mt-2 block min-h-12 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm font-semibold tracking-wider text-foreground uppercase placeholder:font-normal placeholder:tracking-normal placeholder:normal-case"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !sessionId}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover disabled:opacity-60"
            >
              {isSubmitting ? "Memverifikasi Kode..." : `Verifikasi Kode & Klaim +${survey.pointsReward} Poin`}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
