export default function FeedLoading() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <p className="text-sm font-medium text-muted">
        Memuat kuesioner aktif yang sesuai dengan profil demografi Anda...
      </p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[1, 2].map((idx) => (
          <div
            key={idx}
            className="h-48 rounded-xl border border-border bg-surface p-5"
          >
            <div className="h-5 w-32 rounded bg-surface-muted" />
            <div className="mt-4 h-6 w-3/4 rounded bg-surface-muted" />
            <div className="mt-3 h-4 w-1/2 rounded bg-surface-muted" />
            <div className="mt-8 h-11 w-full rounded-lg bg-surface-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
