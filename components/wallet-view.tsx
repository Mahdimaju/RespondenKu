"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QRIS_PACKAGES } from "@/lib/domain";

interface ActiveQrisOrder {
  orderId: string;
  packageLabel: string;
  pointsAmount: number;
  idrAmount: number;
  qrString: string;
  status: string;
  sandboxSignature: string;
}

interface TransactionItem {
  id: string;
  amount: number;
  type: string;
  note: string;
  createdAt: string;
}

function buildVisualQrCells(payload: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isInner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 3) % 2 === 0;
    }
  }

  return grid;
}

const TX_LABELS: Record<string, string> = {
  EARN_SURVEY: "Hadiah Survei",
  ESCROW_LOCK: "Kunci Escrow",
  ESCROW_REFUND: "Refund Escrow",
  TOPUP_QRIS: "Top-up QRIS",
  BONUS: "Bonus Sistem",
};

export function WalletView({
  pointsBalance,
  lockedEscrowTotal,
  transactions,
  shortfallHint,
}: {
  pointsBalance: number;
  lockedEscrowTotal: number;
  transactions: TransactionItem[];
  shortfallHint: number | null;
}) {
  const router = useRouter();
  const [activeOrder, setActiveOrder] = useState<ActiveQrisOrder | null>(null);
  const [creatingPkg, setCreatingPkg] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [paidMessage, setPaidMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrder) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setActiveOrder(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeOrder]);

  // Poll QRIS payment status every 3 seconds per design.md 4.3
  useEffect(() => {
    if (!activeOrder || activeOrder.status === "PAID") return;
    const interval = window.setInterval(async () => {
      try {
        const res = await fetch(
          `/api/payments/qris?orderId=${encodeURIComponent(activeOrder.orderId)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.status === "PAID") {
          setPaidMessage(
            `Pembayaran QRIS ${activeOrder.orderId} diterima. Saldo bertambah +${activeOrder.pointsAmount} poin.`
          );
          setActiveOrder(null);
          router.refresh();
        }
      } catch {
        // Ignore transient polling hiccup.
      }
    }, 3000);
    return () => window.clearInterval(interval);
  }, [activeOrder, router]);

  async function handleCreateQris(packageId: string) {
    setCreatingPkg(packageId);
    setErrorMsg(null);
    setPaidMessage(null);
    try {
      const res = await fetch("/api/payments/qris", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal membuat tagihan QRIS.");
        return;
      }
      setActiveOrder(data.order);
    } catch {
      setErrorMsg("Koneksi terputus saat membuat tagihan QRIS.");
    } finally {
      setCreatingPkg(null);
    }
  }

  async function handleSimulatePaidWebhook() {
    if (!activeOrder) return;
    setSimulating(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/webhooks/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: activeOrder.orderId,
          status: "PAID",
          grossAmount: activeOrder.idrAmount,
          signatureKey: activeOrder.sandboxSignature,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Simulasi webhook pembayaran gagal.");
        return;
      }
      setPaidMessage(
        `Top-up QRIS berhasil! +${activeOrder.pointsAmount} poin telah masuk ke saldo aktif Anda.`
      );
      setActiveOrder(null);
      router.refresh();
    } catch {
      setErrorMsg("Gagal menghubungi endpoint webhook pembayaran.");
    } finally {
      setSimulating(false);
    }
  }

  const qrMatrix = activeOrder ? buildVisualQrCells(activeOrder.qrString) : null;

  return (
    <div className="space-y-6">
      {shortfallHint && shortfallHint > 0 && (
        <div className="rounded-xl border border-amber-fg/40 bg-amber-bg p-4 text-sm text-amber-fg">
          <p className="font-bold">
            Kekurangan {shortfallHint} poin untuk mengunci escrow kuesioner Anda
          </p>
          <p className="mt-0.5 text-xs">
            Pilih salah satu paket Fast-Track QRIS di bawah atau isi beberapa kuesioner di Feed
            untuk menambah saldo.
          </p>
        </div>
      )}

      {paidMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-fg/40 bg-emerald-bg p-4 text-sm font-semibold text-emerald-fg"
        >
          {paidMessage}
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

      {/* Real Two-Metric Ledger Header */}
      <section
        aria-label="Ringkasan saldo poin"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <div className="rounded-xl border border-border-strong bg-surface p-5">
          <span className="text-xs font-semibold text-muted">Saldo Poin Aktif (Siap Pakai)</span>
          <p className="mt-1 text-3xl font-bold text-foreground tabular-nums">
            {pointsBalance.toLocaleString("id-ID")}{" "}
            <span className="text-base font-semibold text-amber-fg">Poin</span>
          </p>
          <p className="mt-1 text-xs text-muted">
            Dapat langsung dikunci ke escrow untuk menyebar kuesioner penelitian.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <span className="text-xs font-semibold text-muted">Tertahan di Rekening Escrow</span>
          <p className="mt-1 text-3xl font-bold text-primary-text tabular-nums">
            {lockedEscrowTotal.toLocaleString("id-ID")}{" "}
            <span className="text-base font-medium text-muted">Poin</span>
          </p>
          <p className="mt-1 text-xs text-muted">
            Dicairkan bertahap ke responden yang lolos validasi atau kembali saat survei ditutup.
          </p>
        </div>
      </section>

      {/* Fast-Track QRIS Packages */}
      <section aria-labelledby="qris-heading" className="space-y-3">
        <div>
          <h2 id="qris-heading" className="text-lg font-bold text-foreground">
            Jalur Cepat (Fast-Track) Top-up Poin via QRIS
          </h2>
          <p className="text-xs text-muted">
            Untuk peneliti yang mepet tenggat sidang dan belum sempat menabung poin dari mengisi
            survei.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {QRIS_PACKAGES.map((pkg) => {
            const coversShortfall = shortfallHint ? pkg.points >= shortfallHint : false;
            return (
              <div
                key={pkg.id}
                className={`flex flex-col justify-between rounded-xl border bg-surface p-5 ${
                  coversShortfall ? "border-primary" : "border-border-strong"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-foreground">{pkg.label}</h3>
                    <span className="rounded bg-amber-bg px-2.5 py-0.5 text-xs font-bold text-amber-fg tabular-nums">
                      +{pkg.points} Poin
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-bold text-foreground tabular-nums">
                    Rp{pkg.priceIdr.toLocaleString("id-ID")}
                  </p>
                  <p className="mt-1.5 text-xs text-muted">{pkg.note}</p>
                </div>

                <button
                  type="button"
                  disabled={creatingPkg !== null}
                  onClick={() => void handleCreateQris(pkg.id)}
                  className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-amber-solid px-4 text-xs font-bold text-amber-solid-fg transition-opacity hover:opacity-95 disabled:opacity-60"
                >
                  {creatingPkg === pkg.id ? "Membuat QRIS..." : `Beli +${pkg.points} Poin (QRIS)`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Point Transactions Ledger */}
      <section aria-labelledby="ledger-heading" className="space-y-3">
        <h2 id="ledger-heading" className="text-lg font-bold text-foreground">
          Buku Kas Mutasi Poin
        </h2>

        {transactions.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
            Belum ada riwayat transaksi poin pada akun ini. Selesaikan satu kuesioner di Feed untuk
            mencatat poin pertama Anda.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[500px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-muted text-xs font-semibold text-muted">
                  <th scope="col" className="px-4 py-3">
                    Waktu
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Jenis Mutasi
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Keterangan
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Mutasi Poin
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {transactions.map((tx) => {
                  const positive = tx.amount >= 0;
                  return (
                    <tr key={tx.id}>
                      <td className="px-4 py-3 text-xs text-muted tabular-nums">
                        {new Date(tx.createdAt).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-foreground">
                        {TX_LABELS[tx.type] || tx.type}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">{tx.note}</td>
                      <td
                        className={`px-4 py-3 text-right text-sm font-bold tabular-nums ${
                          positive ? "text-emerald-fg" : "text-rose-fg"
                        }`}
                      >
                        {positive ? `+${tx.amount}` : tx.amount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* QRIS Payment Modal */}
      {activeOrder && qrMatrix && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qris-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-border-strong bg-surface p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded bg-amber-bg px-2 py-0.5 text-[11px] font-bold text-amber-fg">
                  QRIS • MENUNGGU PEMBAYARAN
                </span>
                <h2 id="qris-modal-title" className="mt-1.5 text-lg font-bold text-foreground">
                  {activeOrder.packageLabel} (+{activeOrder.pointsAmount} Poin)
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup jendela QRIS"
                onClick={() => setActiveOrder(null)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border-strong bg-background text-foreground hover:bg-surface-muted"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-xl border border-border bg-white p-4">
              <svg
                width="189"
                height="189"
                viewBox="0 0 21 21"
                role="img"
                aria-label={`Kode QRIS untuk order ${activeOrder.orderId}`}
              >
                <rect width="21" height="21" fill="#FFFFFF" />
                {qrMatrix.map((row, r) =>
                  row.map((filled, c) =>
                    filled ? (
                      <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0F172A" />
                    ) : null
                  )
                )}
              </svg>
              <p className="mt-2 text-xs font-bold text-slate-900 tabular-nums">
                Nominal: Rp{activeOrder.idrAmount.toLocaleString("id-ID")}
              </p>
              <p className="text-[11px] text-slate-600 tabular-nums">
                ID Tagihan: {activeOrder.orderId}
              </p>
            </div>

            <p className="mt-3 text-center text-xs text-muted">
              Halaman ini memeriksa status pembayaran otomatis setiap 3 detik.
            </p>

            <div className="mt-4 space-y-2 border-t border-border pt-4">
              <button
                type="button"
                disabled={simulating}
                onClick={() => void handleSimulatePaidWebhook()}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-fg hover:bg-primary-hover disabled:opacity-60"
              >
                {simulating
                  ? "Mengirim Webhook Pembayaran..."
                  : "[SIMULASI SANDBOX] Tandai Lunas via Webhook"}
              </button>
              <button
                type="button"
                onClick={() => setActiveOrder(null)}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border-strong bg-background px-4 text-xs font-semibold text-foreground hover:bg-surface-muted"
              >
                Tutup (Esc)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
