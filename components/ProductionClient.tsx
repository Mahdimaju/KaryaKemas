"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { groupOrdersIntoBatch, recordScrapLog } from "@/lib/actions";
import { formatNumber, formatPercent } from "@/lib/format";
import type { Order, ProductionBatch, StaffProfile } from "@/lib/types";
import {
  EmptyState,
  FeedbackNotice,
  HardGateBanner,
  SheetDialog,
  StatusStamp,
} from "./StateViews";

const MACHINES = ["Mesin Cetak 1", "Mesin Cetak 2", "Mesin Cetak 3"] as const;

export default function ProductionClient({
  profile,
  orders,
  batches,
}: {
  profile: StaffProfile;
  orders: Order[];
  batches: ProductionBatch[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [batchDate, setBatchDate] = useState("2026-12-14");
  const [selectedMachine, setSelectedMachine] =
    useState<(typeof MACHINES)[number]>("Mesin Cetak 2");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    warning?: string;
  } | null>(null);

  const [scrapBatch, setScrapBatch] = useState<ProductionBatch | null>(null);
  const [goodQty, setGoodQty] = useState("");
  const [defectQty, setDefectQty] = useState("");

  const readyOrders = useMemo(
    () => orders.filter((o) => o.status === "READY_TO_PRINT"),
    [orders],
  );
  const gatedOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.channel === "B2B" &&
          (o.status === "DESIGN_PENDING" || o.status === "WAITING_DP"),
      ).length,
    [orders],
  );

  // Auto-group READY_TO_PRINT orders by exact (cupSize + inkColor)
  const readyClusters = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const o of readyOrders) {
      const key = `${o.cupSize}|||${o.inkColor}`;
      const list = map.get(key) ?? [];
      list.push(o);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([key, list]) => {
      const [cupSize, inkColor] = key.split("|||");
      return {
        key,
        cupSize,
        inkColor,
        orders: list,
        totalQty: list.reduce((sum, item) => sum + item.qty, 0),
      };
    });
  }, [readyOrders]);

  const batchesOnDate = batches.filter((b) => b.batchDate === batchDate);
  const changeoversCount = Math.max(0, batchesOnDate.length - 1);
  const canSchedule = ["OWNER", "OPS_HEAD"].includes(profile.role);
  const canLogScrap = ["OWNER", "OPS_HEAD", "OPERATOR"].includes(profile.role);

  function handleScheduleCluster(orderIds: string[]) {
    setFeedback(null);
    startTransition(async () => {
      const res = await groupOrdersIntoBatch({
        orderIds,
        machineId: selectedMachine,
        batchDate,
      });
      setFeedback({ ok: res.ok, message: res.message, warning: res.warning });
      if (res.ok) router.refresh();
    });
  }

  function openScrapDialog(batch: ProductionBatch) {
    setScrapBatch(batch);
    setGoodQty(String(batch.goodQty || Math.round(batch.totalQty * 0.985)));
    setDefectQty(String(batch.defectQty || Math.round(batch.totalQty * 0.015)));
  }

  function handleSaveScrap(e: React.FormEvent) {
    e.preventDefault();
    if (!scrapBatch) return;
    startTransition(async () => {
      const res = await recordScrapLog({
        batchId: scrapBatch.id,
        goodQty: Number(goodQty),
        defectQty: Number(defectQty),
      });
      setFeedback({ ok: res.ok, message: res.message, warning: res.warning });
      if (res.ok) {
        setScrapBatch(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="ledger-num text-xs font-bold text-muted">
            MANIFEST 04 / PENJADWALAN BATCH MESIN & SCRAP LOG
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink mt-1">
            Antrean Batch Mesin Cetak
          </h1>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="batch-date" className="block text-[11px] font-bold text-muted mb-1">
              Tanggal Shift
            </label>
            <input
              id="batch-date"
              type="date"
              value={batchDate}
              onChange={(e) => setBatchDate(e.target.value)}
              className="spec-input text-xs ledger-num"
            />
          </div>
          <div>
            <label htmlFor="machine-pick" className="block text-[11px] font-bold text-muted mb-1">
              Mesin Tujuan
            </label>
            <select
              id="machine-pick"
              value={selectedMachine}
              onChange={(e) =>
                setSelectedMachine(e.target.value as (typeof MACHINES)[number])
              }
              className="spec-input text-xs font-bold"
            >
              {MACHINES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {feedback ? (
        <FeedbackNotice
          ok={feedback.ok}
          message={feedback.message}
          warning={feedback.warning}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      {/* Changeover Limit Gauge & Hard-Gate Filter Info */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div
          className={`lg:col-span-7 die-sheet-strong p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            changeoversCount > 2
              ? "bg-crimson-soft border-crimson-alert"
              : "bg-emerald-soft border-emerald-safe"
          }`}
        >
          <div>
            <p className="text-xs font-extrabold text-ink">
              Indikator Changeover Shift ({batchDate})
            </p>
            <p className="text-sm font-bold text-ink mt-0.5">
              {changeoversCount <= 2
                ? "Ganti setelan masih dalam batas aman (maksimal 2x/shift)."
                : "Batas 2x ganti setelan terlewati. Gabungkan SPK dengan ukuran dan tinta seragam."}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <span
              className={`ledger-num text-2xl font-extrabold ${
                changeoversCount > 2 ? "text-crimson-alert" : "text-emerald-safe"
              }`}
            >
              {changeoversCount} / 2
            </span>
            <span className="block text-[11px] font-bold text-muted">
              {batchesOnDate.length} batch terjadwal
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 die-sheet p-4 bg-kraft-recess flex flex-col justify-between gap-2">
          <p className="text-xs font-extrabold text-ink">
            Filter Hard Gate Produksi Aktif
          </p>
          <p className="text-xs text-muted">
            <strong className="ledger-num text-ink">{gatedOrdersCount} SPK B2B</strong>{" "}
            disembunyikan otomatis dari operator karena desain belum dikunci atau DP 50% belum masuk.
          </p>
          <div className="flex gap-3 text-xs font-bold">
            <Link href="/design" className="underline text-terracotta-ink">
              Cek Kunci Desain
            </Link>
            <Link href="/ar" className="underline text-ink">
              Cek DP 50%
            </Link>
          </div>
        </div>
      </div>

      {/* Auto-Grouped Ready-to-Print Clusters */}
      <section aria-labelledby="ready-clusters-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="ready-clusters-heading" className="text-base font-extrabold text-ink">
            Pengelompokan Otomatis SPK Siap Cetak ({readyOrders.length} SPK)
          </h2>
          <span className="text-xs text-muted">
            Dikelompokkan per Ukuran Wadah + Warna Tinta
          </span>
        </div>

        {readyClusters.length === 0 ? (
          <EmptyState
            title="Belum ada pesanan baru di antrean SIAP CETAK"
            cause="Pesanan masuk otomatis ke sini setelah desain final dikunci klien dan Admin Keuangan memverifikasi DP 50%."
            action={
              <Link href="/ar" className="stamp-btn stamp-btn-surface text-xs">
                Verifikasi DP di Piutang
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {readyClusters.map((cluster) => (
              <div
                key={cluster.key}
                className="die-sheet-strong p-5 space-y-4 bg-surface"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <StatusStamp tone="safe">
                      {cluster.orders.length} SPK SERAGAM
                    </StatusStamp>
                    <h3 className="text-lg font-extrabold text-ink mt-2">
                      {cluster.cupSize}
                    </h3>
                    <p className="text-xs font-bold text-terracotta-ink">
                      Tinta: {cluster.inkColor}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="block text-xs text-muted">Total Gabungan</span>
                    <span className="ledger-num text-xl font-extrabold text-ink">
                      {formatNumber(cluster.totalQty)} pcs
                    </span>
                  </div>
                </div>

                <ul className="divide-y divide-border-sharp border border-border-sharp bg-kraft-recess text-xs">
                  {cluster.orders.map((o) => (
                    <li
                      key={o.id}
                      className="px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <span>
                        <strong className="ledger-num text-ink">{o.orderCode}</strong>{" "}
                        <span className="text-muted">{o.customerLabel}</span>
                      </span>
                      <span className="ledger-num font-bold text-ink">
                        {formatNumber(o.qty)} pcs
                      </span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={!canSchedule || isPending}
                  onClick={() =>
                    handleScheduleCluster(cluster.orders.map((o) => o.id))
                  }
                  className="stamp-btn stamp-btn-terracotta w-full text-xs"
                >
                  {canSchedule
                    ? `Jadwalkan Gabungan ke ${selectedMachine} (1x Setelan)`
                    : "Penjadwalan Batch (Khusus Kepala Ops / Pemilik)"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Batch Board & Operator Scrap Log */}
      <section aria-labelledby="batch-board-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="batch-board-heading" className="text-base font-extrabold text-ink">
            Papan Batch Mesin & Pelacakan Cacat (Scrap Log)
          </h2>
          <span className="ledger-num text-xs text-muted">
            Target Cacat &lt;= 2,0% (Baseline 11,5%)
          </span>
        </div>

        {batches.length === 0 ? (
          <EmptyState
            title="Belum ada batch mesin terjadwal"
            cause="Jadwalkan klaster pesanan siap cetak di atas agar operator mesin dapat memulai produksi."
          />
        ) : (
          <div className="space-y-3">
            {batches.map((batch) => {
              const recordedTotal = batch.goodQty + batch.defectQty;
              const scrapPct =
                recordedTotal > 0 ? (batch.defectQty / recordedTotal) * 100 : null;

              return (
                <article
                  key={batch.id}
                  className="die-sheet p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="ledger-num text-xs font-extrabold px-2 py-0.5 bg-ink text-kraft-bg">
                        {batch.batchCode}
                      </span>
                      <span className="text-xs font-extrabold text-ink">
                        {batch.machineId}
                      </span>
                      <span className="ledger-num text-xs text-muted">
                        {batch.batchDate}
                      </span>
                      <StatusStamp
                        tone={batch.status === "DONE" ? "safe" : "warn"}
                      >
                        {batch.status === "DONE" ? "SELESAI CETAK" : "DALAM ANTREAN"}
                      </StatusStamp>
                    </div>

                    <p className="text-base font-extrabold text-ink">
                      {batch.cupSize} / {batch.inkColor}
                    </p>
                    <p className="text-xs text-muted">
                      Operator: <strong className="text-ink">{batch.operatorName}</strong>{" "}
                      | Target batch:{" "}
                      <strong className="ledger-num text-ink">
                        {formatNumber(batch.totalQty)} pcs
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="grid grid-cols-3 gap-3 text-xs bg-kraft-recess p-2.5 border border-border-sharp">
                      <div>
                        <span className="block text-muted">Jadi</span>
                        <span className="ledger-num font-extrabold text-emerald-safe">
                          {formatNumber(batch.goodQty)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-muted">Cacat</span>
                        <span className="ledger-num font-extrabold text-crimson-alert">
                          {formatNumber(batch.defectQty)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-muted">Rasio</span>
                        <span
                          className={`ledger-num font-extrabold ${
                            scrapPct === null
                              ? "text-muted"
                              : scrapPct <= 2
                                ? "text-emerald-safe"
                                : "text-crimson-alert"
                          }`}
                        >
                          {scrapPct === null ? "Belum" : formatPercent(scrapPct)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canLogScrap || isPending}
                      onClick={() => openScrapDialog(batch)}
                      className="stamp-btn stamp-btn-primary text-xs min-h-12"
                    >
                      Input Hasil Cetak & Cacat
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Operator Scrap Log Modal */}
      <SheetDialog
        open={Boolean(scrapBatch)}
        title={`Input Hasil Cetak: ${scrapBatch?.batchCode ?? ""}`}
        subtitle={
          scrapBatch
            ? `${scrapBatch.machineId} | ${scrapBatch.cupSize} (${formatNumber(
                scrapBatch.totalQty,
              )} pcs target)`
            : undefined
        }
        onClose={() => setScrapBatch(null)}
      >
        <form onSubmit={handleSaveScrap} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="scrap-good" className="block text-xs font-bold text-ink mb-1">
                Jumlah Cetak Jadi Layak (pcs)
              </label>
              <input
                id="scrap-good"
                type="number"
                min={0}
                required
                value={goodQty}
                onChange={(e) => setGoodQty(e.target.value)}
                className="spec-input ledger-num text-base font-bold"
              />
            </div>
            <div>
              <label htmlFor="scrap-defect" className="block text-xs font-bold text-ink mb-1">
                Jumlah Cacat / Reject (pcs)
              </label>
              <input
                id="scrap-defect"
                type="number"
                min={0}
                required
                value={defectQty}
                onChange={(e) => setDefectQty(e.target.value)}
                className="spec-input ledger-num text-base font-bold"
              />
            </div>
          </div>

          {Number(goodQty) + Number(defectQty) > 0 ? (
            <div className="p-3 bg-kraft-recess border border-border-control text-xs flex justify-between items-center">
              <span className="font-bold text-muted">Persentase Cacat Batch Ini:</span>
              <span
                className={`ledger-num text-base font-extrabold ${
                  (Number(defectQty) / (Number(goodQty) + Number(defectQty))) * 100 <= 2
                    ? "text-emerald-safe"
                    : "text-crimson-alert"
                }`}
              >
                {formatPercent(
                  (Number(defectQty) / (Number(goodQty) + Number(defectQty))) * 100,
                )}
              </span>
            </div>
          ) : null}

          {Number(goodQty) + Number(defectQty) > 0 &&
          (Number(defectQty) / (Number(goodQty) + Number(defectQty))) * 100 > 2 ? (
            <HardGateBanner
              code="SCRAP > 2%"
              title="Rasio cacat melampaui target <= 2,0%"
              description="Tetap catat angka aktual untuk evaluasi Kepala Operasional, jangan menyembunyikan reject."
            />
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setScrapBatch(null)}
              className="stamp-btn stamp-btn-surface text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="stamp-btn stamp-btn-terracotta text-xs"
            >
              Simpan Scrap Log & Kirim ke Gudang B2B
            </button>
          </div>
        </form>
      </SheetDialog>
    </div>
  );
}
