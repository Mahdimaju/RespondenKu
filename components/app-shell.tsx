"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoutButton } from "@/components/logout-button";

export interface ShellUserSummary {
  id: string;
  name: string;
  email: string;
  pointsBalance: number;
  trustScore: number;
}

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  group: "barter" | "peneliti";
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/feed",
    label: "Feed Kuesioner",
    shortLabel: "Feed",
    group: "barter",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="6" rx="1.5" />
        <rect x="3" y="14" width="18" height="6" rx="1.5" />
      </svg>
    ),
  },
  {
    href: "/surveys/create",
    label: "Buat Kuesioner",
    shortLabel: "+ Buat",
    group: "peneliti",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    ),
  },
  {
    href: "/dashboard",
    label: "Surveiku & Ekspor",
    shortLabel: "Surveiku",
    group: "peneliti",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3v18h18" />
        <rect x="7" y="10" width="3" height="7" />
        <rect x="12" y="6" width="3" height="11" />
        <rect x="17" y="13" width="3" height="4" />
      </svg>
    ),
  },
  {
    href: "/wallet",
    label: "Dompet & QRIS",
    shortLabel: "Dompet",
    group: "barter",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M16 12h2" />
      </svg>
    ),
  },
  {
    href: "/profile",
    label: "Profil & Reputasi",
    shortLabel: "Profil",
    group: "peneliti",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c1.5-4 14.5-4 16 0" />
      </svg>
    ),
  },
];

function getInitials(name: string): string {
  const parts = name.replace(/\(.*?\)/g, "").trim().split(/\s+/);
  const first = parts[0]?.[0] || "R";
  const second = parts[1]?.[0] || "";
  return (first + second).toUpperCase();
}

export function AppShell({
  user,
  children,
}: {
  user: ShellUserSummary;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  const initials = getInitials(user.name);
  const barterItems = NAV_ITEMS.filter((i) => i.group === "barter");
  const penelitiItems = NAV_ITEMS.filter((i) => i.group === "peneliti");

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Navigasi aplikasi desktop"
        className={`hidden shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-150 md:flex ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-3.5">
          {!collapsed && <BrandMark href="/feed" />}
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Perluas bilah navigasi" : "Ciutkan bilah navigasi"}
            onClick={() => setCollapsed((c) => !c)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border-strong bg-background text-foreground transition-colors hover:bg-surface-muted"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {collapsed ? (
                <polyline points="9 18 15 12 9 6" />
              ) : (
                <polyline points="15 18 9 12 15 6" />
              )}
            </svg>
          </button>
        </div>

        <nav aria-label="Menu utama" className="flex-1 space-y-5 overflow-y-auto p-3">
          <div>
            {!collapsed && (
              <p className="px-2.5 pb-1.5 text-xs font-semibold text-muted">
                Barter Responden
              </p>
            )}
            <ul className="space-y-1">
              {barterItems.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150 ${
                        active
                          ? "bg-primary-soft font-bold text-primary-text"
                          : "font-medium text-foreground hover:bg-surface-muted"
                      } ${collapsed ? "justify-center px-0" : ""}`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute top-2 bottom-2 left-0 w-1 rounded-r bg-primary"
                        />
                      )}
                      {item.icon}
                      {!collapsed && <span>{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            {!collapsed && (
              <p className="px-2.5 pb-1.5 text-xs font-semibold text-muted">
                Ruang Peneliti
              </p>
            )}
            <ul className="space-y-1">
              {penelitiItems.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150 ${
                        active
                          ? "bg-primary-soft font-bold text-primary-text"
                          : "font-medium text-foreground hover:bg-surface-muted"
                      } ${collapsed ? "justify-center px-0" : ""}`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute top-2 bottom-2 left-0 w-1 rounded-r bg-primary"
                        />
                      )}
                      {item.icon}
                      {!collapsed && <span>{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        <div className="border-t border-border p-3">
          {!collapsed ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-border bg-surface-muted p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Saldo Aktif</span>
                  <span className="rounded bg-amber-bg px-2 py-0.5 font-bold text-amber-fg tabular-nums">
                    {user.pointsBalance} Poin
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-muted">Trust Score</span>
                  <span
                    className={`rounded px-2 py-0.5 font-bold tabular-nums ${
                      user.trustScore >= 80
                        ? "bg-emerald-bg text-emerald-fg"
                        : user.trustScore >= 60
                          ? "bg-amber-bg text-amber-fg"
                          : "bg-rose-bg text-rose-fg"
                    }`}
                  >
                    {user.trustScore}/100
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <ThemeToggle />
                <LogoutButton />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <ThemeToggle />
              <LogoutButton compact />
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile & Tablet Compact Top Bar */}
        <header className="sticky top-0 z-20 flex h-15 items-center justify-between gap-2 border-b border-border bg-surface px-4 md:px-6">
          <div className="md:hidden">
            <BrandMark href="/feed" />
          </div>
          <div className="hidden md:block">
            <p className="text-sm font-medium text-muted">
              Masuk sebagai <strong className="font-semibold text-foreground">{user.name}</strong>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/wallet"
              aria-label={`Saldo ${user.pointsBalance} poin, buka dompet`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-amber-fg/30 bg-amber-bg px-3 text-xs font-bold text-amber-fg tabular-nums transition-opacity hover:opacity-90"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
              </svg>
              <span>{user.pointsBalance} Poin</span>
            </Link>

            <div className="md:hidden">
              <ThemeToggle />
            </div>

            <Link
              href="/profile"
              aria-label={`Profil ${user.name}`}
              className="hidden h-11 w-11 items-center justify-center rounded-lg border border-border-strong bg-surface-muted text-xs font-bold text-foreground transition-colors hover:bg-background sm:inline-flex"
            >
              {initials}
            </Link>
          </div>
        </header>

        {/* Reserve pb-24 on mobile so bottom navigation never obscures controls */}
        <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (<= 5 items) */}
      <nav
        aria-label="Navigasi bawah seluler"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-5 gap-1 px-1.5 py-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] transition-colors ${
                    active
                      ? "bg-primary-soft font-bold text-primary-text"
                      : "font-medium text-muted hover:text-foreground"
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.shortLabel}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
