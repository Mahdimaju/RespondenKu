"use client";

import { useState } from "react";
import Link from "next/link";
import { BASE_POINT } from "@/lib/domain";

type FilterPreset = {
  id: "general" | "targeted" | "specific";
  label: string;
  detail: string;
  multiplier: 1 | 1.5 | 2;
};

const PRESETS: FilterPreset[] = [
  {
    id: "general",
    label: "Umum (0-1 filter)",
    detail: "Contoh: seluruh mahasiswa aktif tanpa syarat kota khusus",
    multiplier: 1,
  },
  {
    id: "targeted",
    label: "Terarah (2-3 filter)",
    detail: "Contoh: usia 20-24 tahun + pengguna GoPay + belanja di Shopee",
    multiplier: 1.5,
  },
  {
    id: "specific",
    label: "Spesifik (>3 filter / kota tertentu)",
    detail: "Contoh: domisili Kota Surabaya + pengeluaran + jurusan tertentu",
    multiplier: 2,
  },
];

export function PointCalculator() {
  const [questionCount, setQuestionCount] = useState(20);
  const [targetRespondents, setTargetRespondents] = useState(100);
  const [presetId, setPresetId] = useState<FilterPreset["id"]>("targeted");

  const activePreset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  const pointsPerRespondent = Math.ceil(
    (BASE_POINT + questionCount * 0.5) * activePreset.multiplier
  );
  const totalEscrow = pointsPerRespondent * targetRespondents;
  const minSeconds = Math.ceil(questionCount * 2.5);
  const surveysToFillForBarter = Math.ceil(totalEscrow / 15);

  return (
    <section
      id="kalkulator"
      aria-labelledby="calc-heading"
      className="rounded-xl border border-border-strong bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <div>
          <h2 id="calc-heading" className="text-lg font-bold text-foreground">
            Kalkulator Poin & Escrow
          </h2>
          <p className="text-xs text-muted">
            Simulasikan kebutuhan poin sebelum memasang kuesioner
          </p>
        </div>
        <span className="rounded-md bg-amber-bg px-2.5 py-1 text-xs font-semibold text-amber-fg tabular-nums">
          Base {BASE_POINT} poin + 0,5/item
        </span>
      </div>

      <div className="mt-5 space-y-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="calc-questions" className="text-sm font-medium text-foreground">
              Jumlah butir pertanyaan
            </label>
            <span className="text-sm font-bold text-foreground tabular-nums">
              {questionCount} butir
            </span>
          </div>
          <input
            id="calc-questions"
            type="range"
            min={5}
            max={60}
            step={1}
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="mt-2 h-2 w-full accent-primary"
          />
          <div className="mt-1 flex justify-between text-xs text-muted tabular-nums">
            <span>5 butir</span>
            <span>Batas baca minimal: {minSeconds} detik</span>
            <span>60 butir</span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="calc-respondents" className="text-sm font-medium text-foreground">
              Target responden valid
            </label>
            <span className="text-sm font-bold text-foreground tabular-nums">
              {targetRespondents} orang
            </span>
          </div>
          <input
            id="calc-respondents"
            type="range"
            min={10}
            max={400}
            step={5}
            value={targetRespondents}
            onChange={(e) => setTargetRespondents(Number(e.target.value))}
            className="mt-2 h-2 w-full accent-primary"
          />
          <div className="mt-1 flex justify-between text-xs text-muted tabular-nums">
            <span>10 orang</span>
            <span>150 (umum skripsi)</span>
            <span>400 orang</span>
          </div>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-foreground">
            Tingkat kekhususan kriteria responden (Rarity Multiplier)
          </legend>
          <div className="mt-2 grid grid-cols-1 gap-2">
            {PRESETS.map((preset) => {
              const selected = preset.id === presetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPresetId(preset.id)}
                  className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors duration-150 ${
                    selected
                      ? "border-primary bg-primary-soft text-foreground"
                      : "border-border bg-background text-foreground hover:bg-surface-muted"
                  }`}
                >
                  <span>
                    <span className="block text-sm font-semibold">{preset.label}</span>
                    <span className="block text-xs text-muted">{preset.detail}</span>
                  </span>
                  <span className="shrink-0 rounded bg-amber-bg px-2 py-0.5 text-xs font-bold text-amber-fg tabular-nums">
                    {preset.multiplier.toFixed(1)}x
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="rounded-lg border border-border bg-surface-muted p-4">
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-muted">Hadiah per responden</dt>
              <dd className="mt-0.5 text-xl font-bold text-foreground tabular-nums">
                {pointsPerRespondent} poin
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Total kunci Escrow</dt>
              <dd className="mt-0.5 text-xl font-bold text-primary-text tabular-nums">
                {totalEscrow.toLocaleString("id-ID")} poin
              </dd>
            </div>
          </dl>
          <p className="mt-3 border-t border-border pt-2.5 text-xs text-muted">
            Bisa dikumpulkan gratis dengan mengisi sekitar{" "}
            <strong className="font-semibold text-foreground tabular-nums">
              {surveysToFillForBarter} kuesioner
            </strong>{" "}
            mahasiswa lain, atau lewat jalur cepat Top-up QRIS mulai Rp15.000.
          </p>
        </div>

        <Link
          href="/login?tab=register"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg transition-colors duration-150 hover:bg-primary-hover active:scale-[0.99]"
        >
          Pasang Kuesioner & Kunci Escrow
        </Link>
      </div>
    </section>
  );
}
