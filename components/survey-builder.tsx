"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  calculateSurveyCost,
  ECOMMERCE_OPTIONS,
  EWALLET_OPTIONS,
  generateCompletionCode,
  MONTHLY_SPEND_OPTIONS,
  OCCUPATION_OPTIONS,
  PROVINCES_AND_CITIES,
  type Gender,
  type QuestionType,
  type SurveyMode,
  type TargetCriteria,
} from "@/lib/domain";

interface DraftQuestion {
  uid: string;
  type: QuestionType;
  text: string;
  optionsText: string;
  isReverseCoded: boolean;
}

let uidCounter = 10;
function nextUid() {
  uidCounter += 1;
  return `dq_${uidCounter}`;
}

export function SurveyBuilder({ currentBalance }: { currentBalance: number }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<SurveyMode>("NATIVE");
  const [externalUrl, setExternalUrl] = useState("");
  const [completionCode, setCompletionCode] = useState(() => generateCompletionCode());
  const [questionCountHint, setQuestionCountHint] = useState(12);
  const [copiedCode, setCopiedCode] = useState(false);

  // Step 2 state (Native)
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    {
      uid: "dq_1",
      type: "LIKERT_5",
      text: "Saya merasa fitur aplikasi ini mudah dipahami sejak penggunaan pertama.",
      optionsText: "",
      isReverseCoded: false,
    },
    {
      uid: "dq_2",
      type: "LIKERT_5",
      text: "Saya mengalami kesulitan menemukan informasi biaya layanan secara transparan.",
      optionsText: "",
      isReverseCoded: true,
    },
    {
      uid: "dq_3",
      type: "LIKERT_5",
      text: "Saya bersedia merekomendasikan layanan ini kepada teman satu kampus.",
      optionsText: "",
      isReverseCoded: false,
    },
  ]);
  const [bulkText, setBulkText] = useState("");
  const [bulkScale, setBulkScale] = useState<"LIKERT_5" | "LIKERT_7">("LIKERT_5");
  const [showBulkPanel, setShowBulkPanel] = useState(false);

  // Step 3 state (Criteria & Quota)
  const [targetRespondents, setTargetRespondents] = useState(30);
  const [minAge, setMinAge] = useState<string>("");
  const [maxAge, setMaxAge] = useState<string>("");
  const [gender, setGender] = useState<"" | Gender>("");
  const [province, setProvince] = useState<string>("");
  const [city, setCity] = useState<string>("");
  const [occupations, setOccupations] = useState<string[]>([]);
  const [monthlySpend, setMonthlySpend] = useState<string[]>([]);
  const [ewallets, setEwallets] = useState<string[]>([]);
  const [ecommerce, setEcommerce] = useState<string[]>([]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const criteria: TargetCriteria = useMemo(() => {
    const c: TargetCriteria = {};
    if (minAge.trim() !== "") c.minAge = Number(minAge);
    if (maxAge.trim() !== "") c.maxAge = Number(maxAge);
    if (gender) c.gender = gender;
    if (province) c.province = province;
    if (city) c.city = city;
    if (occupations.length > 0) c.occupations = occupations;
    if (monthlySpend.length > 0) c.monthlySpend = monthlySpend;
    if (ewallets.length > 0) c.ewallets = ewallets;
    if (ecommerce.length > 0) c.ecommerce = ecommerce;
    return c;
  }, [minAge, maxAge, gender, province, city, occupations, monthlySpend, ewallets, ecommerce]);

  const effectiveQuestionCount = mode === "NATIVE" ? Math.max(1, questions.length) : questionCountHint;

  const cost = useMemo(
    () =>
      calculateSurveyCost({
        questionCount: effectiveQuestionCount,
        targetRespondents: Math.max(5, targetRespondents || 5),
        criteria,
      }),
    [effectiveQuestionCount, targetRespondents, criteria]
  );

  const shortfall = Math.max(0, cost.totalEscrow - currentBalance);

  function toggleArrayItem(list: string[], setList: (next: string[]) => void, item: string) {
    if (list.includes(item)) {
      setList(list.filter((i) => i !== item));
    } else {
      setList([...list, item]);
    }
  }

  function handleApplyBulkPaste() {
    const lines = bulkText
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(\d+[\.\)\-]\s*|[-•]\s*)/, "").trim())
      .filter((line) => line.length >= 4);

    if (lines.length === 0) {
      setErrorMsg("Tempel minimal satu baris pernyataan (minimal 4 karakter per baris).");
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }

    const added: DraftQuestion[] = lines.map((line) => ({
      uid: nextUid(),
      type: bulkScale,
      text: line,
      optionsText: "",
      isReverseCoded: false,
    }));

    setQuestions((prev) => [...prev, ...added]);
    setBulkText("");
    setShowBulkPanel(false);
    setErrorMsg(null);
  }

  function addManualQuestion() {
    setQuestions((prev) => [
      ...prev,
      {
        uid: nextUid(),
        type: "LIKERT_5",
        text: "",
        optionsText: "Opsi A\nOpsi B",
        isReverseCoded: false,
      },
    ]);
  }

  function updateQuestion(uid: string, patch: Partial<DraftQuestion>) {
    setQuestions((prev) => prev.map((q) => (q.uid === uid ? { ...q, ...patch } : q)));
  }

  function removeQuestion(uid: string) {
    setQuestions((prev) => prev.filter((q) => q.uid !== uid));
  }

  function moveQuestion(idx: number, dir: -1 | 1) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    const copy = [...questions];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    setQuestions(copy);
  }

  function goNextFromStep1() {
    if (title.trim().length < 8) {
      setErrorMsg("Judul kuesioner minimal 8 karakter.");
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }
    if (mode === "GOOGLE_FORM" && !/^https?:\/\/.+/i.test(externalUrl.trim())) {
      setErrorMsg("Masukkan URL Google Form lengkap yang diawali https://.");
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }
    setErrorMsg(null);
    setStep(mode === "NATIVE" ? 2 : 3);
  }

  function goNextFromStep2() {
    if (questions.length < 3) {
      setErrorMsg("Mode Native membutuhkan minimal 3 butir pertanyaan.");
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      if (q.text.trim().length < 4) {
        setErrorMsg(`Pernyataan nomor ${i + 1} belum diisi lengkap.`);
        requestAnimationFrame(() => alertRef.current?.focus());
        return;
      }
      if (q.type === "MULTIPLE_CHOICE" || q.type === "CHECKBOX") {
        const opts = q.optionsText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (opts.length < 2) {
          setErrorMsg(`Pertanyaan nomor ${i + 1} membutuhkan minimal 2 baris opsi jawaban.`);
          requestAnimationFrame(() => alertRef.current?.focus());
          return;
        }
      }
    }
    setErrorMsg(null);
    setStep(3);
  }

  async function handlePublish() {
    setErrorMsg(null);
    setIsPublishing(true);
    try {
      const payload = {
        title,
        description,
        mode,
        externalUrl: mode === "GOOGLE_FORM" ? externalUrl : undefined,
        completionCode: mode === "GOOGLE_FORM" ? completionCode : undefined,
        questionCountHint: mode === "GOOGLE_FORM" ? questionCountHint : undefined,
        targetRespondents,
        criteria,
        questions:
          mode === "NATIVE"
            ? questions.map((q, idx) => ({
                orderIndex: idx,
                type: q.type,
                text: q.text.trim(),
                options:
                  q.type === "MULTIPLE_CHOICE" || q.type === "CHECKBOX"
                    ? q.optionsText
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                    : null,
                isReverseCoded: q.isReverseCoded,
              }))
            : undefined,
      };

      const res = await fetch("/api/surveys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || "Gagal mempublikasikan survei.");
        requestAnimationFrame(() => alertRef.current?.focus());
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat mempublikasikan survei.");
      requestAnimationFrame(() => alertRef.current?.focus());
    } finally {
      setIsPublishing(false);
    }
  }

  const availableCities = province ? PROVINCES_AND_CITIES[province] || [] : [];

  return (
    <div className="space-y-6 pb-28">
      {/* Stepper Header */}
      <ol
        aria-label="Langkah pembuatan kuesioner"
        className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-surface p-2"
      >
        {[
          { num: 1 as const, label: "1. Detail & Mode" },
          {
            num: 2 as const,
            label: mode === "NATIVE" ? "2. Susun Butir" : "2. (Lewati di GForm)",
          },
          { num: 3 as const, label: "3. Target & Escrow" },
        ].map((s) => {
          const active = step === s.num;
          const disabled = s.num === 2 && mode === "GOOGLE_FORM";
          return (
            <li key={s.num}>
              <button
                type="button"
                disabled={disabled}
                aria-current={active ? "step" : undefined}
                onClick={() => {
                  if (s.num === 1) setStep(1);
                  if (s.num === 2 && mode === "NATIVE") goNextFromStep1();
                  if (s.num === 3) {
                    if (mode === "GOOGLE_FORM") goNextFromStep1();
                    else if (step === 2) goNextFromStep2();
                    else if (title.trim().length >= 8) setStep(3);
                  }
                }}
                className={`flex min-h-11 w-full items-center justify-center rounded-lg px-2 text-center text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary text-primary-fg"
                    : "text-foreground hover:bg-surface-muted disabled:opacity-40"
                }`}
              >
                {s.label}
              </button>
            </li>
          );
        })}
      </ol>

      {errorMsg && (
        <div
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          className="rounded-xl border border-rose-fg/40 bg-rose-bg p-4 text-sm font-medium text-rose-fg"
        >
          {errorMsg}
        </div>
      )}

      {step === 1 && (
        <section className="space-y-5 rounded-xl border border-border-strong bg-surface p-5 sm:p-6">
          <div>
            <label htmlFor="srv-title" className="block text-sm font-bold text-foreground">
              Judul singkat penelitian
            </label>
            <input
              id="srv-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Pengaruh Ulasan Video Pendek terhadap Keputusan Pembelian Produk Skincare"
              className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground placeholder:text-muted"
            />
          </div>

          <div>
            <label htmlFor="srv-desc" className="block text-sm font-medium text-foreground">
              Pengantar singkat untuk responden (opsional, jangan tulis syarat demografi rahasia)
            </label>
            <textarea
              id="srv-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Penelitian skripsi S1 Manajemen. Seluruh jawaban bersifat anonim untuk keperluan olah data akademik."
              className="mt-1.5 block w-full rounded-lg border border-border-strong bg-background p-3 text-sm text-foreground placeholder:text-muted"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-bold text-foreground">Pilih mode pengumpulan</legend>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={mode === "NATIVE"}
                onClick={() => setMode("NATIVE")}
                className={`flex min-h-14 flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                  mode === "NATIVE"
                    ? "border-primary bg-primary-soft"
                    : "border-border-strong bg-background hover:bg-surface-muted"
                }`}
              >
                <span className="rounded bg-emerald-bg px-2 py-0.5 text-[11px] font-bold text-emerald-fg">
                  Direkomendasikan
                </span>
                <span className="mt-2 text-sm font-bold text-foreground">
                  Mode Native Form Builder
                </span>
                <span className="mt-1 text-xs text-muted">
                  Mendukung Bulk Paste, Attention Check otomatis, deteksi straight-lining, dan
                  ekspor angka Likert siap masuk SPSS/R.
                </span>
              </button>

              <button
                type="button"
                aria-pressed={mode === "GOOGLE_FORM"}
                onClick={() => setMode("GOOGLE_FORM")}
                className={`flex min-h-14 flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                  mode === "GOOGLE_FORM"
                    ? "border-primary bg-primary-soft"
                    : "border-border-strong bg-background hover:bg-surface-muted"
                }`}
              >
                <span className="rounded bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-foreground">
                  Mode Hibrida
                </span>
                <span className="mt-2 text-sm font-bold text-foreground">
                  Tautkan Google Form Eksternal
                </span>
                <span className="mt-1 text-xs text-muted">
                  Gunakan formulir yang sudah ada dengan Completion Code unik dan timer batas baca
                  minimal.
                </span>
              </button>
            </div>
          </fieldset>

          {mode === "GOOGLE_FORM" && (
            <div className="space-y-4 rounded-xl border border-border bg-surface-muted p-4">
              <div>
                <label htmlFor="srv-gurl" className="block text-sm font-medium text-foreground">
                  URL Google Form Anda
                </label>
                <input
                  id="srv-gurl"
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://docs.google.com/forms/d/e/.../viewform"
                  className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="srv-ghint" className="block text-sm font-medium text-foreground">
                    Jumlah pertanyaan di Google Form
                  </label>
                  <input
                    id="srv-ghint"
                    type="number"
                    min={1}
                    max={150}
                    value={questionCountHint}
                    onChange={(e) => setQuestionCountHint(Math.max(1, Number(e.target.value)))}
                    className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground tabular-nums"
                  />
                </div>

                <div>
                  <span className="block text-sm font-medium text-foreground">
                    Completion Code (tempel di pesan penutup Google Form)
                  </span>
                  <div className="mt-1.5 flex items-center gap-2">
                    <code className="flex min-h-11 flex-1 items-center rounded-lg border border-border-strong bg-background px-3.5 text-sm font-bold text-foreground">
                      {completionCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(completionCode);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 2000);
                      }}
                      className="min-h-11 rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:bg-background"
                    >
                      {copiedCode ? "Tersalin" : "Salin Kode"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={goNextFromStep1}
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
            >
              {mode === "NATIVE" ? "Lanjut Susun Pertanyaan" : "Lanjut Target Demografi & Escrow"}
            </button>
          </div>
        </section>
      )}

      {step === 2 && mode === "NATIVE" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-strong bg-surface p-4">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Daftar Pernyataan ({questions.length} butir)
              </h2>
              <p className="text-xs text-muted">
                Sistem otomatis menyisipkan 1-2 baris Attention Check acak di tengah kuesioner saat
                responden membuka sesi.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-expanded={showBulkPanel}
                onClick={() => setShowBulkPanel((v) => !v)}
                className="inline-flex min-h-11 items-center rounded-lg border border-primary bg-primary-soft px-3.5 text-xs font-bold text-primary-text hover:bg-primary hover:text-primary-fg"
              >
                {showBulkPanel ? "Tutup Panel Tempel Massal" : "Tempel Massal (Bulk Paste)"}
              </button>
              <button
                type="button"
                onClick={addManualQuestion}
                className="inline-flex min-h-11 items-center rounded-lg border border-border-strong bg-background px-3.5 text-xs font-semibold text-foreground hover:bg-surface-muted"
              >
                + Tambah Manual
              </button>
            </div>
          </div>

          {showBulkPanel && (
            <div className="rounded-xl border border-primary bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="bulk-paste-area" className="text-sm font-bold text-foreground">
                  Tempel daftar pernyataan dari Word atau Excel (1 baris = 1 butir Likert)
                </label>
                <select
                  aria-label="Pilih skala untuk tempel massal"
                  value={bulkScale}
                  onChange={(e) => setBulkScale(e.target.value as "LIKERT_5" | "LIKERT_7")}
                  className="min-h-11 rounded-lg border border-border-strong bg-background px-3 text-xs font-semibold text-foreground"
                >
                  <option value="LIKERT_5">Skala Likert 1 - 5</option>
                  <option value="LIKERT_7">Skala Likert 1 - 7</option>
                </select>
              </div>
              <textarea
                id="bulk-paste-area"
                rows={5}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={
                  "1. Saya sering memeriksa ulasan pembeli sebelum checkout.\n2. Gratis ongkir memengaruhi jumlah barang di keranjang saya.\n3. Saya jarang membeli produk tanpa diskon."
                }
                className="mt-2.5 block w-full rounded-lg border border-border-strong bg-background p-3 text-sm text-foreground placeholder:text-muted"
              />
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleApplyBulkPaste}
                  className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
                >
                  Pecah Menjadi Kartu Pertanyaan
                </button>
              </div>
            </div>
          )}

          <ol className="space-y-3">
            {questions.map((q, idx) => (
              <li
                key={q.uid}
                className="rounded-xl border border-border-strong bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-muted tabular-nums">
                    Butir #{idx + 1}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={`qtype-${q.uid}`} className="sr-only">
                      Tipe pertanyaan #{idx + 1}
                    </label>
                    <select
                      id={`qtype-${q.uid}`}
                      value={q.type}
                      onChange={(e) =>
                        updateQuestion(q.uid, { type: e.target.value as QuestionType })
                      }
                      className="min-h-11 rounded-lg border border-border-strong bg-background px-2.5 text-xs font-semibold text-foreground"
                    >
                      <option value="LIKERT_5">Skala Likert 1-5</option>
                      <option value="LIKERT_7">Skala Likert 1-7</option>
                      <option value="MULTIPLE_CHOICE">Pilihan Ganda</option>
                      <option value="CHECKBOX">Kotak Centang</option>
                      <option value="SHORT_TEXT">Isian Singkat</option>
                    </select>

                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Geser naik butir ${idx + 1}`}
                      onClick={() => moveQuestion(idx, -1)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border-strong bg-background text-xs font-bold text-foreground hover:bg-surface-muted disabled:opacity-40"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === questions.length - 1}
                      aria-label={`Geser turun butir ${idx + 1}`}
                      onClick={() => moveQuestion(idx, 1)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border-strong bg-background text-xs font-bold text-foreground hover:bg-surface-muted disabled:opacity-40"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      disabled={questions.length <= 1}
                      aria-label={`Hapus butir ${idx + 1}`}
                      onClick={() => removeQuestion(q.uid)}
                      className="inline-flex min-h-11 items-center rounded-lg border border-rose-fg/40 bg-rose-bg px-3 text-xs font-semibold text-rose-fg disabled:opacity-40"
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                <div className="mt-3">
                  <label htmlFor={`qtext-${q.uid}`} className="sr-only">
                    Bunyi pernyataan #{idx + 1}
                  </label>
                  <input
                    id={`qtext-${q.uid}`}
                    type="text"
                    value={q.text}
                    onChange={(e) => updateQuestion(q.uid, { text: e.target.value })}
                    placeholder="Tulis kalimat pernyataan atau pertanyaan..."
                    className="block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground"
                  />
                </div>

                {(q.type === "MULTIPLE_CHOICE" || q.type === "CHECKBOX") && (
                  <div className="mt-3">
                    <label
                      htmlFor={`qopts-${q.uid}`}
                      className="block text-xs font-medium text-muted"
                    >
                      Opsi jawaban (tulis 1 opsi per baris)
                    </label>
                    <textarea
                      id={`qopts-${q.uid}`}
                      rows={3}
                      value={q.optionsText}
                      onChange={(e) => updateQuestion(q.uid, { optionsText: e.target.value })}
                      className="mt-1 block w-full rounded-lg border border-border-strong bg-background p-2.5 text-xs text-foreground"
                    />
                  </div>
                )}

                {(q.type === "LIKERT_5" || q.type === "LIKERT_7") && (
                  <div className="mt-3 flex items-center justify-between">
                    <label
                      htmlFor={`qrev-${q.uid}`}
                      className="inline-flex min-h-11 items-center gap-2 text-xs font-medium text-foreground"
                    >
                      <input
                        id={`qrev-${q.uid}`}
                        type="checkbox"
                        checked={q.isReverseCoded}
                        onChange={(e) =>
                          updateQuestion(q.uid, { isReverseCoded: e.target.checked })
                        }
                        className="h-4 w-4 accent-primary"
                      />
                      <span>
                        Pernyataan negatif (Reverse-Coded: otomatis sertakan kolom skor terbalik di
                        ekspor SPSS/Excel)
                      </span>
                    </label>
                  </div>
                )}
              </li>
            ))}
          </ol>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex min-h-12 items-center rounded-lg border border-border-strong bg-surface px-5 text-sm font-semibold text-foreground hover:bg-surface-muted"
            >
              Kembali
            </button>
            <button
              type="button"
              onClick={goNextFromStep2}
              className="inline-flex min-h-12 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
            >
              Lanjut Target Demografi & Escrow
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-5 rounded-xl border border-border-strong bg-surface p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              Kriteria Responden & Kuota Sampel
            </h2>
            <p className="mt-1 text-xs text-muted">
              Kosongkan filter yang tidak diperlukan agar jangkauan responden lebih luas dan
              multiplier poin tetap hemat (1,0x). Kriteria ini bersifat rahasia (Zero-Leak).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="crit-quota" className="block text-sm font-bold text-foreground">
                Target jumlah responden
              </label>
              <input
                id="crit-quota"
                type="number"
                min={5}
                max={1000}
                value={targetRespondents}
                onChange={(e) => setTargetRespondents(Math.max(5, Number(e.target.value)))}
                className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm font-bold text-foreground tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="crit-minage" className="block text-sm font-medium text-foreground">
                Usia minimum (opsional)
              </label>
              <input
                id="crit-minage"
                type="number"
                min={16}
                max={65}
                value={minAge}
                onChange={(e) => setMinAge(e.target.value)}
                placeholder="Semua usia"
                className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="crit-maxage" className="block text-sm font-medium text-foreground">
                Usia maksimum (opsional)
              </label>
              <input
                id="crit-maxage"
                type="number"
                min={16}
                max={65}
                value={maxAge}
                onChange={(e) => setMaxAge(e.target.value)}
                placeholder="Semua usia"
                className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3.5 text-sm text-foreground tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="crit-gender" className="block text-sm font-medium text-foreground">
                Filter jenis kelamin
              </label>
              <select
                id="crit-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as "" | Gender)}
                className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3 text-sm text-foreground"
              >
                <option value="">Semua jenis kelamin</option>
                <option value="PEREMPUAN">Hanya Perempuan</option>
                <option value="LAKI_LAKI">Hanya Laki-laki</option>
              </select>
            </div>

            <div>
              <label htmlFor="crit-prov" className="block text-sm font-medium text-foreground">
                Filter provinsi
              </label>
              <select
                id="crit-prov"
                value={province}
                onChange={(e) => {
                  setProvince(e.target.value);
                  setCity("");
                }}
                className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3 text-sm text-foreground"
              >
                <option value="">Seluruh Indonesia</option>
                {Object.keys(PROVINCES_AND_CITIES).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="crit-city" className="block text-sm font-medium text-foreground">
                Filter kota spesifik (2,0x)
              </label>
              <select
                id="crit-city"
                disabled={!province}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3 text-sm text-foreground disabled:opacity-50"
              >
                <option value="">Semua kota di provinsi</option>
                {availableCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-foreground">
              Filter status pendidikan / rumpun (opsional)
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {OCCUPATION_OPTIONS.map((occ) => {
                const active = occupations.includes(occ);
                return (
                  <button
                    key={occ}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleArrayItem(occupations, setOccupations, occ)}
                    className={`min-h-11 rounded-lg border px-3 text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary text-primary-fg"
                        : "border-border-strong bg-background text-foreground hover:bg-surface-muted"
                    }`}
                  >
                    {occ}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-foreground">
              Filter pengeluaran bulanan (opsional)
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {MONTHLY_SPEND_OPTIONS.map((sp) => {
                const active = monthlySpend.includes(sp);
                return (
                  <button
                    key={sp}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleArrayItem(monthlySpend, setMonthlySpend, sp)}
                    className={`min-h-11 rounded-lg border px-3 text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary text-primary-fg"
                        : "border-border-strong bg-background text-foreground hover:bg-surface-muted"
                    }`}
                  >
                    {sp}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <fieldset>
              <legend className="text-sm font-medium text-foreground">
                Pengguna E-Wallet (minimal salah satu)
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {EWALLET_OPTIONS.map((w) => {
                  const active = ewallets.includes(w);
                  return (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleArrayItem(ewallets, setEwallets, w)}
                      className={`min-h-11 rounded-lg border px-3 text-xs font-medium transition-colors ${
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
                Pengguna E-Commerce (minimal salah satu)
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {ECOMMERCE_OPTIONS.map((ec) => {
                  const active = ecommerce.includes(ec);
                  return (
                    <button
                      key={ec}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleArrayItem(ecommerce, setEcommerce, ec)}
                      className={`min-h-11 rounded-lg border px-3 text-xs font-medium transition-colors ${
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
          </div>

          <div className="flex justify-start pt-2">
            <button
              type="button"
              onClick={() => setStep(mode === "NATIVE" ? 2 : 1)}
              className="inline-flex min-h-11 items-center rounded-lg border border-border-strong bg-background px-4 text-xs font-semibold text-foreground hover:bg-surface-muted"
            >
              Kembali ke Langkah Sebelumnya
            </button>
          </div>
        </section>
      )}

      {/* Sticky Bottom Cost Summary Panel (design.md 3.3) */}
      <div className="sticky bottom-16 z-20 rounded-xl border border-border-strong bg-surface p-4 shadow-md md:bottom-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <dl className="grid grid-cols-3 gap-3 text-xs sm:gap-6">
            <div>
              <dt className="text-muted">Poin/Responden</dt>
              <dd className="mt-0.5 text-sm font-bold text-foreground tabular-nums">
                {cost.pointsPerResponse} Poin
              </dd>
            </div>
            <div>
              <dt className="text-muted">Multiplier</dt>
              <dd className="mt-0.5 text-sm font-bold text-amber-fg tabular-nums">
                {cost.rarityMultiplier.toFixed(1)}x ({cost.activeFilters} filter)
              </dd>
            </div>
            <div>
              <dt className="text-muted">Total Escrow</dt>
              <dd className="mt-0.5 text-base font-bold text-primary-text tabular-nums">
                {cost.totalEscrow.toLocaleString("id-ID")} Poin
              </dd>
            </div>
          </dl>

          <div className="flex items-center gap-2">
            {shortfall > 0 ? (
              <Link
                href={`/wallet?shortfall=${shortfall}`}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-amber-solid px-4 text-xs font-bold text-amber-solid-fg hover:opacity-95 sm:w-auto"
              >
                Top-up Kekurangan {shortfall} Poin (QRIS)
              </Link>
            ) : step === 3 ? (
              <button
                type="button"
                disabled={isPublishing}
                onClick={handlePublish}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover disabled:opacity-60 sm:w-auto"
              >
                {isPublishing ? "Mengunci Escrow..." : "Publikasikan & Kunci Escrow"}
              </button>
            ) : (
              <span className="text-xs font-medium text-muted tabular-nums">
                Saldo Anda: {currentBalance} Poin (Cukup)
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
