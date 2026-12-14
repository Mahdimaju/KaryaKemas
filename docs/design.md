# System & UI/UX Design Document: KaryaKemas OS

**Dokumen Rancangan Arsitektur Teknis, Desain Antarmuka, dan Keamanan Sistem**

| Atribut | Detail | 
| ----- | ----- | 
| **Produk** | KaryaKemas OS | 
| **Referensi** | `prd.md` (Versi 1.0) | 
| **Stack Utama** | Next.js (App Router), Tailwind CSS, Three.js / React Three Fiber, Supabase (PostgreSQL, Auth, Storage), Vercel | 
| **Target Perangkat** | Desktop (Pemilik, Admin, Kepala Ops) & Mobile/Tablet (Sales, Operator Mesin, Staf Gudang, Klien) | 

## 1. Arsitektur Sistem (High-Level Architecture)

Sistem dirancang dengan pendekatan *monolith-first* modern menggunakan **Next.js App Router** dan **Supabase** agar biaya infrastruktur mendekati nol di masa penyelamatan kas 30 hari, namun tetap memiliki keamanan tingkat produksi melalui *Row Level Security (RLS)*.

```
[ Browser / Tablet / HP ]
  ├── Halaman Awal Masuk (3D Interactive Entry) ──► Next.js App Router (Vercel)
  ├── Aplikasi Internal (6 Peran Karyawan) ────────┘          │
  └── Halaman Publik Klien (Approval Link) ────────┘          │ (Server Actions & Auth)
                                                              ▼
                                                  ┌───────────────────────┐
                                                  │       SUPABASE        │
                                                  ├───────────────────────┤
                                                  │ • Auth (JWT + Role)   │
                                                  │ • PostgreSQL + RLS    │
                                                  │ • Storage (Mockup)    │
                                                  └───────────────────────┘
                                                              │
                                                              ▼ (URL Scheme / Deep Link)
                                                  [ WhatsApp Click-to-Chat ]
                                                  (Kirim Link Desain & Tagihan)

```

### Prinsip Desain Teknis

1. **Server-Side Business Guards:** Aturan kritis (blokir piutang >30 hari, kunci produksi sebelum DP 50% & desain final, pencairan komisi hanya saat lunas) divalidasi di *database/server*, bukan hanya di UI.
2. **Zero-Friction untuk Klien:** Klien B2B tidak perlu membuat akun atau login untuk menyetujui desain—cukup membuka tautan unik bertoken (*signed token URL*).
3. **Zero-API-Cost Notification:** Menggunakan format tautan `https://wa.me/{nomor}?text={pesan_terstruktur}` agar tim sales dan admin bisa mengirim tagihan atau tautan desain dalam satu klik tanpa biaya langganan WhatsApp Business API.

## 2. Sistem Desain UI/UX (Design System)

### Identitas Visual: *"Industrial Kraft & Clean Ledger"*

Antarmuka mengadopsi nuansa kertas kemasan (*kraft*) yang bersih dan kontras tinggi agar nyaman dibaca di ruang kantor maupun di bawah lampu pabrik/gudang yang silau.

### Palet Warna

| Token | Kode Hex | Penggunaan Utama | 
| ----- | ----- | ----- | 
| `kraft-bg` | `#F7F5F0` | Latar belakang utama halaman (*canvas*) | 
| `surface-white` | `#FFFFFF` | Kartu data, tabel, dan sidebar | 
| `border-sharp` | `#E2DDD5` | Garis pemisah kartu dan tabel yang tegas | 
| `charcoal-ink` | `#181A1B` | Teks utama, tombol primer, navigasi aktif | 
| `stone-muted` | `#64605A` | Label sekunder, metadata, keterangan waktu | 
| `terracotta` | `#C85A17` | Aksen merek, peringatan tindakan, progres kas | 
| `emerald-safe` | `#137A55` | Status aman, lunas, desain dikunci, SLA tercapai | 
| `crimson-alert` | `#B91C1C` | Piutang macet (>30 hari), akun terblokir, cacat tinggi | 

### Tipografi

* **UI & Heading:** `Plus Jakarta Sans` (Bobot 500, 600, 700, 800) — mudah dipindai cepat.
* **Angka Keuangan & Metrik:** `JetBrains Mono` dengan properti CSS `font-variant-numeric: tabular-nums` agar nominal Rupiah, persentase, dan jumlah stok sejajar sempurna di dalam tabel.

### Pola Komponen Kunci

* **Status Pill:** Lencana kecil berkode warna tetap (misal: `TERBLOKIR` merah, `MENUNGGU DP` oranye, `SIAP CETAK` hijau).
* **Hard-Gate Banner:** Spanduk peringatan yang tidak bisa ditutup (*non-dismissible*) ketika sebuah aturan bisnis menghalangi aksi (misal: *"Klien ini memiliki tunggakan Rp38 jt (>45 hari). Buat pesanan baru dinonaktifkan."*).
* **Touch-Friendly Controls:** Tombol minimal setinggi `44px` pada tampilan Operator Mesin dan Staf Gudang agar mudah ditekan di layar HP/tablet.

## 3. Pengalaman Awal Masuk: Animasi 3D Interaktif Berbasis Mouse

Saat pengguna pertama kali membuka web (`/` atau `/login`), sistem menampilkan layar masuk *split-screen* yang memadukan formulir akses cepat di satu sisi dengan **kanvas 3D interaktif** di sisi lainnya.

### Konsep Visual 3D
Menampilkan komposisi 3 objek kemasan khas KaryaKemas Supply yang melayang secara elegan dengan material *PBR (Physically Based Rendering)* bernuansa kertas *kraft* dan plastik bening:
1. **Gelas Plastik 16oz Custom Logo** (tengah, objek utama dengan tekstur sablon logo *terracotta*).
2. **Paper Bowl Kraft 650ml** (kiri atas, berotasi perlahan).
3. **Kotak Makanan Kraft (Lunch Box)** (kanan bawah, dengan garis lipatan tegas).

### Mekanisme Interaksi Mouse & Sentuhan
* **Mouse-Driven Parallax & Tilt:** Koordinat kursor mouse `(x, y)` dinormalisasi ke rentang `[-1, 1]` dan dihaluskan menggunakan interpolasi linear (*lerp*) agar kamera dan grup objek 3D miring mengikuti arah kursor secara responsif tanpa patah-patah.
* **Interactive Drag-to-Rotate (Orbit):** Pengguna dapat mengklik dan menyeret (*drag*) langsung pada kanvas 3D untuk memutar kemasan $360^\circ$ dan melihat detail tekstur cetak logo.
* **Dynamic Cursor Lighting:** Satu sumber cahaya aksen (*point light* berwarna `#C85A17`) mengikuti posisi kursor di ruang 3D, menciptakan efek kilau halus pada permukaan gelas plastik dan tepi kotak *kraft*.
* **Hover Micro-Highlight:** Saat kursor diarahkan ke salah satu objek kemasan, objek tersebut sedikit membesar (*scale* $1.05\times$) dan menampilkan label melayang (*floating HUD tag*) yang terhubung dengan fitur sistem (misal: *"Kunci Desain Final"*, *"Penjadwalan Batch"*, *"Likuidasi Stok"*).

### Spesifikasi Teknis & Optimasi Performa 3D
* **Library:** `three`, `@react-three/fiber`, dan `@react-three/drei` (dimuat secara *dynamic import* dengan `ssr: false` agar tidak memperlambat *First Contentful Paint*).
* **Geometri Ringan:** Menggunakan kombinasi primitif prosedural (*CylinderGeometry*, *RoundedBox*) atau model `.glb` terkompresi *Draco* dengan total ukuran aset $< 400\text{ KB}$ dan batas *frame rate* stabil 60 FPS.
* **Graceful Fallback & Aksesibilitas:**
  * Jika perangkat mendeteksi preferensi `prefers-reduced-motion: reduce`, rotasi otomatis dihentikan dan hanya merespons *drag* manual.
  * Jika WebGL tidak didukung atau perangkat memiliki memori rendah (HP operasional lama), kanvas 3D otomatis digantikan oleh ilustrasi SVG statis berkualitas tinggi agar proses *login* tetap instan.
  * Setelah pengguna berhasil masuk ke dalam aplikasi operasional (`/dashboard`, `/ar`, dll.), kanvas 3D dilepas (*unmounted*) sepenuhnya agar 100% sumber daya perangkat fokus pada kecepatan kerja operasional.

## 4. Arsitektur Informasi & Tata Letak Layar

### Navigasi Adaptif

* **Desktop (Pemilik, Kepala Ops, Admin):** Sidebar kiri tetap (*sticky*) berisi **Widget Mini Misi Kas 30 Hari** + 5 menu modul utama.
* **Mobile/Tablet (Sales, Operator, Gudang):** *Bottom Navigation Bar* yang hanya menampilkan 2–3 modul relevan sesuai peran masing-masing.

### Rancangan Layar per Modul

#### A. Dasbor Pemilik (`/dashboard`)

* **Baris 1 — Hero Banner Misi Kas 30 Hari:** Progress bar besar (`Rp18 jt` menuju `Rp135 jt`), sisa hari, dan rincian sumber kas masuk (Piutang, DP B2B, Marketplace, Likuidasi Stok).
* **Baris 2 — 5 Kartu KPI Mingguan:** Menampilkan nilai *Baseline (Bulan 6)* vs *Aktual* vs *Target* untuk Cash Coverage, DSO, Tingkat Cacat, Lead Time Custom, dan SLA Marketplace.
* **Baris 3 — Papan Peringatan Dini (Red Flags):** Daftar tindakan cepat (misal: 4 klien kafe besar menunggak, PO bahan baku menunggu persetujuan pemilik).

#### B. Modul Piutang B2B & Komisi (`/ar`)

* **Tab 1: Daftar Piutang & Penagihan:** Tabel klien dengan filter `Jatuh Tempo >45 Hari`, status `TERBLOKIR`, tombol **"Catat Janji Bayar"**, tombol **"Kirim WA Tagihan"**, dan tombol **"Verifikasi Kas Masuk"** (khusus Admin Keuangan).
* **Tab 2: Komisi Sales Berbasis Kas:** Dua kolom ringkasan (*Komisi Tertunda* vs *Komisi Siap Cair*) per sales, disertai rincian faktur mana saja yang sudah lunas 100%.

#### C. Gerbang Kunci Desain Final (`/design` & `/approve/[token]`)

* **Tampilan Internal (Sales):** Daftar pesanan yang butuh persetujuan, form unggah *mockup* + spesifikasi (ukuran wadah, kode warna tinta), dan tombol **"Salin Link WA Klien"**.
* **Tampilan Publik Klien (`/approve/[token]`):**
  * Header logo KaryaKemas + Nomor Pesanan.
  * Pratinjau *mockup* resolusi tinggi + tabel spesifikasi (Ukuran, Warna Tinta, Jumlah).
  * Kotak centang wajib (*mandatory checkbox*): *"Saya menyetujui desain ini sebagai versi final. Perubahan setelah persetujuan dikenakan biaya cetak ulang 100%."*
  * Dua tombol aksi: **"Minta Revisi (Sisa kuota: X)"** atau **"SETUJUI DESAIN FINAL"**.

#### D. Penjadwalan Batch Mesin (`/production`)

* **Tampilan Papan Batch:** Pesanan yang sudah lolos *hard gate* (Desain `DISETUJUI` + DP `LUNAS`) otomatis dikelompokkan ke dalam kartu *batch* berdasarkan **Ukuran Wadah + Warna Tinta**.
* **Indikator Changeover:** Penghitung otomatis jumlah ganti setelan mesin hari ini (hijau jika $\le 2$, merah jika $> 2$).
* **Modal Input Hasil Cetak (Operator):** Input cepat `Jumlah Jadi` dan `Jumlah Cacat` per *batch* untuk menghitung persentase cacat secara langsung.

#### E. Gudang Jalur Ganda & Likuidasi Stok (`/warehouse`)

* **Tab 1: Papan Antrean Ganda (Dual-Lane Kanban):**
  * **Kolom Kiri (Jalur A — Marketplace):** Penanda *countdown* batas kirim pukul 15.00, khusus 2 staf Marketplace.
  * **Kolom Kanan (Jalur B — B2B Custom):** Daftar persiapan bahan & pengiriman kargo, khusus 2 staf B2B.
* **Tab 2: Likuidasi Stok Lambat Laku:** Daftar SKU dengan umur simpan >30 hari, nilai rupiah yang tertahan, dan tombol **"Aktifkan Paket Promo Tunai"** untuk dijual cepat.

## 5. Desain Basis Data & Keamanan (RLS)

### Relasi Entitas Inti (ERD Ringkas)

```
users (id, role, name)
  │
  ├──(1:N)──► clients (id, sales_id, tier, is_blocked, overdue_amount)
  │              │
  │              └──(1:N)──► orders (id, client_id, channel, status, dp_paid_at)
  │                             ├──(1:1)──► design_approvals (token, is_locked, approved_at)
  │                             ├──(N:1)──► production_batches (cup_size, ink_color, defect_qty)
  │                             └──(1:1)──► invoices (amount, paid_amount, due_date, status)
  │                                            └──(1:1)──► commissions (sales_id, status)
  │
  └── inventory_items (sku, stock_qty, days_in_warehouse, is_slow_moving, promo_price)

```

### Kebijakan Row Level Security (RLS) Supabase

| Tabel | Pemilik | Kepala Ops | Admin Keu | Sales B2B | Operator | Staf Gudang | 
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | 
| `clients` | Read/Write | Read | Read/Write | Read/Write (Milik sendiri) | — | — | 
| `orders` | Read/Write | Read/Write | Read/Write | Create/Read (Milik sendiri) | Read (`READY_TO_PRINT`) | Read/Update (Status Kirim) | 
| `design_approvals` | Read | Read/Override | Read | Create/Read | Read (`is_locked=true`) | — | 
| `production_batches` | Read | Read/Write | — | Read | Read/Update (Hasil Cetak) | Read | 
| `invoices` & `commissions` | Read | Read | Read/Write | Read (Milik sendiri) | — | — | 
| `inventory_items` | Read/Write | Read/Write | Read | Read (Promo Tunai) | Read | Read/Update (Stok) | 

## 6. Kontrak Server Actions & API Kritis

Seluruh mutasi data penting menggunakan **Next.js Server Actions** dengan validasi skema `Zod`:

1. **`createB2BOrder(payload)`**
   * **Validasi:** Cek `clients.is_blocked` atau apakah ada faktur klien dengan `due_date < NOW() - 30 days`. Jika ya, kembalikan error `403 CREDIT_HOLD`.
   * **Efek:** Membuat `orders` dengan status `DESIGN_PENDING` dan membuat token unik pada `design_approvals`.

2. **`submitClientDesignApproval(token, action, note?)`** *(Endpoint Publik)*
   * **Validasi:** Cek validitas `token` dan pastikan `is_locked === false`.
   * **Efek:** Jika `action === 'APPROVE'`, set `is_locked = true`, simpan `approved_at`, `client_ip`, dan ubah status order menjadi `WAITING_DP`.

3. **`verifyPayment(invoiceId, amount, type: 'DP' | 'FULL')`** *(Admin Keuangan)*
   * **Efek:**
     * Menambah `paid_amount` dan mencatat log kas masuk (memperbarui *progress bar* Misi Kas Rp135 jt).
     * Jika `type === 'DP'` dan `design_approvals.is_locked === true`, otomatis ubah status order menjadi `READY_TO_PRINT` agar muncul di antrean *batch* mesin.
     * Jika `paid_amount >= amount`, ubah status `invoices` menjadi `PAID`, buka blokir klien (`is_blocked = false` jika tidak ada tunggakan lain), dan ubah status `commissions` dari `PENDING_PAYMENT` menjadi `ELIGIBLE`.

4. **`groupOrdersIntoBatch(orderIds[], machineId, batchDate)`** *(Kepala Ops)*
   * **Validasi:** Pastikan seluruh `orderIds` memiliki status `READY_TO_PRINT` serta `cup_size` dan `ink_color` yang seragam. Hitung jumlah *changeover* harian dan berikan peringatan jika $> 2$.

## 7. Penanganan Edge Cases & Keandalan

* **Revisi Setelah Desain Dikunci:** Jika klien tetap memaksa revisi setelah menekan tombol setuju, hanya **Kepala Operasional** yang dapat membuka kunci (*unlock override*). Sistem otomatis menandai pesanan tersebut dengan biaya tambahan cetak ulang 100% pada faktur.
* **Koneksi Internet Lambat di Area Gudang/Pabrik:** Menggunakan *optimistic UI updates* pada papan antrean gudang dan kompresi gambar otomatis (*client-side WebP compression*) sebelum mengunggah *mockup* desain.
* **Audit Trail Keuangan:** Setiap perubahan status pembayaran, pembukaan blokir klien, dan pencairan komisi dicatat dalam tabel `audit_logs` (siapa, kapan, nilai sebelum/sesudah) agar Pemilik dapat mengaudit arus kas kapan saja.