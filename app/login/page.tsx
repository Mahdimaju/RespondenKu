import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Masuk atau Daftar Akun",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; next?: string }>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;
  if (user) {
    redirect(user.profile ? params.next || "/feed" : "/onboarding");
  }

  const initialTab = params.tab === "register" ? "register" : "login";
  const nextPath = params.next && params.next.startsWith("/") ? params.next : "/feed";

  return <LoginForm initialTab={initialTab} nextPath={nextPath} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; next?: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <BrandMark href="/" />
          <ThemeToggle />
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6"
      >
        <div className="mb-6 max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
            Masuk ke Ekosistem RespondenKu
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Akun baru langsung memperoleh modal 20 poin awal setelah melengkapi profil demografi.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
              Memuat formulir autentikasi...
            </div>
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
