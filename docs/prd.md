# Product Requirements Document (PRD)
## Platform Barter & Matching Responden Kuesioner (Working Title: **RespondenKu**)

| Atribut | Detail |
| :--- | :--- |
| **Versi Dokumen** | 1.0 (MVP Specification) |
| **Status** | Draft / Ready for Engineering Review |
| **Target Peluncuran** | MVP Fase 1 (Skala Kampus / Closed Beta) |
| **Platform** | Web Application (Responsive Mobile-First) |

---

## 1. Ringkasan Eksekutif & Pernyataan Masalah

### 1.1 Latar Belakang Masalah
Mahasiswa tingkat akhir yang menyusun skripsi dengan metode kuantitatif membutuhkan 100 hingga 400+ responden dengan kriteria demografi spesifik. Saat ini, mereka mengandalkan penyebaran tautan Google Form di grup WhatsApp atau media sosial yang menimbulkan dua masalah utama:
1. **Insentif Timpang:** Calon responden tidak mendapatkan manfaat langsung sehingga tautan sering diabaikan.
2. **Kualitas Data Rendah:** Responden yang mengisi karena rasa sungkan sering kali mengklik jawaban secara asal (*speeding* dan *straight-lining*), yang mengakibatkan data gagal lolos uji validitas dan reliabilitas (*Cronbach's Alpha*) di SPSS/R.

### 1.2 Solusi Produk
Membangun *marketplace* dua arah berbasis pertukaran waktu (*give-and-get*) dengan sistem poin dan kontrol kualitas otomatis. Mahasiswa mengisi kuesioner milik pengguna lain yang sesuai profil demografinya untuk mengumpulkan poin, lalu menukar poin tersebut agar kuesionernya sendiri didistribusikan ke target responden yang tepat dan terverifikasi.

---

## 2. Target Pengguna & Persona

| Persona | Karakteristik | Kebutuhan Utama | Perilaku di Platform |
| :--- | :--- | :--- | :--- |
| **Peneliti Mepet Deadline** (Mahasiswa Semester 7–8) | Sedang menyusun Bab 4, butuh 150–300 responden cepat, bersedia bayar murah asal data valid. | Mendapat responden sesuai kriteria dengan cepat dan ekspor data bersih siap olah. | Menggunakan fitur *Fast-Track* (beli poin via QRIS) atau menukar poin tabungan. |
| **Penabung Poin** (Mahasiswa Semester 5–7) | Belum butuh sebar kuesioner sekarang, punya waktu luang di sela kuliah. | Mengumpulkan poin dari awal agar saat skripsi nanti tidak perlu keluar biaya. | Aktif mengisi survei di *feed* setiap hari. |

---

## 3. Ruang Lingkup Produk (MVP vs. Post-MVP)

### 3.1 Fase 1: MVP (Wajib Ada Saat Rilis)
* **Autentikasi & Profil Demografi Terkunci:** Registrasi dengan verifikasi email kampus/aktif dan pengisian profil demografi awal dengan masa tunggu (*cooldown*) perubahan data.
* **Smart Matching Feed:** Daftar kuesioner aktif yang difilter otomatis sesuai profil pengguna (tanpa membocorkan syarat demografi).
* **Native Form Builder (Fokus Skala Likert & Pilihan Ganda):** Pembuat kuesioner bawaan agar sistem dapat menjalankan validasi otomatis, dilengkapi fitur *bulk-paste* pernyataan.
* **Mode Hibrida (Link Google Form):** Opsi menautkan Google Form eksternal menggunakan *Completion Code* dan timer dasar.
* **Mesin Kualitas & Anti-Curang:** *Speeding detection* (timer minimal), *Attention Check* otomatis, dan deteksi *straight-lining*.
* **Ekonomi Poin & Escrow:** Perhitungan poin dinamis, penguncian saldo saat survei dipasang, dan pencairan otomatis per respons valid.
* **Ekspor Data Siap Olah:** Unduh hasil kuesioner bersih dalam format `.csv` dan `.xlsx` (kode numerik skala Likert siap masuk SPSS/R).
* **Top-up Poin (Monetisasi):** Pembelian paket poin instan menggunakan QRIS (*payment gateway*).

### 3.2 Fase 2: Post-MVP (Pengembangan Lanjutan)
* **Import Otomatis dari Google Form** (via Google Forms API) ke *Native Form Builder*.
* **Sistem Referral Kampus** (bonus poin saat mengundang teman seangkatan).
* **Dashboard Analitik Awal** (preview distribusi demografi dan pengecekan reliabilitas dasar langsung di web).
* **Verifikasi Identitas Tambahan** (KTM / Student Email) untuk membuka lencana *Verified Student*.

---

## 4. Spesifikasi Fungsional Mendalam

### 4.1 Autentikasi & Profil Demografi (*Silent Pre-Screening*)
* **Registrasi:** Login menggunakan Google OAuth atau Email + Password.
* **Atribut Profil Wajib:** Usia (Tanggal Lahir), Jenis Kelamin, Domisili (Provinsi & Kota), Status Pendidikan/Jurusan, Rentang Pengeluaran Bulanan, dan Kebiasaan Digital (contoh: *e-wallet* yang digunakan, *e-commerce* aktif).
* **Aturan Cooldown:** Setelah profil disimpan, atribut inti (Usia, Jenis Kelamin, Domisili) dikunci selama **30 hari** untuk mencegah manipulasi kriteria demi mengejar poin.

### 4.2 Smart Matching & Feed Kuesioner
* Sistem hanya menampilkan kuesioner yang memenuhi syarat:
  1. Status survei `ACTIVE` dan kuota belum penuh.
  2. Profil pengguna cocok 100% dengan kriteria filter survei.
  3. Pengguna belum pernah mengisi survei tersebut.
* Kartu survei di *feed* hanya menampilkan: **Judul Singkat**, **Estimasi Waktu**, **Jumlah Pertanyaan**, dan **Hadiah Poin**. Kriteria demografi target **tidak ditampilkan** ke responden.

### 4.3 Pembuatan Kuesioner (Peneliti)
* **Mode Native (Direkomendasikan):**
  * Mendukung tipe pertanyaan: Skala Likert (1–5 atau 1–7), Pilihan Ganda, Kotak Centang, dan Isian Singkat.
  * Mendukung penandaan *Reverse-Coded Item* (pernyataan negatif) untuk membantu deteksi *straight-lining*.
  * Sistem otomatis menyisipkan 1–2 pertanyaan *Attention Check* acak di tengah kuesioner (peneliti tidak perlu membuatnya manual).
* **Mode Google Form (Sekunder):**
  * Peneliti memasukkan URL Google Form dan menyalin *Completion Code* unik yang digenerate sistem untuk ditaruh di pesan konfirmasi penutup Google Form.

### 4.4 Mesin Validasi Kualitas & Anti-Curang
Setiap pengisian kuesioner pada Mode Native melewati 3 gerbang validasi sebelum poin diberikan:
1. **Timer Kewajaran (*Speeding Detection*):**
   * Rumus batas waktu minimal: $T_{\min} = (\text{Jumlah Item} \times 2.5\text{ detik})$.
   * Jika durasi pengisian $< T_{\min}$, respons ditolak otomatis.
2. **Attention Check:**
   * Responden wajib menjawab benar instruksi khusus (contoh: *"Pilih opsi 'Sangat Tidak Setuju' untuk baris ini"*). Jika salah, respons ditolak.
3. **Deteksi Straight-Lining:**
   * Jika pada blok pertanyaan Likert ($\ge 10$ item) variansi jawaban $= 0$ (semua angka sama persis), respons ditandai *flagged* dan tidak dihitung ke kuota peneliti.
4. **Trust Score (Skor Reputasi):**
   * Setiap pengguna mulai dengan skor **100**.
   * Lolos validasi: $+1$ (maksimal 100).
   * Gagal validasi (*speeding* / *attention check*): $-10$.
   * Skor $< 60$: Akun dibatasi hanya bisa mengakses survei poin rendah; Skor $< 30$: Akun ditangguhkan sementara (*cooldown* 7 hari).

### 4.5 Ekonomi Poin & Sistem Escrow
* **Perhitungan Biaya Poin per Responden:**
  $$\text{Poin per Responden} = (\text{Base Point} + (\text{Jumlah Pertanyaan} \times 0.5)) \times \text{Rarity Multiplier}$$
  * *Base Point* = 5 poin.
  * *Rarity Multiplier*: 1.0x (target umum), 1.5x (2–3 filter spesifik), 2.0x (>3 filter spesifik / kota tertentu).
* **Mekanisme Escrow:**
  * Saat peneliti mempublikasikan survei (misal target 100 responden $\times$ 15 poin = 1.500 poin), saldo 1.500 poin langsung dipindahkan ke akun *escrow* survei.
  * Setiap 1 respons valid masuk, poin dicairkan ke responden (dipotong *platform fee* 10% untuk menjaga stabilitas ekonomi poin, atau 0% selama masa promo beta).
  * Jika peneliti menutup survei lebih awal saat baru tercapai 60 responden, sisa poin untuk 40 responden otomatis dikembalikan ke saldo peneliti.

---

## 5. Kebutuhan Non-Fungsional (NFR)

* **Performa:** Waktu muat halaman *feed* dan form pengisian $< 2$ detik pada jaringan 4G seluler.
* **Mobile-First UI:** Minimal 80% mahasiswa mengisi kuesioner lewat HP; tombol skala Likert harus mudah diklik dengan ibu jari (*touch target* minimal 44x44px).
* **Keamanan & Anti-Sybil:**
  * *Rate limiting* pada endpoint pengisian survei.
  * Pencatatan *device fingerprint* / IP dasar untuk mencegah satu orang membuat 5 akun kloningan demi mengisi surveinya sendiri.
* **Privasi Data:** Data demografi profil pengguna tidak pernah diekspos bersama nama/email ke peneliti. Peneliti hanya menerima data demografi anonim dalam file ekspor.

---

## 6. Rekomendasi Arsitektur & Tech Stack (Fullstack)

| Layer | Teknologi yang Direkomendasikan | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Frontend & Fullstack Framework** | **Next.js (App Router) + TypeScript** | Mendukung SSR/SEO untuk landing page, cepat dikembangkan, dan ekosistem kuat. |
| **Styling & UI** | **Tailwind CSS + shadcn/ui** | Cepat membangun antarmuka form yang bersih dan responsif di mobile. |
| **Database** | **PostgreSQL (via Supabase / Neon)** | Relasional, mendukung transaksi ACID (krusial untuk saldo poin & *escrow*), dan mendukung JSONB untuk struktur pertanyaan dinamis. |
| **ORM** | **Prisma atau Drizzle ORM** | *Type-safe* untuk query kompleks (seperti *matching* profil dengan filter JSON). |
| **Autentikasi** | **Auth.js (NextAuth) atau Supabase Auth** | Mendukung Google OAuth dengan cepat dan aman. |
| **Payment Gateway** | **Midtrans atau Xendit** | Mendukung QRIS otomatis dengan biaya transaksi rendah untuk nominal kecil (Rp15.000–Rp50.000). |
| **Hosting** | **Vercel** | Integrasi mulus dengan Next.js dan *auto-scaling*. |

---

## 7. Rancangan Skema Database Inti (ERD Ringkas)

```text
1. users
   - id (UUID, PK)
   - email (String, Unique)
   - name (String)
   - points_balance (Integer, Default: 20)
   - trust_score (Integer, Default: 100)
   - role (Enum: USER, ADMIN)
   - created_at (Timestamp)

2. user_profiles
   - user_id (UUID, PK, FK -> users.id)
   - birth_year (Integer)
   - gender (Enum)
   - city (String)
   - province (String)
   - occupation (String)
   - tags (JSONB) // e.g., {"ewallets": ["gopay", "dana"], "ecommerce": ["shopee"]}
   - locked_until (Timestamp) // Cooldown 30 hari

3. surveys
   - id (UUID, PK)
   - creator_id (UUID, FK -> users.id)
   - title (String)
   - mode (Enum: NATIVE, GOOGLE_FORM)
   - external_url (String, Nullable)
   - completion_code (String, Nullable)
   - target_respondents (Integer)
   - current_respondents (Integer, Default: 0)
   - points_per_response (Integer)
   - escrow_balance (Integer)
   - target_criteria (JSONB) // Filter demografi untuk matching
   - status (Enum: DRAFT, ACTIVE, PAUSED, COMPLETED)
   - created_at (Timestamp)

4. survey_questions (Khusus Mode NATIVE)
   - id (UUID, PK)
   - survey_id (UUID, FK -> surveys.id)
   - order_index (Integer)
   - type (Enum: LIKERT_5, LIKERT_7, MULTIPLE_CHOICE, CHECKBOX, SHORT_TEXT)
   - text (Text)
   - options (JSONB, Nullable)
   - is_reverse_coded (Boolean, Default: false)

5. survey_responses
   - id (UUID, PK)
   - survey_id (UUID, FK -> surveys.id)
   - respondent_id (UUID, FK -> users.id)
   - answers (JSONB)
   - duration_seconds (Integer)
   - passed_attention_check (Boolean)
   - is_straight_lining (Boolean)
   - validation_status (Enum: VALID, REJECTED_SPEED, REJECTED_ATTENTION, REJECTED_STRAIGHTLINE)
   - created_at (Timestamp)

6. point_transactions
   - id (UUID, PK)
   - user_id (UUID, FK -> users.id)
   - amount (Integer) // Positif = masuk, Negatif = keluar
   - type (Enum: EARN_SURVEY, ESCROW_LOCK, ESCROW_REFUND, TOPUP_QRIS, BONUS)
   - reference_id (UUID, Nullable) // survey_id atau payment_id
   - created_at (Timestamp)
```

---

## 8. Metrik Keberhasilan (KPIs) & Strategi Peluncuran

### 8.1 Metrik Utama (North Star & Health Metrics)
* **North Star Metric:** Jumlah respons kuesioner berstatus `VALID` yang diselesaikan per minggu.
* **Survey Fill Rate:** Persentase survei yang mencapai 100% target responden dalam waktu $< 7$ hari.
* **Data Rejection Rate:** Persentase respons yang ditolak oleh mesin anti-curang (target: $< 15\%$, menandakan ekosistem sehat).
* **Conversion to Fast-Track:** Persentase peneliti yang melakukan top-up poin via QRIS (target awal: 5–10%).

### 8.2 Strategi Mengatasi Cold-Start (Fase Beta)
1. **Hyper-Local Launch:** Luncurkan pertama kali hanya untuk 1–2 kampus target (misal lewat grup BEM, Himpunan Mahasiswa, atau akun *menfess* kampus) agar kepadatan pengguna tinggi di satu demografi dulu.
2. **Seed Points:** Berikan bonus **50 poin gratis** bagi 200 pendaftar pertama setelah mereka menyelesaikan 3 kuesioner awal.
3. **Jaminan Kuota Awal:** Selama 2 minggu pertama, tim pengelola membantu mempromosikan kuesioner yang sudah tayang agar peneliti pertama merasakan pengalaman target terpenuhi dengan cepat (*word-of-mouth*).