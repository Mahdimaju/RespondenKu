"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CreatorSurveySummary } from "@/lib/queries";

export function DashboardSurveys({
  initialSurveys,
}: {
  initialSurveys: CreatorSurveySummary[];
}) {
  const router = useRouter();
  const [confirmCloseTarget, setConfirmCloseTarget] = useState<CreatorSurveySummary | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmCloseTarget) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setConfirmCloseTarget(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmCloseTarget]);

  async function handleConfirmClose() {
    if (!confirmCloseTarget) return;
    setIsClosing(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/surveys/${confirmCloseTarget.id}/close`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menutup survei.");
        return;
      }
      setFeedback(data.message || "Survei berhasil ditutup dan sisa escrow dikembalikan.");
      setConfirmCloseTarget(null);
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat menutup survei.");
    } finally {
      setIsClosing(false);
    }
  }

  if (initialSurveys.length === 0) {
    return (
      <div className="rounded-xl border border-border-strong bg-surface p-8 text-center">
        <h2 className="text-lg font-bold text-foreground">
          Anda belum memasang kuesioner penelitian
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Setelah Anda mempublikasikan survei dan mengunci poin escrow, progres responden valid
          serta tombol unduh data .csv dan .xlsx siap olah SPSS/R akan muncul di halaman ini.
        </p>
        <Link
          href="/surveys/create"
          className="mt-5 inline-flex min-h-12 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
        >
          Buat Kuesioner Pertama Anda
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-fg/40 bg-emerald-bg p-4 text-sm font-semibold text-emerald-fg"
        >
          {feedback}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-fg/40 bg-rose-bg p-4 text-sm font-semibold text-rose-fg"
        >
          {errorMsg}
        </div>
      )}

      <ul className="space-y-4">
        {initialSurveys.map((s) => {
          const pct = Math.min(
            100,
            Math.round((s.currentRespondents / Math.max(1, s.targetRespondents)) * 100)
          );
          const totalRejected =
            s.rejectedSpeedCount + s.rejectedAttentionCount + s.rejectedStraightlineCount;

          return (
            <li
              key={s.id}
              className="rounded-xl border border-border-strong bg-surface p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${
                        s.status === "ACTIVE"
                          ? "bg-emerald-bg text-emerald-fg"
                          : "bg-surface-muted text-foreground"
                      }`}
                    >
                      {s.status === "ACTIVE" ? "AKTIF MENCARI RESPONDEN" : "SELESAI / DITUTUP"}
                    </span>
                    <span className="rounded-md bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
                      {s.mode === "NATIVE" ? "Mode Native" : "Mode Google Form"}
                    </span>
                    <span className="rounded-md bg-amber-bg px-2.5 py-0.5 text-xs font-bold text-amber-fg tabular-nums">
                      {s.pointsPerResponse} Poin/Resp ({s.rarityMultiplier.toFixed(1)}x)
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-lg font-bold text-foreground">{s.title}</h2>
                  {s.mode === "GOOGLE_FORM" && s.completionCode && (
                    <p className="mt-1 text-xs text-muted">
                      Completion Code Google Form:{" "}
                      <code className="rounded bg-surface-muted px-1.5 py-0.5 font-bold text-foreground">
                        {s.completionCode}
                      </code>
                    </p>
                  )}
                </div>

                <div className="text-left sm:text-right">
                  <span className="block text-xs text-muted">Sisa Saldo Escrow</span>
                  <span className="text-lg font-bold text-primary-text tabular-nums">
                    {s.escrowBalance.toLocaleString("id-ID")} Poin
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-foreground tabular-nums">
                    Kuota Terpenuhi: {s.currentRespondents} / {s.targetRespondents} responden valid ({pct}%)
                  </span>
                  <span className="text-muted tabular-nums">
                    Ditolak mesin anti-curang: {totalRejected}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`Kuota survei ${pct} persen`}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-surface-muted"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-200"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-2.5 rounded-lg border border-border bg-surface-muted p-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-muted">Respons Valid</dt>
                  <dd className="mt-0.5 font-bold text-emerald-fg tabular-nums">{s.validCount}</dd>
                </div>
                <div>
                  <dt className="text-muted">Ditolak Speeding</dt>
                  <dd className="mt-0.5 font-bold text-foreground tabular-nums">
                    {s.rejectedSpeedCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Gagal Attention Check</dt>
                  <dd className="mt-0.5 font-bold text-foreground tabular-nums">
                    {s.rejectedAttentionCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Straight-Lining</dt>
                  <dd className="mt-0.5 font-bold text-foreground tabular-nums">
                    {s.rejectedStraightlineCount}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/surveys/${s.id}/export?format=csv`}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
                  >
                    Unduh Data Bersih (.csv)
                  </a>
                  <a
                    href={`/api/surveys/${s.id}/export?format=xlsx`}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-primary bg-primary-soft px-4 text-xs font-bold text-primary-text transition-colors hover:bg-primary hover:text-primary-fg"
                  >
                    Unduh Excel SPSS/R (.xlsx)
                  </a>
                </div>

                {s.status === "ACTIVE" && (
                  <button
                    type="button"
                    onClick={() => setConfirmCloseTarget(s)}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-rose-fg/40 bg-rose-bg px-3.5 text-xs font-semibold text-rose-fg hover:opacity-90"
                  >
                    Tutup Awal & Refund Escrow ({s.escrowBalance} Poin)
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {confirmCloseTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-border-strong bg-surface p-6">
            <h2 id="close-modal-title" className="text-lg font-bold text-foreground">
              Tutup survei lebih awal?
            </h2>
            <p className="mt-2 text-sm text-muted">
              Survei <strong className="text-foreground">{confirmCloseTarget.title}</strong> baru
              mencapai {confirmCloseTarget.currentRespondents} dari{" "}
              {confirmCloseTarget.targetRespondents} responden. Sisa saldo escrow sebesar{" "}
              <strong className="text-amber-fg tabular-nums">
                {confirmCloseTarget.escrowBalance} poin
              </strong>{" "}
              akan langsung dikembalikan ke dompet aktif Anda.
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmCloseTarget(null)}
                className="inline-flex min-h-11 items-center rounded-lg border border-border-strong bg-background px-4 text-xs font-semibold text-foreground hover:bg-surface-muted"
              >
                Batal (Esc)
              </button>
              <button
                type="button"
                disabled={isClosing}
                onClick={handleConfirmClose}
                className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-fg hover:bg-primary-hover disabled:opacity-60"
              >
                {isClosing ? "Memproses Refund..." : "Ya, Tutup & Kembalikan Poin"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
