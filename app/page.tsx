import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { PointCalculator } from "@/components/point-calculator";

async function HeaderAuthAction() {
  const user = await getCurrentUser();
  if (user) {
    return (
      <Link
        href={user.profile ? "/feed" : "/onboarding"}
        className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-fg transition-colors duration-150 hover:bg-primary-hover active:scale-[0.99] sm:px-4 sm:text-sm"
      >
        <span>Buka Feed</span>
        <span className="ml-1 hidden sm:inline">({user.pointsBalance} Poin)</span>
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/login"
        className="hidden min-h-11 items-center justify-center rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-surface-muted sm:inline-flex"
      >
        Masuk
      </Link>
      <Link
        href="/login?tab=register"
        className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-fg transition-colors duration-150 hover:bg-primary-hover sm:px-4 sm:text-sm"
      >
        Masuk / Daftar
      </Link>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <BrandMark href="/" />
          <nav aria-label="Navigasi utama" className="hidden items-center gap-5 md:flex">
            <a
              href="#kalkulator"
              className="inline-flex min-h-11 items-center text-sm font-medium text-muted transition-colors hover:text-foreground"
            >
              Kalkulator Poin
            </a>
            <a
              href="#perbandingan"
              className="inline-flex min-h-11 items-center text-sm font-medium text-muted transition-colors hover:text-foreground"
            >
              Perbandingan Metode
            </a>
            <a
              href="#validasi"
              className="inline-flex min-h-11 items-center text-sm font-medium text-muted transition-colors hover:text-foreground"
            >
              Gerbang Anti-Curang
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Suspense
              fallback={
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg"
                >
                  Masuk
                </Link>
              }
            >
              <HeaderAuthAction />
            </Suspense>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7 lg:pt-2">
              <h1 className="text-3xl font-bold leading-tight text-foreground sm:text-4xl lg:text-[2.65rem]">
                Tukar waktu luang jadi responden skripsi yang tepat sasaran dan lolos uji validitas.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
                Berhenti menyebar tautan kuesioner di grup chat yang diabaikan atau diisi asal klik.
                Di RespondenKu, mahasiswa mengisi survei yang cocok dengan profilnya untuk menabung
                poin, lalu menukar poin tersebut dengan responden terverifikasi siap olah di SPSS
                maupun R.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/login?tab=register"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-fg transition-colors duration-150 hover:bg-primary-hover active:scale-[0.99]"
                >
                  <span>Daftar & Klaim 20 Poin Awal</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14M13 5l7 7-7 7" />
                  </svg>
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border-strong bg-surface px-5 py-3 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-surface-muted"
                >
                  Coba Akun Demo Kampus
                </Link>
              </div>

              <dl className="mt-9 grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-semibold text-muted">Saringan Tanpa Bocor</dt>
                  <dd className="mt-1 text-sm font-medium text-foreground">
                    Syarat demografi dicocokkan diam-diam dari profil yang dikunci 30 hari.
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-muted">Rumus Batas Baca</dt>
                  <dd className="mt-1 text-sm font-medium text-foreground tabular-nums">
                    Respons di bawah 2,5 detik per item ditolak otomatis oleh server.
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-muted">Ekspor Numerik Bersih</dt>
                  <dd className="mt-1 text-sm font-medium text-foreground">
                    Unduh .csv atau .xlsx lengkap kode angka Likert dan pembalik item negatif.
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-5">
              <PointCalculator />
            </div>
          </div>
        </section>

        <section
          id="perbandingan"
          aria-labelledby="compare-heading"
          className="border-y border-border bg-surface py-12 lg:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 id="compare-heading" className="text-2xl font-bold text-foreground sm:text-3xl">
                Mengapa sebar tautan di grup chat sering merusak hasil Bab 4
              </h2>
              <p className="mt-2 text-sm text-muted sm:text-base">
                Perbandingan mekanisme pengumpulan sampel antara grup pesan instan dan sistem
                barter berjaminan escrow.
              </p>
            </div>

            <div className="mt-7 overflow-hidden rounded-xl border border-border">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-muted">
                    <th scope="col" className="px-4 py-3.5 font-semibold text-foreground">
                      Aspek Pengumpulan Data
                    </th>
                    <th scope="col" className="px-4 py-3.5 font-semibold text-muted">
                      Sebar Tautan Manual di Grup Chat
                    </th>
                    <th scope="col" className="px-4 py-3.5 font-semibold text-primary-text">
                      Sistem Barter & Escrow RespondenKu
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <th scope="row" className="px-4 py-3.5 font-medium text-foreground">
                      Motivasi responden
                    </th>
                    <td className="px-4 py-3.5 text-muted">
                      Mengisi karena sungkan atau diabaikan sama sekali
                    </td>
                    <td className="px-4 py-3.5 text-foreground">
                      Mendapat poin pasti untuk dipakai saat menyebar survei sendiri
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-3.5 font-medium text-foreground">
                      Kesesuaian kriteria sampel
                    </th>
                    <td className="px-4 py-3.5 text-muted">
                      Responden bisa mengaku sesuai kriteria di halaman pembuka
                    </td>
                    <td className="px-4 py-3.5 text-foreground">
                      Hanya muncul di feed akun yang profil terkuncinya cocok 100 persen
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-3.5 font-medium text-foreground">
                      Pencegahan asal klik
                    </th>
                    <td className="px-4 py-3.5 text-muted">
                      Peneliti harus menyortir satu per satu jawaban seragam di Excel
                    </td>
                    <td className="px-4 py-3.5 text-foreground">
                      Server menolak speeding, gagal attention check, dan straight-lining sebelum kuota terpotong
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-3.5 font-medium text-foreground">
                      Format data akhir
                    </th>
                    <td className="px-4 py-3.5 text-muted">
                      Teks label panjang yang harus dikodekan ulang secara manual
                    </td>
                    <td className="px-4 py-3.5 text-foreground">
                      Angka Likert 1-5 atau 1-7 beserta kolom skor terbalik (_REV) dan demografi anonim
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section
          id="validasi"
          aria-labelledby="gates-heading"
          className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 id="gates-heading" className="text-2xl font-bold text-foreground sm:text-3xl">
                Empat penjaga kualitas di sisi server
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                Saldo peneliti disimpan di rekening escrow survei dan hanya cair satu per satu
                ketika jawaban responden melewati seluruh pemeriksaan server. Jika survei ditutup
                lebih awal, sisa poin otomatis kembali ke dompet peneliti.
              </p>
            </div>

            <ol className="space-y-4 lg:col-span-8">
              <li className="rounded-xl border border-border bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-foreground">
                    1. Timer Kewajaran Baca (Speeding Detection)
                  </h3>
                  <span className="rounded bg-surface-muted px-2.5 py-1 text-xs font-semibold text-foreground tabular-nums">
                    T_min = Jumlah Item x 2,5 detik
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  Waktu mulai dicatat oleh server saat sesi dibuka, bukan dari jam peramban klien.
                  Pengisian 20 pernyataan yang dikirim di bawah 50 detik otomatis ditolak dan
                  mengurangi Trust Score pengisi sebesar 10 poin.
                </p>
              </li>

              <li className="rounded-xl border border-border bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-foreground">
                    2. Penyisipan Attention Check Otomatis
                  </h3>
                  <span className="rounded bg-emerald-bg px-2.5 py-1 text-xs font-semibold text-emerald-fg">
                    1-2 baris acak per sesi
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  Pada Mode Native, sistem menyisipkan instruksi uji ketelitian di tengah daftar
                  pernyataan tanpa perlu dibuat manual oleh peneliti. Kunci jawaban disimpan
                  tersendiri di server.
                </p>
              </li>

              <li className="rounded-xl border border-border bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-foreground">
                    3. Deteksi Pola Garis Lurus (Straight-Lining)
                  </h3>
                  <span className="rounded bg-amber-bg px-2.5 py-1 text-xs font-semibold text-amber-fg tabular-nums">
                    Blok Likert &gt;= 10 item
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  Bila responden memilih angka identik pada seluruh pernyataan skala Likert
                  (variansi nol), sistem menandai respons sebagai straight-lining sehingga kuota
                  dan saldo escrow peneliti tetap utuh.
                </p>
              </li>

              <li className="rounded-xl border border-border bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-foreground">
                    4. Mode Hibrida Google Form & Anti-Sybil
                  </h3>
                  <span className="rounded bg-surface-muted px-2.5 py-1 text-xs font-semibold text-foreground">
                    Completion Code + Batas IP
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  Sudah telanjur menyusun kuesioner di Google Form? Tautkan formulir eksternal Anda
                  dengan kode penyelesaian unik dan perlindungan batas maksimal 2 akun per jaringan
                  IP dalam 24 jam.
                </p>
              </li>
            </ol>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-semibold text-foreground">RespondenKu (MVP Fase 1 Beta Kampus)</p>
            <p className="mt-0.5 text-xs">
              Data profil responden dianonimkan saat ekspor; nama dan alamat email tidak pernah
              dibagikan ke peneliti.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a href="#kalkulator" className="min-h-11 inline-flex items-center hover:text-foreground">
              Kalkulator
            </a>
            <a href="#validasi" className="min-h-11 inline-flex items-center hover:text-foreground">
              Aturan Validasi
            </a>
            <Link href="/login" className="min-h-11 inline-flex items-center font-medium text-primary-text hover:underline">
              Masuk / Daftar
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
