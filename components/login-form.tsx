"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm({
  initialTab = "login",
  nextPath = "/feed",
}: {
  initialTab?: "login" | "register";
  nextPath?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "register">(initialTab);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  function validateField(field: "name" | "email" | "password", value: string) {
    const next = { ...fieldErrors };
    if (field === "name" && tab === "register") {
      if (value.trim().length < 2) {
        next.name = "Masukkan nama lengkap minimal 2 karakter.";
      } else {
        delete next.name;
      }
    }
    if (field === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        next.email = "Masukkan format email yang valid (contoh: nim@kampus.ac.id).";
      } else {
        delete next.email;
      }
    }
    if (field === "password") {
      if (value.length < 6) {
        next.password = "Kata sandi minimal 6 karakter.";
      } else {
        delete next.password;
      }
    }
    setFieldErrors(next);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBannerError(null);

    const errors: Record<string, string> = {};
    if (tab === "register" && name.trim().length < 2) {
      errors.name = "Masukkan nama lengkap minimal 2 karakter.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Masukkan format email yang valid (contoh: nim@kampus.ac.id).";
    }
    if (password.length < 6) {
      errors.password = "Kata sandi minimal 6 karakter.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setBannerError("Periksa kembali kolom yang ditandai di bawah.");
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint = tab === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setFieldErrors(data.fieldErrors || {});
        setBannerError(data.error || "Permintaan gagal diproses.");
        requestAnimationFrame(() => alertRef.current?.focus());
        return;
      }

      const destination =
        data.redirectTo === "/onboarding" ? "/onboarding" : nextPath || "/feed";
      router.push(destination);
      router.refresh();
    } catch {
      setBannerError("Gagal menghubungi server. Periksa koneksi Anda lalu coba lagi.");
      requestAnimationFrame(() => alertRef.current?.focus());
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDemoLogin(demoAccount: string) {
    setIsSubmitting(true);
    setBannerError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoAccount }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || "Gagal masuk ke akun demo.");
        return;
      }
      router.push(nextPath || data.redirectTo || "/feed");
      router.refresh();
    } catch {
      setBannerError("Koneksi terputus saat membuka sesi demo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const errorEntries = Object.entries(fieldErrors);

  return (
    <div className="w-full max-w-md rounded-xl border border-border-strong bg-surface p-6">
      <div
        role="tablist"
        aria-label="Pilih masuk atau daftar akun"
        className="grid grid-cols-2 gap-1.5 rounded-lg bg-surface-muted p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "login"}
          onClick={() => {
            setTab("login");
            setFieldErrors({});
            setBannerError(null);
          }}
          className={`min-h-11 rounded-md px-3 text-sm font-semibold transition-colors ${
            tab === "login"
              ? "bg-surface text-foreground shadow-xs"
              : "text-muted hover:text-foreground"
          }`}
        >
          Masuk Akun
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "register"}
          onClick={() => {
            setTab("register");
            setFieldErrors({});
            setBannerError(null);
          }}
          className={`min-h-11 rounded-md px-3 text-sm font-semibold transition-colors ${
            tab === "register"
              ? "bg-surface text-foreground shadow-xs"
              : "text-muted hover:text-foreground"
          }`}
        >
          Daftar Baru (+20 Poin)
        </button>
      </div>

      {bannerError && (
        <div
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          aria-labelledby="auth-error-heading"
          className="mt-4 rounded-lg border border-rose-fg/40 bg-rose-bg p-3.5 text-sm text-rose-fg"
        >
          <p id="auth-error-heading" className="font-semibold">
            {bannerError}
          </p>
          {errorEntries.length > 0 && (
            <ul className="mt-1.5 list-inside list-disc text-xs">
              {errorEntries.map(([key, msg]) => (
                <li key={key}>
                  <a href={`#field-${key}`} className="underline">
                    {msg}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        {tab === "register" && (
          <div>
            <label htmlFor="field-name" className="block text-sm font-medium text-foreground">
              Nama lengkap
            </label>
            <input
              id="field-name"
              name="name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={(e) => validateField("name", e.target.value)}
              placeholder="Nama sesuai kartu mahasiswa"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? "err-name" : undefined}
              className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground placeholder:text-muted"
            />
            {fieldErrors.name && (
              <p id="err-name" className="mt-1 text-xs font-medium text-rose-fg">
                {fieldErrors.name}
              </p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="field-email" className="block text-sm font-medium text-foreground">
            Email kampus atau email aktif
          </label>
          <input
            id="field-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={(e) => validateField("email", e.target.value)}
            placeholder="nim@mahasiswa.ac.id"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "err-email" : undefined}
            className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground placeholder:text-muted"
          />
          {fieldErrors.email && (
            <p id="err-email" className="mt-1 text-xs font-medium text-rose-fg">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="field-password" className="block text-sm font-medium text-foreground">
            Kata sandi
          </label>
          <input
            id="field-password"
            name="password"
            type="password"
            autoComplete={tab === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={(e) => validateField("password", e.target.value)}
            placeholder="Minimal 6 karakter"
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "err-password" : undefined}
            className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground placeholder:text-muted"
          />
          {fieldErrors.password && (
            <p id="err-password" className="mt-1 text-xs font-medium text-rose-fg">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg transition-colors duration-150 hover:bg-primary-hover disabled:opacity-60"
        >
          {isSubmitting
            ? "Memproses sesi..."
            : tab === "login"
              ? "Masuk ke RespondenKu"
              : "Buat Akun & Lanjut Isi Profil"}
        </button>
      </form>

      <div className="mt-6 border-t border-border pt-5">
        <p className="text-xs font-semibold text-muted">
          Akses Cepat Akun Kampus [DEMO BETA / SIMULASI SSO GOOGLE]
        </p>
        <p className="mt-1 text-xs text-muted">
          Gunakan salah satu persona uji di bawah untuk langsung mencoba alur peneliti maupun
          penabung poin:
        </p>
        <div className="mt-3 space-y-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleDemoLogin("rizky.semester5@kampus.ac.id")}
            className="flex min-h-11 w-full items-center justify-between rounded-lg border border-border-strong bg-background px-3.5 py-2 text-left text-xs transition-colors hover:bg-surface-muted disabled:opacity-60"
          >
            <span>
              <span className="block font-semibold text-foreground">
                Rizky Pratama (Persona Penabung Poin)
              </span>
              <span className="block text-muted">
                S1 Sains & Teknik, Surabaya • Cocok dengan 3 survei aktif
              </span>
            </span>
            <span className="shrink-0 rounded bg-amber-bg px-2 py-0.5 font-bold text-amber-fg tabular-nums">
              45 Poin
            </span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleDemoLogin("nadia.skripsi@kampus.ac.id")}
            className="flex min-h-11 w-full items-center justify-between rounded-lg border border-border-strong bg-background px-3.5 py-2 text-left text-xs transition-colors hover:bg-surface-muted disabled:opacity-60"
          >
            <span>
              <span className="block font-semibold text-foreground">
                Nadia Putri (Persona Peneliti Skripsi)
              </span>
              <span className="block text-muted">
                Punya survei aktif + data valid siap unduh .csv / .xlsx
              </span>
            </span>
            <span className="shrink-0 rounded bg-amber-bg px-2 py-0.5 font-bold text-amber-fg tabular-nums">
              180 Poin
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
