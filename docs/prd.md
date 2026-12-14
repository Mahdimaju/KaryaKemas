# Product Requirements Document (PRD): KaryaKemas OS
**Sistem Kendali Kas, Piutang B2B, Produksi Batch, dan Operasional Gudang**

| Atribut | Detail |
|---|---|
| **Nama Produk** | KaryaKemas OS |
| **Versi Dokumen** | 1.0 (MVP & Roadmap 90 Hari) |
| **Target Pengguna** | KaryaKemas Supply (12 Karyawan Aktif + Pemilik) |
| **Tujuan Utama** | Menyelamatkan kas Rp135 juta dalam 30 hari tanpa utang baru & tanpa PHK, serta menstabilkan arus kas B2B dan kanal Marketplace |

---

## 1. Latar Belakang & Diagnosis Masalah

**KaryaKemas Supply** mengalami paradoks pertumbuhan (*growth trap*): omzet melonjak 2,5 kali lipat (Rp180 jt $\rightarrow$ Rp460 jt) dan laba bersih akrual naik lebih dari 2 kali lipat (Rp24 jt $\rightarrow$ Rp52 jt), namun saldo kas operasional merosot kritis menjadi **Rp18 juta** menghadapi kewajiban 30 hari sebesar **Rp135 juta**.

### Pemetaan 5 Akar Masalah ke Solusi Sistem
| # | Temuan Lapangan (Akar Masalah) | Dampak Bisnis | Solusi di KaryaKemas OS |
|---|---|---|---|
| 1 | **Piutang B2B macet & komisi berbasis faktur** (Rp142 jt lewat >45 hari; rata-rata cair 47 hari) | Kas tertahan di klien; sales tidak peduli penagihan | **Modul Piutang & Komisi Berbasis Kas:** Blokir order baru bagi klien menunggak, wajib DP 50%, komisi 3% hanya cair saat status faktur `LUNAS`. |
| 2 | **Persetujuan desain lewat WA tanpa batas** (revisi hingga 4x saat cetak berjalan) | Tingkat cacat/cetak ulang melonjak dari 0,8% ke 11,5% | **Gerbang Kunci Desain Final:** Tautan persetujuan digital dengan stempel waktu & klausul biaya revisi; SPK produksi terkunci sebelum desain `DISETUJUI`. |
| 3 | **Produksi tanpa penjadwalan batch** (bongkar-pasang mesin 5x/hari demi klien yang sering menelepon) | 2,5 jam/hari kapasitas terbuang; waktu kirim molor jadi 11 hari | **Penjadwalan Batch Mesin:** Pengelompokan otomatis berdasarkan ukuran wadah & warna tinta; batas maksimal 2x ganti setelan per hari. |
| 4 | **Belanja bahan tunai demi diskon 8%** (40% stok berupa varian lambat laku) | Umur stok membengkak dari 18 hari jadi 54 hari; kas terkunci di gudang | **Modul Likuidasi Stok & Kontrol PO:** Penandaan stok mati (*slow-moving*) untuk paket promo tunai & batas persetujuan PO bahan baku. |
| 5 | **Kanibalisasi kanal tunai (Marketplace)** (staf gudang ditarik mengurus revisi B2B) | Rating toko turun (4,9 $\rightarrow$ 4,5); omzet tunai susut Rp20 jt/bulan | **Pemisahan Jalur Gudang (Dual-Lane):** Alokasi SLA ketat (2 staf khusus Marketplace, 2 staf khusus B2B) dengan antrean terpisah. |

### Batasan Sistem (Constraints)
* **Tenggat Kritis 30 Hari:** Harus membantu mengamankan minimal **Rp135 juta** kas bersih.
* **Tanpa Utang Baru:** Tidak ada integrasi fitur pinjaman/modal kerja eksternal.
* **Tanpa PHK:** Alur kerja dirancang pas untuk kapasitas **12 karyawan aktif**.
* **Pertahankan B2B:** Lini B2B Custom tetap berjalan dengan aturan main yang sehat.

---

## 2. Tujuan Produk & Metrik Keberhasilan (KPI)

### Target Jangka Pendek (Hari 1–30: Penyelamatan Kas)
* **Kas Masuk Terkumpul:** $\ge$ Rp135 juta (target dari penagihan piutang macet, DP pesanan baru, likuidasi stok lambat laku, dan pemulihan tunai Marketplace).
* **Penurunan Piutang >45 Hari:** Minimal 50% dari Rp142 juta tertagih atau terjadwal cicilan mingguan.

### 5 KPI Mingguan Wajib di Dasbor Pemilik (Hari 30–90)
1. **Saldo Kas Bersih vs. Kewajiban 30 Hari** (*Cash Coverage Ratio* minimal $1,2\times$).
2. **Rata-Rata Umur Piutang B2B (DSO):** Turun dari 47 hari menjadi $\le 21$ hari.
3. **Tingkat Cacat & Cetak Ulang:** Turun dari 11,5% menjadi $\le 2,0\%$.
4. **Waktu Kirim Pesanan Custom (Lead Time):** Turun dari 11 hari kerja menjadi $\le 5$ hari kerja.
5. **SLA Pengiriman Marketplace:** $\ge 98\%$ pesanan terkirim di hari yang sama (mengembalikan rating ke $\ge 4,8$).

---

## 3. Peran Pengguna (User Roles) & Matriks Akses

Sistem memetakan hak akses langsung ke struktur 12 karyawan KaryaKemas Supply:

| Peran | Jumlah | Tanggung Jawab Utama di Sistem |
|---|---|---|
| **Pemilik (Owner)** | 1 | Memantau Dasbor KPI, menyetujui PO bahan baku di atas Rp5 jt, memantau progres Misi Kas 30 Hari. |
| **Kepala Operasional** | 1 | Mengatur jadwal *batch* mesin, mengawasi SLA jalur Marketplace vs B2B, menyetujui eskalasi revisi desain. |
| **Admin Keuangan** | 2 | Mencatat kas masuk, memverifikasi DP 50%, menerbitkan faktur, mencairkan komisi sales berbasis kas lunas. |
| **Sales B2B** | 2 | Input pesanan B2B, mengirim tautan *Design Approval* ke klien, menindaklanjuti penagihan piutang klien. |
| **Operator Mesin** | 3 | Melihat antrean *batch* harian (hanya order yang desainnya sudah dikunci & DP lunas), mencatat hasil cetak & cacat. |
| **Staf Gudang & Pengemasan** | 4 | **Jalur A (2 Staf):** Proses pesanan Marketplace (prioritas *same-day*). **Jalur B (2 Staf):** Persiapan bahan & kirim B2B. |

---

## 4. Spesifikasi Fungsional Modul

### Modul 1: Dasbor Pemilik & Pelacak Misi Kas 30 Hari
* **Cash Rescue Progress Bar:** Menampilkan saldo kas saat ini dibanding target Rp135 juta, dipecah berdasarkan sumber kas (Penagihan Piutang, DP B2B, Penjualan Marketplace, Likuidasi Stok).
* **Peringatan Dini (Red Flags):** Notifikasi otomatis jika piutang melewati H+30, stok lambat laku >45 hari, atau SLA Marketplace turun di bawah 95%.
* **Ringkasan 5 KPI Mingguan:** Perbandingan angka *Baseline* (Bulan 6) vs. *Aktual Minggu Ini* vs. *Target*.

### Modul 2: Manajemen Piutang B2B, Aturan DP & Komisi Sales
* **Credit Hold Otomatis:** Klien dengan faktur lewat jatuh tempo >30 hari otomatis berstatus `TERBLOKIR`. Sales tidak dapat membuat pesanan baru sebelum ada pelunasan parsial/penuh.
* **Skema Pembayaran Baru:** Pesanan B2B wajib mencatat **DP 50%** sebelum masuk antrean cetak, dan pelunasan **50% sebelum barang dikirim** (atau tempo maksimal 14 hari khusus klien *Tier A* dengan rekam jejak bersih).
* **Kalkulator Komisi Berbasis Kas:** Komisi 3% ditampilkan dalam dua kolom: *Komisi Tertunda* (faktur terbit) dan *Komisi Siap Cair* (hanya berpindah saat Admin Keuangan memverifikasi kas masuk 100%).
* **Log Penagihan:** Tombol cepat untuk mencatat jadwal janji bayar klien (*Promise to Pay*) dan menghasilkan pesan pengingat WhatsApp terstruktur.

### Modul 3: Gerbang Kunci Desain Final (Design Approval Gate)
* **Upload Proofing & Spesifikasi:** Sales mengunggah gambar *mockup*, kode warna tinta, ukuran wadah, dan posisi cetak.
* **Tautan Persetujuan Klien:** Sistem menghasilkan tautan unik (*shareable link*) yang dikirim ke klien. Klien wajib mencentang persetujuan klausul: *"Desain sudah final. Revisi setelah tombol ini ditekan dikenakan biaya cetak ulang 100%."*
* **Hard Gate ke Produksi:** Pesanan dengan status `MENUNGGU_DESAIN` atau `REVISI` tidak akan muncul di layar Operator Mesin.

### Modul 4: Penjadwalan Batch Mesin Cetak (Batch Scheduler)
* **Pengelompokan Otomatis:** Mengelompokkan antrean pesanan siap cetak berdasarkan kesamaan **Ukuran Wadah** (misal: *Cup 16oz*, *Paper Bowl 650ml*) dan **Warna Tinta**.
* **Batas Ganti Setelan (Changeover Limit):** Sistem menandai jadwal jika jumlah bongkar-pasang mesin melebihi 2 kali per shift dan menyarankan penggabungan *batch*.
* **Pelacakan Cacat (Scrap Log):** Operator wajib menginput jumlah cetak berhasil vs. cacat per *batch* untuk memantau penurunan angka 11,5%.

### Modul 5: Likuidasi Stok & Pemisahan Jalur Gudang
* **Detektor Stok Lambat Laku (Slow-Moving):** Menandai SKU bahan baku yang mengendap >30 hari. Menyediakan tombol **"Buat Paket Promo Tunai"** untuk dijual cepat ke klien kafe/UMKM dengan syarat bayar tunai.
* **Papan Antrean Ganda (Dual-Lane Kanban):**
  * **Jalur 1 — Marketplace (Tunai Cepat):** Menekankan batas waktu kirim (*cut-off* pukul 15.00).
  * **Jalur 2 — B2B Custom:** Terpisah secara visual dan penugasan staf agar tidak mengganggu pengiriman Marketplace.

---

## 5. Alur Kerja Sistem (End-to-End Workflow)

```text
[Sales B2B Input Order]
         │
         ▼
(Cek Riwayat Piutang Klien) ──[Menunggak >30 Hari]──► [BLOKIR ORDER & ARAHKAN PENAGIHAN]
         │ [Bersih]
         ▼
[Kirim Link Approval Desain] ──[Revisi Klien]──► [Update Mockup (Maks 2x Gratis)]
         │ [Klien Klik "SETUJU FINAL"]
         ▼
[Verifikasi DP 50% oleh Admin Keuangan]
         │ [DP Terkonfirmasi Masuk Rekening]
         ▼
[Masuk Antrean Batch Mesin] ──► [Dikelompokkan per Ukuran & Tinta] ──► [Cetak & QC]
         │
         ▼
[Pelunasan / Konfirmasi Kirim] ──► [Jalur Gudang B2B] ──► [Kas Lunas 100%]
                                                                 │
                                                                 ▼
                                                [Komisi 3% Sales Berubah Jadi SIAP CAIR]
```

---

## 6. Rancangan Skema Data (Database Schema)

Struktur entitas inti untuk implementasi relasional (PostgreSQL / Supabase):

1. **`clients`**: `id`, `name`, `tier` (A/B/C), `credit_limit`, `is_blocked`, `overdue_amount`, `sales_id`.
2. **`orders`**: `id`, `order_code`, `channel` (`B2B` | `MARKETPLACE`), `client_id`, `total_amount`, `dp_amount`, `dp_paid_at`, `status` (`DRAFT`, `DESIGN_PENDING`, `READY_TO_PRINT`, `IN_PRODUCTION`, `SHIPPED`, `COMPLETED`), `sla_deadline`.
3. **`design_approvals`**: `id`, `order_id`, `mockup_url`, `cup_size`, `ink_color`, `revision_count`, `approved_at`, `client_ip_or_signature`, `is_locked`.
4. **`production_batches`**: `id`, `batch_date`, `machine_id`, `cup_size`, `ink_color`, `total_qty`, `defect_qty`, `operator_id`, `status`.
5. **`invoices`**: `id`, `order_id`, `amount`, `due_date`, `paid_amount`, `paid_at`, `status` (`UNPAID`, `PARTIAL`, `OVERDUE`, `PAID`).
6. **`commissions`**: `id`, `sales_id`, `invoice_id`, `amount`, `status` (`PENDING_PAYMENT`, `ELIGIBLE`, `DISBURSED`).
7. **`inventory_items`**: `id`, `sku`, `name`, `stock_qty`, `unit_cost`, `days_in_warehouse`, `is_slow_moving`, `promo_price`.

---

## 7. Arsitektur Teknis & Stack Rekomendasi

Agar aplikasi cepat dibangun, hemat biaya (sesuai kondisi krisis kas), dan mudah digunakan lewat HP/tablet oleh staf gudang maupun operator mesin:

* **Frontend:** Next.js (App Router) + Tailwind CSS + Lucide Icons (Responsif untuk Desktop Admin & Tablet/Mobile Operator/Gudang).
* **Backend & Database:** Supabase (PostgreSQL + Row Level Security untuk hak akses 6 peran + Storage untuk file *mockup* desain).
* **Notifikasi & Integrasi:** WhatsApp Click-to-Chat URL (tanpa biaya API bulanan di fase awal) untuk pengiriman tautan *Design Approval* dan pengingat piutang.
* **Hosting:** Vercel (Tier Gratis/Pro rendah biaya).

---

## 8. Peta Jalan Pengembangan (Development Roadmap)

### Fase 1: Penyelamatan Kas & Disiplin Piutang (Minggu 1–2)
* **Fokus:** Menghentikan kebocoran kas secepat mungkin.
* **Deliverables:**
  * Autentikasi & Manajemen 6 Peran Pengguna.
  * Dasbor Pemilik & Pelacak Misi Kas Rp135 Juta.
  * Modul Piutang B2B, *Credit Hold* otomatis, dan Kalkulator Komisi Berbasis Kas.
  * Modul Likuidasi Stok Lambat Laku (*Slow-Moving Tracker*).

### Fase 2: Kendali Produksi & Pemulihan Kanal Tunai (Minggu 3–4)
* **Fokus:** Menurunkan cacat 11,5% dan mengembalikan rating Marketplace.
* **Deliverables:**
  * Gerbang Kunci Desain Final (*Design Approval Link* untuk klien).
  * Penjadwalan *Batch* Mesin Cetak + Pencatatan Cacat (*Scrap Log*).
  * Papan Jalur Ganda Gudang (Pemisahan SLA Marketplace vs B2B).

### Fase 3: Stabilisasi & Otomatisasi (Hari 60–90)
* **Fokus:** Pertumbuhan B2B yang sehat dan terukur.
* **Deliverables:**
  * Laporan Mingguan KPI Otomatis (ekspor PDF/CSV untuk evaluasi pemilik).
  * Integrasi *webhook* mutasi bank / *payment gateway* untuk verifikasi DP otomatis.
  * Sistem persetujuan PO bahan baku berjenjang berdasarkan perputaran stok (*Reorder Point*).