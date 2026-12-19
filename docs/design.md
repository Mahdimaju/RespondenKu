# System & UI/UX Design Document (`design.md`)

## Platform Barter & Matching Responden Kuesioner (**RespondenKu**)

| Atribut | Detail |
| :--- | :--- |
| **Referensi Dokumen** | `prd.md` (v1.0 MVP) |
| **Target Perangkat** | Mobile-First Web App (80% Mobile, 20% Desktop) |
| **Design System** | Tailwind CSS + shadcn/ui |
| **Arsitektur** | Next.js App Router (Fullstack Monolith) + PostgreSQL |

---

## 1. Prinsip Desain & Identitas Visual

Karena target utama adalah mahasiswa yang sering mengisi kuesioner di sela waktu luang lewat ponsel, antarmuka harus terasa **ringan, cepat, bebas distraksi, dan tepercaya**.

### 1.1 Prinsip Utama
1. **Thumb-Friendly (Ramah Ibu Jari):** Semua tombol skala Likert (1–5 / 1–7) dan tombol aksi utama memiliki tinggi minimal `44px` (`h-11` atau `h-12`) agar nyaman diklik satu tangan.
2. **Transparansi Poin & Status:** Saldo poin, progres kuota responden, dan status *escrow* selalu terlihat jelas tanpa harus mencari di menu tersembunyi.
3. **Zero-Leak Criteria:** UI *feed* kuesioner dirancang sedemikian rupa agar tidak membocorkan kriteria demografi rahasia milik peneliti.

### 1.2 Palet Warna & Tipografi
* **Font Utama:** `Plus Jakarta Sans` (Heading) & `Inter` (Body & Angka).
* **Primary (Indigo `#4F46E5`):** Tombol aksi utama, indikator progres, dan fokus input.
* **Accent / Poin (Amber `#F59E0B`):** Lencana poin (*badge*), ikon koin, dan tombol *Fast-Track* Top-up.
* **Success (Emerald `#10B981`):** Status respons `VALID`, kuota terpenuhi, dan *Trust Score* sehat (80–100).
* **Danger (Rose `#EF4444`):** Peringatan pelanggaran (*speeding* / gagal *attention check*), *Trust Score* rendah.
* **Background:** `#F8FAFC` (Slate 50) dengan kartu putih bersih `#FFFFFF` dan border halus `#E2E8F0`.

---

## 2. Arsitektur Informasi & Sitemap

```text
/ (Landing Page - Penjelasan singkat, Kalkulator Poin, CTA Daftar)
├── /login (Google OAuth & Email)
├── /onboarding (Wajib 1x: Pengisian Profil Demografi & Kunci 30 Hari)
└── /(app) [Protected Routes - Bottom Nav di Mobile / Sidebar di Desktop]
    ├── /feed (Beranda: Daftar kuesioner cocok & filter cepat)
    ├── /surveys/[id]/take (Mode Fokus Pengisian Kuesioner)
    ├── /surveys/create (Native Form Builder + Mode Google Form + Escrow Calc)
    ├── /dashboard (Daftar kuesioner milik sendiri, progres kuota, ekspor CSV/XLSX)
    ├── /wallet (Saldo Poin, Riwayat Transaksi, Top-up QRIS)
    └── /profile (Profil Demografi, Status Cooldown, Trust Score)
```

---

## 3. Wireframe & Spesifikasi UI Halaman Utama

### 3.1 Halaman Feed Kuesioner (`/feed`)
Menampilkan kuesioner yang sudah lolos *silent matching* dengan profil pengguna.

```text
+------------------------------------------+
| [Logo] RespondenKu      [★ 45 Poin] [👤] |
+------------------------------------------+
| Trust Score: 100/100 (Sangat Baik)       |
|                                          |
| Kuesioner Cocok Untukmu (4)              |
|                                          |
| +--------------------------------------+ |
| | [⚡ Native Verified]      [+15 Poin] | |
| | Pengaruh Paylater terhadap Perilaku  | |
| | Konsumtif Mahasiswa                  | |
| | ⏱ ~3 menit  •  📝 20 Pertanyaan      | |
| | [        Isi Kuesioner ->          ] | |
| +--------------------------------------+ |
|                                          |
| +--------------------------------------+ |
| | [🔗 Google Form]          [+10 Poin] | |
| | Kepuasan Pengguna Aplikasi E-Wallet  | |
| | ⏱ ~2 menit  •  📝 12 Pertanyaan      | |
| | [        Isi Kuesioner ->          ] | |
| +--------------------------------------+ |
|                                          |
| [ Feed ]  [ + Buat ]  [ Surveiku ] [ Rp ]| <-- Bottom Navigation
+------------------------------------------+
```

### 3.2 Halaman Pengisian Kuesioner Native (`/surveys/[id]/take`)
Menggunakan mode *focus view* (tanpa *bottom navigation*) agar responden tidak terdistraksi. Pertanyaan ditampilkan per grup kecil (misal 3–5 item per halaman) untuk mempercepat alur.

```text
+------------------------------------------+
| [X] Batal       Progress: 40% (8/20)     |
| [============------------------]         |
+------------------------------------------+
|                                          |
| Pertanyaan 9                             |
| "Saya merasa fitur cicilan memudahkan    |
|  pembelian barang mendesak."             |
|                                          |
| Sangat Tidak Setuju       Sangat Setuju  |
| +-----+ +-----+ +-----+ +-----+ +-----+  |
| |  1  | |  2  | |  3  | |  4  | |  5  |  | <-- Min 44x44px
| +-----+ +-----+ +-----+ +-----+ +-----+  |
|                                          |
| ---------------------------------------- |
| [Attention Check - Tampil Natural]       |
| "Untuk memastikan Anda membaca dengan    |
|  teliti, silakan pilih angka 2."         |
| +-----+ +-----+ +-----+ +-----+ +-----+  |
| |  1  | | [2] | |  3  | |  4  | |  5  |  |
| +-----+ +-----+ +-----+ +-----+ +-----+  |
|                                          |
| [          Lanjut ->                   ] |
+------------------------------------------+
```

### 3.3 Native Form Builder & Escrow Calculator (`/surveys/create`)
Dibuat dengan 3 langkah (*stepper*) agar tidak membingungkan mahasiswa:
1. **Detail & Mode:** Judul, pilih `Mode Native` (rekomendasi) atau `Google Form`.
2. **Susun Pertanyaan (Khusus Native):**
   * Tombol **"Tempel Massal (*Bulk Paste*)"**: Peneliti cukup *copy-paste* daftar pernyataan dari Word/Excel (1 baris = 1 pertanyaan Likert), lalu sistem otomatis memecahnya menjadi kartu pertanyaan.
   * Toggle **"Pernyataan Negatif (*Reverse-Coded*)"** di setiap item.
3. **Target Demografi & Biaya Escrow:**
   * Pilih filter (Usia, Domisili, E-Wallet, dll) dan jumlah target responden.
   * **Panel Ringkasan Biaya (Sticky Bottom):** Menampilkan `Poin/Responden`, `Rarity Multiplier`, `Total Escrow`, dan tombol `Publikasikan` (atau tombol cepat `Top-up Kekurangan Poin` jika saldo kurang).

---

## 4. Arsitektur Sistem & Alur Data Kritis

### 4.1 Diagram Arsitektur Ringkas
```text
[Client: Next.js App Router (Mobile/Desktop)]
        │
        ├── Server Actions / REST API (Next.js Route Handlers)
        │       ├── Auth Middleware (Auth.js / Supabase Auth)
        │       ├── Smart Matching Engine (PostgreSQL JSONB Queries)
        │       ├── Anti-Cheat Validation Service
        │       └── Escrow & Point Ledger Service (ACID Transactions)
        │
        ├── Database: PostgreSQL (Supabase / Neon) + Prisma/Drizzle
        └── External: Midtrans / Xendit (QRIS Payment & Webhook)
```

### 4.2 Alur Validasi Anti-Curang & Pencairan Poin (Atomic Transaction)
Seluruh pemeriksaan validasi **wajib dijalankan di sisi server** (bukan hanya di *client*) agar tidak bisa dimanipulasi lewat *DevTools*.

1. **Mulai Sesi (`POST /api/surveys/[id]/start`):**
   * Server mencatat `started_at` (timestamp server) di tabel sesi atau JWT bertanda tangan (*signed token*) yang dikirim ke klien, beserta indeks acak untuk posisi *Attention Check*.
2. **Submit Jawaban (`POST /api/surveys/[id]/submit`):**
   * Hitung durasi aktual: `duration = NOW() - started_at`.
   * **Cek 1 (Speeding):** Jika `duration < (question_count * 2.5)`, status = `REJECTED_SPEED`.
   * **Cek 2 (Attention Check):** Cek apakah jawaban pada item jebakan sesuai kunci. Jika salah, status = `REJECTED_ATTENTION`.
   * **Cek 3 (Straight-Lining):** Jika jumlah item Likert $\ge 10$ dan semua nilai jawaban identik (variansi $= 0$), status = `REJECTED_STRAIGHTLINE`.
3. **Eksekusi Database Transaction (`prisma.$transaction`):**
   * Jika **DITOLAK**: Simpan log di `survey_responses`, kurangi `users.trust_score` sebesar `10`, poin tidak diberikan, kuota survei tidak berkurang.
   * Jika **VALID**:
     1. Kunci baris survei (`SELECT ... FOR UPDATE`) dan pastikan `current_respondents < target_respondents`.
     2. Simpan jawaban ke `survey_responses` dengan status `VALID`.
     3. Increment `surveys.current_respondents += 1` dan kurangi `surveys.escrow_balance -= points_per_response`.
     4. Jika `current_respondents == target_respondents`, ubah `surveys.status = 'COMPLETED'`.
     5. Tambah `users.points_balance += net_points` dan catat di `point_transactions`.

### 4.3 Alur Top-Up Poin via QRIS
1. User memilih paket poin (misal: 500 Poin = Rp15.000) -> `POST /api/payments/qris`.
2. Server membuat record transaksi status `PENDING` di DB, lalu memanggil API Midtrans/Xendit untuk mendapatkan `qr_string`.
3. Klien menampilkan kode QRIS dan melakukan *polling* status setiap 3 detik (atau via Realtime subscription).
4. Saat pembayaran sukses, Payment Gateway mengirim `POST /api/webhooks/payment`.
5. Server memverifikasi *signature key* webhook, mengecek *idempotency* (memastikan transaksi belum berstatus `PAID`), lalu mengubah status menjadi `PAID` dan menambahkan poin ke `users.points_balance` dalam satu transaksi database.

---

## 5. Spesifikasi API & Server Actions Utama

| Method & Endpoint | Deskripsi | Payload / Query Utama |
| :--- | :--- | :--- |
| `PUT /api/profile/demographics` | Simpan/update profil demografi (cek `locked_until`) | `{ birthYear, gender, city, tags }` |
| `GET /api/feed` | Ambil daftar kuesioner aktif yang cocok dengan profil user | `?page=1&limit=10` |
| `POST /api/surveys` | Buat survei baru & kunci saldo poin ke *escrow* | `{ title, mode, targetRespondents, criteria, questions[] }` |
| `POST /api/surveys/[id]/start` | Mulai sesi pengisian (generate timestamp & attention check) | `-` |
| `POST /api/surveys/[id]/submit` | Kirim jawaban, jalankan anti-curang, cairkan poin | `{ sessionToken, answers }` |
| `GET /api/surveys/[id]/export` | Unduh data respons `VALID` dalam format CSV/XLSX | `?format=csv\|xlsx` |
| `POST /api/surveys/[id]/close` | Tutup survei lebih awal & refund sisa *escrow* | `-` |
| `POST /api/payments/qris` | Generate tagihan QRIS untuk top-up poin | `{ packageId }` |

---

## 6. Penanganan Edge Cases & Keamanan

* **Race Condition Kuota Terakhir:** Jika kuota tersisa 1 responden, namun 2 orang menekan *Submit* di detik yang sama, penggunaan *atomic check* (`WHERE current_respondents < target_respondents`) di dalam transaksi database memastikan tidak ada *over-quota*. Responden kedua tetap bisa diberi kompensasi poin kecil dari *buffer* platform (atau pesan ramah bahwa kuota baru saja penuh) tanpa memotong saldo peneliti.
* **Penipuan Mode Google Form:** Pada mode tautan eksternal, sistem tetap mencatat `started_at` saat tombol "Buka Google Form" diklik. Jika user langsung memasukkan *Completion Code* dalam waktu kurang dari $T_{\min}$, klaim poin tetap ditolak.
* **Anti-Sybil (Akun Ganda):** Mencegah peneliti membuat akun kloningan untuk mengisi surveinya sendiri dengan memblokir pengisian jika `respondent_id == creator_id`, serta membatasi maksimal 2 akun berbeda yang dapat mengisi survei yang sama dari alamat IP yang identik dalam rentang 24 jam.
* **Idempotency Webhook:** Setiap notifikasi dari Midtrans/Xendit dicek berdasarkan `order_id` unik agar jika webhook terkirim dua kali karena gangguan jaringan, poin pengguna tidak bertambah ganda.