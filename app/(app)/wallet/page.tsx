import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getWalletOverview } from "@/lib/queries";
import { WalletView } from "@/components/wallet-view";

export const metadata: Metadata = {
  title: "Dompet Poin & Top-up QRIS",
};

async function WalletContent({
  searchParams,
}: {
  searchParams: Promise<{ shortfall?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.profile) redirect("/onboarding");

  const params = await searchParams;
  const shortfallNum = params.shortfall ? Number(params.shortfall) : null;
  const overview = getWalletOverview(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
          Dompet Poin & Top-up QRIS
        </h1>
        <p className="mt-1 text-sm text-muted">
          Transparansi penuh saldo aktif, poin yang sedang dikunci di rekening escrow survei, dan
          riwayat pencairan poin responden.
        </p>
      </div>

      <WalletView
        pointsBalance={user.pointsBalance}
        lockedEscrowTotal={overview.lockedEscrowTotal}
        transactions={overview.transactions}
        shortfallHint={
          shortfallNum && Number.isFinite(shortfallNum) && shortfallNum > 0
            ? shortfallNum
            : null
        }
      />
    </div>
  );
}

export default function WalletPage({
  searchParams,
}: {
  searchParams: Promise<{ shortfall?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div role="status" className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Memuat buku kas poin dan paket QRIS...
        </div>
      }
    >
      <WalletContent searchParams={searchParams} />
    </Suspense>
  );
}
