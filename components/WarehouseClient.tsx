"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import {
  activateSlowMovingPromo,
  advanceWarehouseOrder,
  createPurchaseOrder,
  recordPromoCashSale,
} from "@/lib/actions";
import {
  formatIDR,
  formatIDRCompact,
  formatNumber,
  formatPercent,
} from "@/lib/format";
import type {
  InventoryItem,
  Order,
  OrderStatus,
  PurchaseOrder,
  StaffProfile,
} from "@/lib/types";
import {
  EmptyState,
  FeedbackNotice,
  SheetDialog,
  StatusStamp,
} from "./StateViews";

function getCutoffCountdownText(now: Date): { label: string; urgent: boolean } {
  const cutoff = new Date(now);
  cutoff.setHours(15, 0, 0, 0);
  const diffMs = cutoff.getTime() - now.getTime();
  if (diffMs <= 0) {
    return {
      label: "Lewat batas cut-off 15.00 (prioritaskan kirim gelombang pertama esok hari)",
      urgent: true,
    };
  }
  const hrs = Math.floor(diffMs / 3_600_000);
  const mins = Math.floor((diffMs % 3_600_000) / 60_000);
  return {
    label: `Sisa ${hrs} jam ${mins} menit menuju cut-off 15.00 WIB`,
    urgent: hrs < 2,
  };
}

export default function WarehouseClient({
  profile,
  orders,
  inventoryItems,
  purchaseOrders,
}: {
  profile: StaffProfile;
  orders: Order[];
  inventoryItems: InventoryItem[];
  purchaseOrders: PurchaseOrder[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<"DUAL_LANE" | "LIQUIDATION">(
    "DUAL_LANE",
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const [cutoffInfo, setCutoffInfo] = useState<{ label: string; urgent: boolean }>({
    label: "Batas kirim same-day Marketplace pukul 15.00 WIB",
    urgent: false,
  });

  useEffect(() => {
    const update = () => setCutoffInfo(getCutoffCountdownText(new Date()));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, []);

  // Optimistic status progression for slow factory-floor connections (docs/design.md Section 7)
  const [optimisticOrders, setOptimisticOrder] = useOptimistic(
    orders,
    (current, update: { id: string; status: OrderStatus }) =>
      current.map((o) => (o.id === update.id ? { ...o, status: update.status } : o)),
  );

  // Modals
  const [promoItem, setPromoItem] = useState<InventoryItem | null>(null);
  const [promoPrice, setPromoPrice] = useState("");

  const [saleItem, setSaleItem] = useState<InventoryItem | null>(null);
  const [saleQty, setSaleQty] = useState("2000");

  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poSupplier, setPoSupplier] = useState("");
  const [poSummary, setPoSummary] = useState("");
  const [poAmount, setPoAmount] = useState("6500000");

  const laneAOrders = optimisticOrders.filter(
    (o) =>
      o.warehouseLane === "A_MARKETPLACE" &&
      ["PACKING", "SHIPPED", "COMPLETED"].includes(o.status),
  );
  const laneBOrders = optimisticOrders.filter(
    (o) =>
      o.warehouseLane === "B_B2B" &&
      ["PACKING", "SHIPPED", "COMPLETED"].includes(o.status),
  );

  const mpShippedCount = laneAOrders.filter(
    (o) => o.status === "SHIPPED" || o.status === "COMPLETED",
  ).length;
  const mpSlaPct =
    laneAOrders.length > 0 ? (mpShippedCount / laneAOrders.length) * 100 : 100;

  const slowItems = inventoryItems.filter((i) => i.daysInWarehouse > 30);
  const trappedCapital = slowItems.reduce(
    (sum, i) => sum + i.stockQty * i.unitCost,
    0,
  );

  function handleAdvanceOrder(order: Order) {
    const nextStatus: OrderStatus =
      order.status === "PACKING" ? "SHIPPED" : "COMPLETED";
    setFeedback(null);
    startTransition(async () => {
      setOptimisticOrder({ id: order.id, status: nextStatus });
      const res = await advanceWarehouseOrder(order.id);
      setFeedback({ ok: res.ok, message: res.message });
      router.refresh();
    });
  }

  function handleActivatePromo(e: React.FormEvent) {
    e.preventDefault();
    if (!promoItem) return;
    startTransition(async () => {
      const res = await activateSlowMovingPromo({
        itemId: promoItem.id,
        promoPrice: Number(promoPrice),
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setPromoItem(null);
        router.refresh();
      }
    });
  }

  function handleRecordSale(e: React.FormEvent) {
    e.preventDefault();
    if (!saleItem) return;
    startTransition(async () => {
      const res = await recordPromoCashSale({
        itemId: saleItem.id,
        qtySold: Number(saleQty),
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setSaleItem(null);
        router.refresh();
      }
    });
  }

  function handleCreatePO(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createPurchaseOrder({
        supplierName: poSupplier,
        itemSummary: poSummary,
        amount: Number(poAmount),
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setPoModalOpen(false);
        setPoSupplier("");
        setPoSummary("");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="ledger-num text-xs font-bold text-muted">
            MANIFEST 05 / GUDANG JALUR GANDA & LIKUIDASI STOK
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink mt-1">
            Pemisahan Jalur Gudang & Cairkan Stok Lambat
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setPoModalOpen(true)}
          className="stamp-btn stamp-btn-surface text-xs"
        >
          Ajukan PO Bahan Baku
        </button>
      </div>

      {feedback ? (
        <FeedbackNotice
          ok={feedback.ok}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      {/* Accessible ARIA Tabs */}
      <div
        role="tablist"
        aria-label="Bagian modul gudang dan stok"
        className="flex flex-wrap gap-2 border-b-2 border-ink pb-2"
      >
        <button
          type="button"
          role="tab"
          id="tab-lanes"
          aria-selected={activeTab === "DUAL_LANE"}
          aria-controls="panel-lanes"
          onClick={() => setActiveTab("DUAL_LANE")}
          className={`min-h-11 px-4 text-sm font-extrabold border-[1.5px] ${
            activeTab === "DUAL_LANE"
              ? "bg-ink text-kraft-bg border-ink"
              : "bg-surface text-ink border-border-control hover:bg-kraft-recess"
          }`}
        >
          Papan Antrean Ganda ({laneAOrders.length + laneBOrders.length})
        </button>
        <button
          type="button"
          role="tab"
          id="tab-liquidation"
          aria-selected={activeTab === "LIQUIDATION"}
          aria-controls="panel-liquidation"
          onClick={() => setActiveTab("LIQUIDATION")}
          className={`min-h-11 px-4 text-sm font-extrabold border-[1.5px] ${
            activeTab === "LIQUIDATION"
              ? "bg-ink text-kraft-bg border-ink"
              : "bg-surface text-ink border-border-control hover:bg-kraft-recess"
          }`}
        >
          Likuidasi Stok Lambat Laku ({slowItems.length} SKU &gt;30h)
        </button>
      </div>

      {/* TAB 1: Dual-Lane Warehouse Kanban */}
      {activeTab === "DUAL_LANE" ? (
        <section
          role="tabpanel"
          id="panel-lanes"
          aria-labelledby="tab-lanes"
          className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start"
        >
          {/* LANE A: Marketplace Same-Day Cash Channel */}
          <div className="die-sheet-strong overflow-hidden">
            <div className="p-4 sm:p-5 bg-terracotta-soft border-b-2 border-ink space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="ledger-num text-xs font-extrabold px-2 py-0.5 bg-ink text-kraft-bg">
                  JALUR A / 2 STAF KHUSUS
                </span>
                <StatusStamp tone={mpSlaPct >= 95 ? "safe" : "danger"}>
                  SLA Hari Ini: {formatPercent(mpSlaPct, 0)}
                </StatusStamp>
              </div>
              <h2 className="text-lg font-extrabold text-ink">
                Marketplace (Tunai Cepat, Cut-off 15.00)
              </h2>
              <p
                className={`text-xs font-bold ${
                  cutoffInfo.urgent ? "text-crimson-alert" : "text-terracotta-ink"
                }`}
              >
                {cutoffInfo.label}
              </p>
            </div>

            <div className="p-4 space-y-3">
              {laneAOrders.length === 0 ? (
                <EmptyState
                  title="Antrean Jalur A Marketplace kosong"
                  cause="Semua pesanan tunai Marketplace hari ini sudah selesai diproses."
                />
              ) : (
                laneAOrders.map((order) => (
                  <article
                    key={order.id}
                    className="die-sheet p-4 space-y-3 bg-surface"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="ledger-num text-xs font-extrabold text-terracotta-ink">
                          {order.orderCode}
                        </span>
                        <h3 className="text-sm font-extrabold text-ink">
                          {order.customerLabel}
                        </h3>
                        <p className="text-xs text-muted">
                          {order.cupSize} |{" "}
                          <span className="ledger-num font-bold text-ink">
                            {formatNumber(order.qty)} pcs
                          </span>
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="ledger-num text-sm font-extrabold text-ink">
                          {formatIDR(order.totalAmount)}
                        </p>
                        <StatusStamp
                          tone={
                            order.status === "PACKING"
                              ? "warn"
                              : "safe"
                          }
                        >
                          {order.status === "PACKING"
                            ? "SIAP KEMAS"
                            : order.status === "SHIPPED"
                              ? "DIKIRIM"
                              : "SELESAI"}
                        </StatusStamp>
                      </div>
                    </div>

                    {order.status !== "COMPLETED" ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleAdvanceOrder(order)}
                        className="stamp-btn stamp-btn-terracotta w-full text-xs min-h-12"
                      >
                        {order.status === "PACKING"
                          ? "Kirim Same-Day (Catat Kas Tunai)"
                          : "Tandai Diterima Kurir (Selesai)"}
                      </button>
                    ) : null}
                  </article>
                ))
              )}
            </div>
          </div>

          {/* LANE B: B2B Custom Separated Staff */}
          <div className="die-sheet overflow-hidden border-[1.5px] border-ink">
            <div className="p-4 sm:p-5 bg-kraft-recess border-b-[1.5px] border-ink space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="ledger-num text-xs font-extrabold px-2 py-0.5 bg-surface border border-ink text-ink">
                  JALUR B / 2 STAF KHUSUS
                </span>
                <StatusStamp tone="neutral">
                  TERPISAH DARI MARKETPLACE
                </StatusStamp>
              </div>
              <h2 className="text-lg font-extrabold text-ink">
                Pengiriman & Persiapan B2B Custom
              </h2>
              <p className="text-xs text-muted">
                Staf Jalur B menangani kargo custom tanpa mengambil kapasitas 2 staf Jalur A.
              </p>
            </div>

            <div className="p-4 space-y-3">
              {laneBOrders.length === 0 ? (
                <EmptyState
                  title="Belum ada SPK B2B di tahap pengemasan"
                  cause="SPK B2B otomatis muncul di sini setelah Operator Mesin mencatat hasil cetak di modul Batch Mesin."
                />
              ) : (
                laneBOrders.map((order) => (
                  <article
                    key={order.id}
                    className="die-sheet p-4 space-y-3 bg-surface"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="ledger-num text-xs font-extrabold text-ink">
                          {order.orderCode}
                        </span>
                        <h3 className="text-sm font-extrabold text-ink">
                          {order.customerLabel}
                        </h3>
                        <p className="text-xs text-muted">
                          {order.cupSize} ({order.inkColor}) |{" "}
                          <span className="ledger-num font-bold text-ink">
                            {formatNumber(order.qty)} pcs
                          </span>
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="ledger-num text-sm font-extrabold text-ink">
                          {formatIDR(order.totalAmount)}
                        </p>
                        <StatusStamp
                          tone={order.status === "PACKING" ? "warn" : "safe"}
                        >
                          {order.status === "PACKING"
                            ? "SIAP KARGO"
                            : order.status === "SHIPPED"
                              ? "DIKIRIM"
                              : "SELESAI"}
                        </StatusStamp>
                      </div>
                    </div>

                    {order.status !== "COMPLETED" ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleAdvanceOrder(order)}
                        className="stamp-btn stamp-btn-primary w-full text-xs min-h-12"
                      >
                        {order.status === "PACKING"
                          ? "Konfirmasi Kirim Kargo B2B"
                          : "Tandai Diterima Klien"}
                      </button>
                    ) : null}
                  </article>
                ))
              )}
            </div>
          </div>
        </section>
      ) : (
        /* TAB 2: Slow-Moving Inventory Liquidation & PO Control */
        <section
          role="tabpanel"
          id="panel-liquidation"
          aria-labelledby="tab-liquidation"
          className="space-y-6"
        >
          <div className="die-sheet p-4 sm:p-5 bg-kraft-recess flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-muted">
                Modal Bahan Baku Tertahan di SKU Lambat Laku (&gt;30 Hari)
              </p>
              <p className="ledger-num text-2xl font-extrabold text-crimson-alert mt-0.5">
                {formatIDR(trappedCapital)}
              </p>
            </div>
            <p className="text-xs text-muted max-w-md">
              Aktifkan Paket Promo Tunai untuk menjual cepat varian lambat laku ke kafe/UMKM dengan syarat bayar tunai. Penjualan promo langsung menambah saldo Misi Kas 30 Hari.
            </p>
          </div>

          <div className="space-y-3">
            {inventoryItems.map((item) => {
              const totalCapital = item.stockQty * item.unitCost;
              const slow = item.daysInWarehouse > 30;
              return (
                <article
                  key={item.id}
                  className={`die-sheet p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    slow ? "border-l-4 border-l-terracotta-ink" : ""
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="ledger-num text-xs font-extrabold px-1.5 py-0.5 bg-kraft-recess border border-border-control">
                        {item.sku}
                      </span>
                      {slow ? (
                        <StatusStamp tone="danger">
                          STOK LAMBAT ({item.daysInWarehouse} HARI)
                        </StatusStamp>
                      ) : (
                        <StatusStamp tone="safe">
                          PERPUTARAN SEHAT ({item.daysInWarehouse} HARI)
                        </StatusStamp>
                      )}
                      {item.promoActive && item.promoPrice ? (
                        <StatusStamp tone="warn">
                          PROMO TUNAI {formatIDR(item.promoPrice)}/{item.unit}
                        </StatusStamp>
                      ) : null}
                    </div>

                    <h2 className="text-base font-extrabold text-ink">
                      {item.name}
                    </h2>
                    <p className="text-xs text-muted">
                      Stok tersisa:{" "}
                      <strong className="ledger-num text-ink">
                        {formatNumber(item.stockQty)} {item.unit}
                      </strong>{" "}
                      | HPP satuan:{" "}
                      <span className="ledger-num">{formatIDR(item.unitCost)}</span> | Nilai
                      tertahan:{" "}
                      <strong className="ledger-num text-ink">
                        {formatIDR(totalCapital)}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    {slow ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPromoItem(item);
                          setPromoPrice(
                            String(
                              item.promoPrice ?? Math.round(item.unitCost * 1.1),
                            ),
                          );
                        }}
                        className="stamp-btn stamp-btn-surface text-xs"
                      >
                        {item.promoActive
                          ? "Ubah Harga Promo Tunai"
                          : "Aktifkan Paket Promo Tunai"}
                      </button>
                    ) : null}

                    {item.promoActive && item.promoPrice && item.stockQty >= 100 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSaleItem(item);
                          setSaleQty(String(Math.min(2000, item.stockQty)));
                        }}
                        className="stamp-btn stamp-btn-terracotta text-xs"
                      >
                        Catat Penjualan Tunai Promo
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>

          {/* PO History & Control */}
          <div className="die-sheet p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-ink">
                Daftar Pengajuan PO Bahan Baku (Batas Persetujuan Pemilik &gt; Rp5 jt)
              </h2>
              <span className="text-xs text-muted">
                Peran aktif: {profile.roleLabel}
              </span>
            </div>
            <ul className="divide-y divide-border-sharp text-xs">
              {purchaseOrders.map((po) => (
                <li
                  key={po.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <span className="ledger-num font-bold text-ink mr-2">
                      {po.poCode}
                    </span>
                    <strong className="text-ink">{po.supplierName}</strong>
                    <p className="text-muted">{po.itemSummary}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="ledger-num font-extrabold text-ink">
                      {formatIDR(po.amount)}
                    </span>
                    <StatusStamp
                      tone={
                        po.status === "APPROVED"
                          ? "safe"
                          : po.status === "REJECTED"
                            ? "danger"
                            : "warn"
                      }
                    >
                      {po.status === "PENDING"
                        ? "MENUNGGU PEMILIK"
                        : po.status === "APPROVED"
                          ? "DISETUJUI"
                          : "DITOLAK"}
                    </StatusStamp>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Dialog: Activate Cash Promo */}
      <SheetDialog
        open={Boolean(promoItem)}
        title={`Paket Promo Tunai: ${promoItem?.sku ?? ""}`}
        subtitle={
          promoItem
            ? `HPP ${formatIDR(promoItem.unitCost)}/${promoItem.unit}. Tetapkan harga jual cepat khusus bayar tunai.`
            : undefined
        }
        onClose={() => setPromoItem(null)}
      >
        <form onSubmit={handleActivatePromo} className="space-y-4">
          <div>
            <label htmlFor="promo-price" className="block text-xs font-bold text-ink mb-1">
              Harga Promo Tunai per {promoItem?.unit ?? "pcs"} (Rupiah)
            </label>
            <input
              id="promo-price"
              type="number"
              min={100}
              required
              value={promoPrice}
              onChange={(e) => setPromoPrice(e.target.value)}
              className="spec-input ledger-num"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPromoItem(null)}
              className="stamp-btn stamp-btn-surface text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="stamp-btn stamp-btn-terracotta text-xs"
            >
              Aktifkan Promo Tunai
            </button>
          </div>
        </form>
      </SheetDialog>

      {/* Dialog: Record Promo Cash Sale */}
      <SheetDialog
        open={Boolean(saleItem)}
        title={`Catat Likuidasi Tunai: ${saleItem?.sku ?? ""}`}
        subtitle={
          saleItem
            ? `Harga promo ${formatIDR(saleItem.promoPrice ?? 0)}/${saleItem.unit} | Stok tersedia ${formatNumber(
                saleItem.stockQty,
              )} ${saleItem.unit}`
            : undefined
        }
        onClose={() => setSaleItem(null)}
      >
        <form onSubmit={handleRecordSale} className="space-y-4">
          <div>
            <label htmlFor="sale-qty" className="block text-xs font-bold text-ink mb-1">
              Jumlah Terjual Tunai (min 100 {saleItem?.unit ?? "pcs"})
            </label>
            <input
              id="sale-qty"
              type="number"
              min={100}
              max={saleItem?.stockQty ?? 100}
              step={100}
              required
              value={saleQty}
              onChange={(e) => setSaleQty(e.target.value)}
              className="spec-input ledger-num"
            />
          </div>
          <p className="text-xs text-muted">
            Kas bersih yang masuk ke Misi Kas 30 Hari:{" "}
            <strong className="ledger-num text-emerald-safe text-sm">
              {formatIDR((Number(saleQty) || 0) * (saleItem?.promoPrice ?? 0))}
            </strong>
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaleItem(null)}
              className="stamp-btn stamp-btn-surface text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="stamp-btn stamp-btn-terracotta text-xs"
            >
              Konfirmasi Kas Tunai Masuk
            </button>
          </div>
        </form>
      </SheetDialog>

      {/* Dialog: Create Raw-Material PO */}
      <SheetDialog
        open={poModalOpen}
        title="Ajukan Purchase Order (PO) Bahan Baku"
        subtitle="PO di atas Rp5.000.000 otomatis ditahan untuk persetujuan Pemilik demi mencegah pemborosan kas tunai."
        onClose={() => setPoModalOpen(false)}
      >
        <form onSubmit={handleCreatePO} className="space-y-4">
          <div>
            <label htmlFor="po-supplier" className="block text-xs font-bold text-ink mb-1">
              Nama Pemasok
            </label>
            <input
              id="po-supplier"
              type="text"
              required
              value={poSupplier}
              onChange={(e) => setPoSupplier(e.target.value)}
              placeholder="Contoh: PT Kertas Kemasan Prima"
              className="spec-input"
            />
          </div>
          <div>
            <label htmlFor="po-summary" className="block text-xs font-bold text-ink mb-1">
              Rincian Bahan & Jumlah
            </label>
            <input
              id="po-summary"
              type="text"
              required
              value={poSummary}
              onChange={(e) => setPoSummary(e.target.value)}
              placeholder="Contoh: Cup 16oz PP Fast-Moving 15.000 pcs"
              className="spec-input"
            />
          </div>
          <div>
            <label htmlFor="po-amount" className="block text-xs font-bold text-ink mb-1">
              Total Nilai PO (Rupiah)
            </label>
            <input
              id="po-amount"
              type="number"
              min={100000}
              step={100000}
              required
              value={poAmount}
              onChange={(e) => setPoAmount(e.target.value)}
              className="spec-input ledger-num"
            />
            <p className="text-xs text-muted mt-1">
              {Number(poAmount) > 5_000_000
                ? `Nilai ${formatIDRCompact(Number(poAmount))} melebihi Rp5 jt: wajib disetujui Pemilik di Dasbor.`
                : "Nilai <= Rp5 jt: disetujui otomatis untuk bahan cepat laku."}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPoModalOpen(false)}
              className="stamp-btn stamp-btn-surface text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="stamp-btn stamp-btn-primary text-xs"
            >
              Kirim Pengajuan PO
            </button>
          </div>
        </form>
      </SheetDialog>
    </div>
  );
}
