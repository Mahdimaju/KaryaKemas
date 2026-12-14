"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decidePurchaseOrder } from "@/lib/actions";
import { formatIDR, formatIDRCompact, formatPercent } from "@/lib/format";
import type { AuditLog, CashSource, PurchaseOrder, StaffProfile } from "@/lib/types";
import {
  EmptyState,
  FeedbackNotice,
  HardGateBanner,
  StatusStamp,
} from "./StateViews";

interface DashboardMetricsView {
  currentCash: number;
  cashAdded: number;
  cashTarget: number;
  cashProgressPct: number;
  cashCoverageRatio: number;
  cashBySource: Record<CashSource, number>;
  overdueTotal: number;
  overdueOver45: number;
  blockedClientsCount: number;
  currentDso: number;
  defectRatePct: number;
  leadTimeDays: number;
  marketplaceSlaPct: number;
  slowMovingItemsCount: number;
  slowMovingCapital: number;
  pendingOwnerPOs: PurchaseOrder[];
  readyToPrintCount: number;
}

const CASH_CHANNELS: Array<{
  key: CashSource;
  label: string;
  href: string;
  actionText: string;
}> = [
  {
    key: "AR_COLLECTION",
    label: "Penagihan Piutang B2B",
    href: "/ar",
    actionText: "Tagih piutang",
  },
  {
    key: "B2B_DP",
    label: "DP 50% Pesanan B2B",
    href: "/ar",
    actionText: "Verifikasi DP",
  },
  {
    key: "MARKETPLACE",
    label: "Tunai Marketplace",
    href: "/warehouse",
    actionText: "Kirim Jalur A",
  },
  {
    key: "STOCK_LIQUIDATION",
    label: "Likuidasi Stok Lambat",
    href: "/warehouse",
    actionText: "Jual promo tunai",
  },
];

export default function DashboardClient({
  profile,
  metrics,
  rescueDayCurrent,
  rescueDayTotal,
  auditLogs,
}: {
  profile: StaffProfile;
  metrics: DashboardMetricsView;
  rescueDayCurrent: number;
  rescueDayTotal: number;
  auditLogs: AuditLog[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  const deficit = Math.max(0, metrics.cashTarget - metrics.currentCash);
  const daysLeft = Math.max(0, rescueDayTotal - rescueDayCurrent);

  const kpiRows = [
    {
      name: "Saldo Kas vs Kewajiban 30 Hari",
      baseline: "0,13x (Rp18 jt)",
      actual: `${metrics.cashCoverageRatio.toFixed(2).replace(".", ",")}x (${formatIDRCompact(
        metrics.currentCash,
      )})`,
      target: ">= 1,20x (Rp162 jt)",
      tone:
        metrics.cashCoverageRatio >= 1.2
          ? ("safe" as const)
          : metrics.cashCoverageRatio >= 0.6
            ? ("warn" as const)
            : ("danger" as const),
      statusText:
        metrics.cashCoverageRatio >= 1.2
          ? "Aman"
          : metrics.cashCoverageRatio >= 0.6
            ? "Membaik"
            : "Kritis",
    },
    {
      name: "Rata-Rata Umur Piutang B2B (DSO)",
      baseline: "47 hari",
      actual: `${metrics.currentDso} hari`,
      target: "<= 21 hari",
      tone:
        metrics.currentDso <= 21
          ? ("safe" as const)
          : metrics.currentDso <= 35
            ? ("warn" as const)
            : ("danger" as const),
      statusText:
        metrics.currentDso <= 21
          ? "Tercapai"
          : metrics.currentDso <= 35
            ? "Menurun"
            : "Tertahan",
    },
    {
      name: "Tingkat Cacat & Cetak Ulang",
      baseline: "11,5%",
      actual: formatPercent(metrics.defectRatePct),
      target: "<= 2,0%",
      tone:
        metrics.defectRatePct <= 2
          ? ("safe" as const)
          : metrics.defectRatePct <= 5
            ? ("warn" as const)
            : ("danger" as const),
      statusText:
        metrics.defectRatePct <= 2
          ? "Terkendali"
          : metrics.defectRatePct <= 5
            ? "Pantau"
            : "Tinggi",
    },
    {
      name: "Waktu Kirim Custom (Lead Time)",
      baseline: "11 hari kerja",
      actual: `${metrics.leadTimeDays} hari kerja`,
      target: "<= 5 hari kerja",
      tone:
        metrics.leadTimeDays <= 5
          ? ("safe" as const)
          : metrics.leadTimeDays <= 8
            ? ("warn" as const)
            : ("danger" as const),
      statusText:
        metrics.leadTimeDays <= 5
          ? "Sesuai SLA"
          : metrics.leadTimeDays <= 8
            ? "Proses"
            : "Molor",
    },
    {
      name: "SLA Kirim Marketplace (Hari Sama)",
      baseline: "Rating 4,5 (<85%)",
      actual: formatPercent(metrics.marketplaceSlaPct, 0),
      target: ">= 98% (Rating >= 4,8)",
      tone:
        metrics.marketplaceSlaPct >= 98
          ? ("safe" as const)
          : metrics.marketplaceSlaPct >= 80
            ? ("warn" as const)
            : ("danger" as const),
      statusText:
        metrics.marketplaceSlaPct >= 98
          ? "Pulih"
          : metrics.marketplaceSlaPct >= 80
            ? "Kejar 15.00"
            : "Di Bawah 95%",
    },
  ];

  function handlePoDecision(poId: string, decision: "APPROVED" | "REJECTED") {
    setFeedback(null);
    startTransition(async () => {
      const res = await decidePurchaseOrder(poId, decision);
      setFeedback({ ok: res.ok, message: res.message });
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      {/* Page Title Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="ledger-num text-xs font-bold text-muted">
            MANIFEST 01 / DASBOR PEMILIK
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink mt-1">
            Misi Penyelamatan Kas 30 Hari
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/ar" className="stamp-btn stamp-btn-terracotta text-xs">
            Tagih Piutang & Verifikasi Kas
          </Link>
          <Link href="/production" className="stamp-btn stamp-btn-surface text-xs">
            Antrean Siap Cetak ({metrics.readyToPrintCount})
          </Link>
        </div>
      </div>

      {feedback ? (
        <FeedbackNotice
          ok={feedback.ok}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      {/* BAND 1 (Single Dominant Focal Point): 30-Day Cash Rescue Ledger */}
      <section
        aria-labelledby="cash-mission-heading"
        className="die-sheet-strong p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <p
              id="cash-mission-heading"
              className="text-xs font-extrabold text-terracotta-ink"
            >
              TARGET WAJIB 30 HARI (TANPA UTANG BARU, TANPA PHK)
            </p>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="ledger-num text-3xl sm:text-4xl font-extrabold text-ink">
                {formatIDR(metrics.currentCash)}
              </p>
              <p className="ledger-num text-sm sm:text-base font-semibold text-muted">
                dari target {formatIDR(metrics.cashTarget)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            <div className="px-3 py-2 bg-kraft-recess border border-border-control">
              <span className="block text-muted">Sisa kebutuhan kas</span>
              <span className="ledger-num text-sm font-extrabold text-crimson-alert">
                {formatIDR(deficit)}
              </span>
            </div>
            <div className="px-3 py-2 bg-kraft-recess border border-border-control">
              <span className="block text-muted">Tambahan kas tercatat</span>
              <span className="ledger-num text-sm font-extrabold text-emerald-safe">
                +{formatIDR(metrics.cashAdded)}
              </span>
            </div>
            <div className="px-3 py-2 bg-kraft-recess border border-border-control">
              <span className="block text-muted">Sisa waktu misi</span>
              <span className="ledger-num text-sm font-extrabold text-ink">
                {daysLeft} hari (Hari {rescueDayCurrent}/{rescueDayTotal})
              </span>
            </div>
          </div>
        </div>

        {/* Mechanical Progress Bar */}
        <div className="space-y-1.5">
          <div
            className="h-5 w-full bg-kraft-recess border-2 border-ink flex overflow-hidden"
            role="progressbar"
            aria-valuenow={Math.round(metrics.cashProgressPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Persentase penyelamatan kas menuju Rp135 juta"
          >
            <div
              className="h-full bg-terracotta transition-all duration-300"
              style={{ width: `${Math.max(3, metrics.cashProgressPct)}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-muted ledger-num">
            <span>Saldo Awal Rp18 jt</span>
            <span className="font-bold text-ink">
              Tercapai {formatPercent(metrics.cashProgressPct)}
            </span>
            <span>Kewajiban Rp135 jt</span>
          </div>
        </div>

        {/* 4-Channel Cash Breakdown Strip */}
        <div className="pt-4 perforation-x grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CASH_CHANNELS.map((ch) => (
            <div
              key={ch.key}
              className="p-3 bg-kraft-recess border border-border-sharp flex flex-col justify-between gap-2"
            >
              <div>
                <p className="text-xs font-bold text-muted">{ch.label}</p>
                <p className="ledger-num text-lg font-extrabold text-ink mt-0.5">
                  {formatIDR(metrics.cashBySource[ch.key])}
                </p>
              </div>
              <Link
                href={ch.href}
                className="text-xs font-bold text-terracotta-ink underline hover:text-ink min-h-8 inline-flex items-center"
              >
                {ch.actionText}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* BAND 2 (Asymmetric 7:5 Composition): 5 Weekly KPIs Ledger + Red Flags Desk */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="kpi-ledger-heading"
          className="xl:col-span-7 die-sheet overflow-hidden"
        >
          <div className="px-5 py-4 border-b-[1.5px] border-border-sharp flex flex-wrap items-center justify-between gap-2 bg-kraft-recess">
            <div>
              <h2 id="kpi-ledger-heading" className="text-base font-extrabold text-ink">
                5 KPI Mingguan Wajib (Hari 30 hingga 90)
              </h2>
              <p className="text-xs text-muted">
                Perbandingan angka Baseline Bulan 6 terhadap Aktual dan Target pemulihan.
              </p>
            </div>
            <span className="ledger-num text-xs font-bold text-muted">
              5 METRIK KUNCI
            </span>
          </div>

          <div className="divide-y divide-border-sharp">
            {kpiRows.map((kpi, idx) => (
              <div
                key={kpi.name}
                className="p-4 sm:px-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center"
              >
                <div className="sm:col-span-5">
                  <p className="text-xs ledger-num text-muted">KPI 0{idx + 1}</p>
                  <p className="text-sm font-bold text-ink">{kpi.name}</p>
                </div>
                <div className="sm:col-span-2 text-xs">
                  <span className="text-muted block">Baseline Bln 6</span>
                  <span className="ledger-num font-semibold text-ink">
                    {kpi.baseline}
                  </span>
                </div>
                <div className="sm:col-span-3 text-xs">
                  <span className="text-muted block">Aktual / Target</span>
                  <span className="ledger-num font-extrabold text-ink">
                    {kpi.actual}
                  </span>
                  <span className="block ledger-num text-[11px] text-muted">
                    Target {kpi.target}
                  </span>
                </div>
                <div className="sm:col-span-2 sm:text-right">
                  <StatusStamp tone={kpi.tone}>{kpi.statusText}</StatusStamp>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Red Flags & Owner PO Approval Desk */}
        <section
          aria-labelledby="red-flags-heading"
          className="xl:col-span-5 space-y-4"
        >
          <div className="die-sheet p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id="red-flags-heading" className="text-base font-extrabold text-ink">
                Peringatan Dini (Red Flags)
              </h2>
              <StatusStamp
                tone={
                  metrics.blockedClientsCount > 0 || metrics.marketplaceSlaPct < 95
                    ? "danger"
                    : "safe"
                }
              >
                {metrics.blockedClientsCount > 0 || metrics.marketplaceSlaPct < 95
                  ? "Perlu Tindakan"
                  : "Normal"}
              </StatusStamp>
            </div>

            <div className="space-y-3">
              {metrics.overdueOver45 > 0 ? (
                <HardGateBanner
                  code="AR > 45H"
                  title={`${metrics.blockedClientsCount} klien B2B menunggak ${formatIDRCompact(
                    metrics.overdueOver45,
                  )}`}
                  description="Credit Hold aktif otomatis. Tagih minimal 50% untuk memulihkan kas."
                  action={
                    <Link href="/ar" className="stamp-btn stamp-btn-surface text-xs">
                      Buka Piutang
                    </Link>
                  }
                />
              ) : (
                <div className="p-3 bg-emerald-soft border border-emerald-safe text-xs font-bold text-emerald-safe">
                  Seluruh piutang di atas 45 hari telah tertagih.
                </div>
              )}

              {metrics.slowMovingItemsCount > 0 ? (
                <div className="p-4 bg-terracotta-soft border-[1.5px] border-terracotta-ink space-y-2">
                  <p className="text-sm font-extrabold text-terracotta-ink">
                    {metrics.slowMovingItemsCount} SKU bahan mengendap &gt;30 hari (
                    <span className="ledger-num">
                      {formatIDRCompact(metrics.slowMovingCapital)}
                    </span>
                    )
                  </p>
                  <p className="text-xs text-ink">
                    Cairkan stok lambat laku menjadi paket promo tunai agar kas gudang kembali bergerak.
                  </p>
                  <Link
                    href="/warehouse"
                    className="stamp-btn stamp-btn-surface text-xs"
                  >
                    Kelola Likuidasi Stok
                  </Link>
                </div>
              ) : null}

              {metrics.marketplaceSlaPct < 95 ? (
                <div className="p-4 bg-kraft-recess border-[1.5px] border-ink space-y-2">
                  <p className="text-sm font-extrabold text-ink">
                    SLA Marketplace hari ini {formatPercent(metrics.marketplaceSlaPct, 0)}{" "}
                    (di bawah batas 95%)
                  </p>
                  <p className="text-xs text-muted">
                    Pastikan 2 staf Jalur A tetap fokus mengirim paket tunai sebelum cut-off pukul 15.00.
                  </p>
                  <Link
                    href="/warehouse"
                    className="stamp-btn stamp-btn-surface text-xs"
                  >
                    Pantau Jalur A Marketplace
                  </Link>
                </div>
              ) : null}
            </div>
          </div>

          {/* Owner Raw-Material PO Gate (> Rp5 jt) */}
          <div className="die-sheet p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-ink">
                Kontrol PO Bahan Baku (&gt; Rp5 Juta)
              </h2>
              <span className="ledger-num text-xs font-bold text-muted">
                {metrics.pendingOwnerPOs.length} menunggu
              </span>
            </div>

            {metrics.pendingOwnerPOs.length === 0 ? (
              <EmptyState
                title="Tidak ada PO bahan di atas Rp5 juta yang menunggu"
                cause="Semua pengajuan pembelian bahan bernilai besar telah diputuskan oleh Pemilik."
              />
            ) : (
              <ul className="space-y-3">
                {metrics.pendingOwnerPOs.map((po) => (
                  <li
                    key={po.id}
                    className="p-3.5 bg-kraft-recess border border-border-control space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="ledger-num text-xs font-bold text-terracotta-ink">
                          {po.poCode}
                        </p>
                        <p className="text-sm font-bold text-ink">
                          {po.supplierName}
                        </p>
                        <p className="text-xs text-muted">{po.itemSummary}</p>
                      </div>
                      <span className="ledger-num text-sm font-extrabold text-ink shrink-0">
                        {formatIDR(po.amount)}
                      </span>
                    </div>

                    {profile.role === "OWNER" ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handlePoDecision(po.id, "REJECTED")}
                          className="stamp-btn stamp-btn-danger text-xs flex-1"
                        >
                          Tolak (Tahan Kas)
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handlePoDecision(po.id, "APPROVED")}
                          className="stamp-btn stamp-btn-surface text-xs flex-1"
                        >
                          Setujui PO
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs font-semibold text-muted">
                        Ganti peran ke Pemilik untuk menyetujui atau menolak PO di atas Rp5 jt.
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* BAND 3: Live Financial & Operational Audit Trail */}
      <section aria-labelledby="audit-trail-heading" className="die-sheet overflow-hidden">
        <div className="px-5 py-3.5 border-b-[1.5px] border-border-sharp bg-kraft-recess flex items-center justify-between gap-2">
          <h2 id="audit-trail-heading" className="text-sm font-extrabold text-ink">
            Jurnal Audit Keuangan & Keputusan Sistem
          </h2>
          <span className="ledger-num text-xs text-muted">
            {auditLogs.length} catatan terbaru
          </span>
        </div>

        {auditLogs.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="Belum ada aktivitas audit"
              cause="Setiap verifikasi pembayaran, perubahan blokir klien, dan pencairan komisi akan tercatat otomatis di sini."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border-sharp bg-surface text-muted">
                  <th className="py-2.5 px-4 font-bold">Aktor & Peran</th>
                  <th className="py-2.5 px-4 font-bold">Aksi</th>
                  <th className="py-2.5 px-4 font-bold">Entitas</th>
                  <th className="py-2.5 px-4 font-bold">Sebelum</th>
                  <th className="py-2.5 px-4 font-bold">Sesudah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-sharp">
                {auditLogs.slice(0, 8).map((log) => (
                  <tr key={log.id} className="hover:bg-kraft-recess">
                    <td className="py-2.5 px-4 font-bold text-ink whitespace-nowrap">
                      {log.actorName}{" "}
                      <span className="font-normal text-muted">({log.actorRole})</span>
                    </td>
                    <td className="py-2.5 px-4 ledger-num font-bold text-terracotta-ink whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 ledger-num text-ink whitespace-nowrap">
                      {log.entityId}
                    </td>
                    <td className="py-2.5 px-4 text-muted">{log.beforeValue}</td>
                    <td className="py-2.5 px-4 font-semibold text-ink">
                      {log.afterValue}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
