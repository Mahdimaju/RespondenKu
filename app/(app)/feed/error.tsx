"use client";

export default function FeedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-fg/40 bg-rose-bg p-6 text-rose-fg"
    >
      <h2 className="text-lg font-bold">Gagal memuat feed kuesioner</h2>
      <p className="mt-1.5 text-sm">
        {error.message || "Terjadi kendala saat mencocokkan daftar kuesioner aktif."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
      >
        Coba Muat Ulang Feed
      </button>
    </div>
  );
}
