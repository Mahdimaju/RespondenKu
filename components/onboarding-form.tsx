"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ECOMMERCE_OPTIONS,
  EWALLET_OPTIONS,
  MONTHLY_SPEND_OPTIONS,
  OCCUPATION_OPTIONS,
  PROVINCES_AND_CITIES,
  type Gender,
  type UserProfile,
} from "@/lib/domain";

export function OnboardingForm({
  existingProfile,
  isLocked = false,
  mode = "onboarding",
}: {
  existingProfile?: UserProfile | null;
  isLocked?: boolean;
  mode?: "onboarding" | "profile";
}) {
  const router = useRouter();
  const provinces = Object.keys(PROVINCES_AND_CITIES);
  const initialProvince = existingProfile?.province || provinces[0];

  const [birthYear, setBirthYear] = useState<string>(
    existingProfile ? String(existingProfile.birthYear) : "2004"
  );
  const [gender, setGender] = useState<Gender>(existingProfile?.gender || "PEREMPUAN");
  const [province, setProvince] = useState<string>(initialProvince);
  const [city, setCity] = useState<string>(
    existingProfile?.city || PROVINCES_AND_CITIES[initialProvince][0]
  );
  const [occupation, setOccupation] = useState<string>(
    existingProfile?.occupation || OCCUPATION_OPTIONS[0]
  );
  const [monthlySpend, setMonthlySpend] = useState<string>(
    existingProfile?.monthlySpend || MONTHLY_SPEND_OPTIONS[1]
  );
  const [ewallets, setEwallets] = useState<string[]>(existingProfile?.tags.ewallets || []);
  const [ecommerce, setEcommerce] = useState<string[]>(existingProfile?.tags.ecommerce || []);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  function toggleTag(list: string[], setList: (next: string[]) => void, value: string) {
    if (list.includes(value)) {
      setList(list.filter((item) => item !== value));
    } else {
      setList([...list, value]);
    }
  }

  function handleProvinceChange(nextProv: string) {
    setProvince(nextProv);
    const availableCities = PROVINCES_AND_CITIES[nextProv] || [];
    if (!availableCities.includes(city)) {
      setCity(availableCities[0] || "");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBannerError(null);
    setSuccessMsg(null);
    setFieldErrors({});

    const parsedYear = Number(birthYear);
    const currentYear = new Date().getFullYear();
    if (!Number.isInteger(parsedYear) || currentYear - parsedYear < 16 || currentYear - parsedYear > 65) {
      setFieldErrors({
        birthYear: "Masukkan tahun lahir 4 digit yang menghasilkan usia 16 sampai 65 tahun.",
      });
      setBannerError("Periksa kembali tahun lahir Anda.");
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/profile/demographics", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          birthYear: parsedYear,
          gender,
          province,
          city,
          occupation,
          monthlySpend,
          ewallets,
          ecommerce,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setFieldErrors(data.fieldErrors || {});
        setBannerError(data.error || "Gagal menyimpan profil demografi.");
        requestAnimationFrame(() => alertRef.current?.focus());
        return;
      }

      if (mode === "onboarding") {
        router.push("/feed");
        router.refresh();
      } else {
        setSuccessMsg(data.message || "Profil demografi berhasil diperbarui.");
        router.refresh();
      }
    } catch {
      setBannerError("Koneksi terputus saat menyimpan profil.");
      requestAnimationFrame(() => alertRef.current?.focus());
    } finally {
      setIsSaving(false);
    }
  }

  const cities = PROVINCES_AND_CITIES[province] || [];

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6 rounded-xl border border-border-strong bg-surface p-5 sm:p-6">
      {isLocked && existingProfile && (
        <div className="rounded-lg border border-amber-fg/30 bg-amber-bg p-3.5 text-xs text-amber-fg">
          <p className="font-semibold">
            Kunci Cooldown 30 Hari Aktif hingga{" "}
            {new Date(existingProfile.lockedUntil).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <p className="mt-1">
            Tahun lahir, jenis kelamin, dan domisili terkunci sementara untuk menjaga kejujuran
            pencocokan responden. Anda tetap dapat memperbarui status pendidikan, pengeluaran, dan
            kebiasaan digital kapan saja.
          </p>
        </div>
      )}

      {bannerError && (
        <div
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          className="rounded-lg border border-rose-fg/40 bg-rose-bg p-3.5 text-sm font-medium text-rose-fg"
        >
          {bannerError}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-lg border border-emerald-fg/30 bg-emerald-bg p-3.5 text-sm font-medium text-emerald-fg"
        >
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="dem-birthyear" className="block text-sm font-medium text-foreground">
            Tahun lahir
          </label>
          <input
            id="dem-birthyear"
            type="number"
            min={1965}
            max={2010}
            disabled={isLocked}
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value)}
            aria-invalid={Boolean(fieldErrors.birthYear)}
            className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground tabular-nums disabled:opacity-60"
          />
          {fieldErrors.birthYear && (
            <p className="mt-1 text-xs font-medium text-rose-fg">{fieldErrors.birthYear}</p>
          )}
        </div>

        <fieldset disabled={isLocked} className="disabled:opacity-60">
          <legend className="block text-sm font-medium text-foreground">Jenis kelamin</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(
              [
                { value: "PEREMPUAN", label: "Perempuan" },
                { value: "LAKI_LAKI", label: "Laki-laki" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={isLocked}
                aria-pressed={gender === opt.value}
                onClick={() => setGender(opt.value)}
                className={`min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors ${
                  gender === opt.value
                    ? "border-primary bg-primary-soft text-foreground"
                    : "border-border-strong bg-background text-foreground hover:bg-surface-muted"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="dem-province" className="block text-sm font-medium text-foreground">
            Provinsi domisili saat ini
          </label>
          <select
            id="dem-province"
            disabled={isLocked}
            value={province}
            onChange={(e) => handleProvinceChange(e.target.value)}
            className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3 text-sm text-foreground disabled:opacity-60"
          >
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="dem-city" className="block text-sm font-medium text-foreground">
            Kota atau kabupaten
          </label>
          <select
            id="dem-city"
            disabled={isLocked}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3 text-sm text-foreground disabled:opacity-60"
          >
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="dem-occupation" className="block text-sm font-medium text-foreground">
            Status pendidikan / rumpun jurusan
          </label>
          <select
            id="dem-occupation"
            value={occupation}
            onChange={(e) => setOccupation(e.target.value)}
            className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3 text-sm text-foreground"
          >
            {OCCUPATION_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="dem-spend" className="block text-sm font-medium text-foreground">
            Rentang pengeluaran bulanan
          </label>
          <select
            id="dem-spend"
            value={monthlySpend}
            onChange={(e) => setMonthlySpend(e.target.value)}
            className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3 text-sm text-foreground"
          >
            {MONTHLY_SPEND_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-foreground">
          Dompet digital (e-wallet) yang aktif digunakan
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {EWALLET_OPTIONS.map((w) => {
            const active = ewallets.includes(w);
            return (
              <button
                key={w}
                type="button"
                aria-pressed={active}
                onClick={() => toggleTag(ewallets, setEwallets, w)}
                className={`min-h-11 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-fg"
                    : "border-border-strong bg-background text-foreground hover:bg-surface-muted"
                }`}
              >
                {w}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-foreground">
          Aplikasi e-commerce yang aktif digunakan
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {ECOMMERCE_OPTIONS.map((ec) => {
            const active = ecommerce.includes(ec);
            return (
              <button
                key={ec}
                type="button"
                aria-pressed={active}
                onClick={() => toggleTag(ecommerce, setEcommerce, ec)}
                className={`min-h-11 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-fg"
                    : "border-border-strong bg-background text-foreground hover:bg-surface-muted"
                }`}
              >
                {ec}
              </button>
            );
          })}
        </div>
      </fieldset>

      {mode === "onboarding" && (
        <p className="rounded-lg border border-border bg-surface-muted p-3 text-xs text-muted">
          Catatan aturan sistem: setelah Anda menekan tombol simpan, atribut inti (Tahun Lahir,
          Jenis Kelamin, Provinsi, dan Kota) akan dikunci selama 30 hari agar pencocokan responden
          tetap akurat dan bebas manipulasi.
        </p>
      )}

      <button
        type="submit"
        disabled={isSaving}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-fg transition-colors duration-150 hover:bg-primary-hover disabled:opacity-60"
      >
        {isSaving
          ? "Menyimpan profil..."
          : mode === "onboarding"
            ? "Simpan & Kunci Profil 30 Hari"
            : "Simpan Pembaruan Profil"}
      </button>
    </form>
  );
}
