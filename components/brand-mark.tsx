import Link from "next/link";

export function BrandMark({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-2.5 rounded-md px-1 text-foreground transition-opacity duration-150 hover:opacity-85"
    >
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-primary bg-primary text-xs font-bold tracking-tight text-primary-fg tabular-nums"
      >
        RK
      </span>
      <span className="font-heading text-lg font-bold tracking-tight">
        Responden<span className="text-primary-text">Ku</span>
      </span>
    </Link>
  );
}
