"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  createB2BOrder,
  disburseCommission,
  logPromiseToPay,
  verifyPayment,
} from "@/lib/actions";
import {
  buildWhatsAppUrl,
  formatIDR,
  formatIDRCompact,
  formatShortDate,
} from "@/lib/format";
import type { Client, Commission, Invoice, StaffProfile } from "@/lib/types";
import { ExternalLinkIcon } from "./Icons";
import {
  EmptyState,
  FeedbackNotice,
  HardGateBanner,
  SheetDialog,
  StatusStamp,
} from "./StateViews";

type FilterMode = "ALL" | "OVERDUE_45" | "BLOCKED" | "PAID";

const CUP_SIZES = ["Cup 16oz", "Paper Bowl 650ml", "Lunch Box Kraft M", "Cup 12oz"];
const INK_COLORS = [
  "Terracotta #C85A17",
  "Hitam Pekat #181A1B",
  "Hijau Botani #137A55",
];

export default function ArClient({
  profile,
  clients,
  invoices,
  commissions,
}: {
  profile: StaffProfile;
  clients: Client[];
  invoices: Invoice[];
  commissions: Commission[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<"RECEIVABLES" | "COMMISSIONS">(
    "RECEIVABLES",
  );
  const [filter, setFilter] = useState<FilterMode>("ALL");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    warning?: string;
  } | null>(null);

  // Dialog states
  const [promiseClient, setPromiseClient] = useState<Client | null>(null);
  const [promiseDate, setPromiseDate] = useState("2026-12-20");
  const [promiseNote, setPromiseNote] = useState("");

  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payType, setPayType] = useState<"DP" | "PARTIAL" | "FULL">("FULL");

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderClientId, setOrderClientId] = useState(clients[0]?.id ?? "");
  const [orderCupSize, setOrderCupSize] = useState(CUP_SIZES[0]);
  const [orderInkColor, setOrderInkColor] = useState(INK_COLORS[0]);
  const [orderPosition, setOrderPosition] = useState("Depan 1 Sisi");
  const [orderQty, setOrderQty] = useState("3000");
  const [orderUnitPrice, setOrderUnitPrice] = useState("2000");
  const [orderGuardError, setOrderGuardError] = useState<string | null>(null);

  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients],
  );

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      const client = clientMap.get(inv.clientId);
      if (filter === "OVERDUE_45" && !(inv.status !== "PAID" && inv.overdueDays > 45)) {
        return false;
      }
      if (filter === "BLOCKED" && !client?.isBlocked) {
        return false;
      }
      if (filter === "PAID" && inv.status !== "PAID") {
        return false;
      }
      if (q) {
        return (
          inv.clientName.toLowerCase().includes(q) ||
          inv.invoiceCode.toLowerCase().includes(q) ||
          inv.orderCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [invoices, clientMap, filter, search]);

  const overdueOver45Total = invoices
    .filter((i) => i.status !== "PAID" && i.overdueDays > 45)
    .reduce((sum, i) => sum + Math.max(0, i.amount - i.paidAmount), 0);

  const pendingCommissionTotal = commissions
    .filter((c) => c.status === "PENDING_PAYMENT")
    .reduce((sum, c) => sum + c.amount, 0);

  const eligibleCommissionTotal = commissions
    .filter((c) => c.status === "ELIGIBLE")
    .reduce((sum, c) => sum + c.amount, 0);

  const canVerifyCash = ["OWNER", "FINANCE_ADMIN"].includes(profile.role);

  function openPaymentDialog(inv: Invoice) {
    const remaining = Math.max(0, inv.amount - inv.paidAmount);
    const isDpNeeded = inv.paidAmount === 0 && inv.overdueDays === 0;
    setPayInvoice(inv);
    setPayType(isDpNeeded ? "DP" : "FULL");
    setPayAmount(String(isDpNeeded ? Math.ceil(inv.amount * 0.5) : remaining));
  }

  function handleSavePromise(e: React.FormEvent) {
    e.preventDefault();
    if (!promiseClient) return;
    startTransition(async () => {
      const res = await logPromiseToPay({
        clientId: promiseClient.id,
        promiseDate,
        note: promiseNote,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setPromiseClient(null);
        setPromiseNote("");
        router.refresh();
      }
    });
  }

  function handleVerifyPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payInvoice) return;
    startTransition(async () => {
      const res = await verifyPayment({
        invoiceId: payInvoice.id,
        amount: Number(payAmount),
        type: payType,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setPayInvoice(null);
        router.refresh();
      }
    });
  }

  function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setOrderGuardError(null);
    startTransition(async () => {
      const res = await createB2BOrder({
        clientId: orderClientId,
        cupSize: orderCupSize,
        inkColor: orderInkColor,
        printPosition: orderPosition,
        qty: Number(orderQty),
        unitPrice: Number(orderUnitPrice),
      });
      if (!res.ok) {
        setOrderGuardError(res.message);
        return;
      }
      setOrderModalOpen(false);
      setFeedback({ ok: true, message: res.message });
      router.refresh();
    });
  }

  function handleDisburse(commissionId: string) {
    startTransition(async () => {
      const res = await disburseCommission(commissionId);
      setFeedback({ ok: res.ok, message: res.message });
      router.refresh();
    });
  }

  const selectedOrderClient = clientMap.get(orderClientId);

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="ledger-num text-xs font-bold text-muted">
            MANIFEST 02 / PIUTANG B2B, DP 50% & KOMISI BERBASIS KAS
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink mt-1">
            Disiplin Piutang & Komisi Sales
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setOrderGuardError(null);
            setOrderModalOpen(true);
          }}
          className="stamp-btn stamp-btn-terracotta text-xs"
        >
          Buat Pesanan B2B Baru
        </button>
      </div>

      {feedback ? (
        <FeedbackNotice
          ok={feedback.ok}
          message={feedback.message}
          warning={feedback.warning}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      {/* Compact Hard-Gate Operational Ribbon */}
      <div className="die-sheet p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-kraft-recess">
        <div>
          <p className="text-xs font-bold text-muted">
            Piutang Lewat &gt;45 Hari (Target &ge;50% Tertagih)
          </p>
          <p className="ledger-num text-xl font-extrabold text-crimson-alert mt-0.5">
            {formatIDR(overdueOver45Total)}
          </p>
        </div>
        <div className="sm:border-l sm:border-border-sharp sm:pl-4">
          <p className="text-xs font-bold text-muted">
            Komisi 3% Tertunda (Menunggu Kas Lunas)
          </p>
          <p className="ledger-num text-xl font-extrabold text-ink mt-0.5">
            {formatIDR(pendingCommissionTotal)}
          </p>
        </div>
        <div className="sm:border-l sm:border-border-sharp sm:pl-4">
          <p className="text-xs font-bold text-muted">
            Komisi 3% Siap Cair (Faktur Lunas 100%)
          </p>
          <p className="ledger-num text-xl font-extrabold text-emerald-safe mt-0.5">
            {formatIDR(eligibleCommissionTotal)}
          </p>
        </div>
      </div>

      {/* Accessible ARIA Tabs */}
      <div
        role="tablist"
        aria-label="Bagian modul piutang dan komisi"
        className="flex flex-wrap gap-2 border-b-2 border-ink pb-2"
      >
        <button
          type="button"
          role="tab"
          id="tab-ar"
          aria-selected={activeTab === "RECEIVABLES"}
          aria-controls="panel-ar"
          onClick={() => setActiveTab("RECEIVABLES")}
          className={`min-h-11 px-4 text-sm font-extrabold border-[1.5px] ${
            activeTab === "RECEIVABLES"
              ? "bg-ink text-kraft-bg border-ink"
              : "bg-surface text-ink border-border-control hover:bg-kraft-recess"
          }`}
        >
          Daftar Piutang & Penagihan ({invoices.length})
        </button>
        <button
          type="button"
          role="tab"
          id="tab-comm"
          aria-selected={activeTab === "COMMISSIONS"}
          aria-controls="panel-comm"
          onClick={() => setActiveTab("COMMISSIONS")}
          className={`min-h-11 px-4 text-sm font-extrabold border-[1.5px] ${
            activeTab === "COMMISSIONS"
              ? "bg-ink text-kraft-bg border-ink"
              : "bg-surface text-ink border-border-control hover:bg-kraft-recess"
          }`}
        >
          Komisi Sales Berbasis Kas ({commissions.length})
        </button>
      </div>

      {/* TAB 1: Receivables & Collection */}
      {activeTab === "RECEIVABLES" ? (
        <section
          role="tabpanel"
          id="panel-ar"
          aria-labelledby="tab-ar"
          className="space-y-4"
        >
          {/* Filters + Search */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter piutang">
              {(
                [
                  ["ALL", "Semua Faktur"],
                  ["OVERDUE_45", "Jatuh Tempo >45 Hari"],
                  ["BLOCKED", "Klien Terblokir"],
                  ["PAID", "Sudah Lunas"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={filter === mode}
                  onClick={() => setFilter(mode)}
                  className={`min-h-11 px-3 text-xs font-bold border ${
                    filter === mode
                      ? "bg-ink text-kraft-bg border-ink"
                      : "bg-surface text-ink border-border-control hover:bg-kraft-recess"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="w-full md:w-72">
              <label htmlFor="ar-search" className="block text-xs font-bold text-muted mb-1">
                Cari klien, nomor faktur, atau SPK
              </label>
              <input
                id="ar-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ketik nama klien atau INV-26..."
                className="spec-input text-sm"
              />
            </div>
          </div>

          {filteredInvoices.length === 0 ? (
            <EmptyState
              title="Tidak ada faktur yang cocok dengan filter aktif"
              cause="Coba ubah kata kunci pencarian atau tampilkan kembali semua status faktur."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setFilter("ALL");
                    setSearch("");
                  }}
                  className="stamp-btn stamp-btn-surface text-xs"
                >
                  Tampilkan Semua Faktur
                </button>
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredInvoices.map((inv) => {
                const client = clientMap.get(inv.clientId);
                const remaining = Math.max(0, inv.amount - inv.paidAmount);
                const waText = `Halo ${client?.contactName ?? inv.clientName}, pengingat faktur ${
                  inv.invoiceCode
                } (${inv.orderCode}) sebesar ${formatIDR(remaining)} dari KaryaKemas Supply${
                  inv.overdueDays > 0
                    ? ` telah lewat jatuh tempo ${inv.overdueDays} hari`
                    : ""
                }. Mohon konfirmasi jadwal transfer atau cicilan mingguan agar akses produksi dapat dibuka kembali. Terima kasih.`;

                return (
                  <article
                    key={inv.id}
                    className={`die-sheet p-4 sm:p-5 space-y-3 ${
                      client?.isBlocked && inv.status !== "PAID"
                        ? "border-l-4 border-l-crimson-alert"
                        : ""
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="ledger-num text-xs font-extrabold px-1.5 py-0.5 bg-kraft-recess border border-border-control">
                            {inv.invoiceCode}
                          </span>
                          <span className="ledger-num text-xs text-muted">
                            {inv.orderCode}
                          </span>
                          {client ? (
                            <span className="text-xs font-bold text-muted">
                              Tier {client.tier}
                            </span>
                          ) : null}
                          {client?.isBlocked && inv.status !== "PAID" ? (
                            <StatusStamp tone="danger">TERBLOKIR</StatusStamp>
                          ) : inv.status === "PAID" ? (
                            <StatusStamp tone="safe">LUNAS 100%</StatusStamp>
                          ) : inv.status === "PARTIAL" ? (
                            <StatusStamp tone="warn">DP / PARSIAL</StatusStamp>
                          ) : (
                            <StatusStamp tone="warn">MENUNGGU DP 50%</StatusStamp>
                          )}
                        </div>

                        <h2 className="text-base font-extrabold text-ink">
                          {inv.clientName}
                        </h2>
                        <p className="text-xs text-muted">
                          Sales: <strong className="text-ink">{inv.salesName}</strong> | Jatuh
                          tempo: <span className="ledger-num">{inv.dueDate}</span>
                          {inv.overdueDays > 0 ? (
                            <span className="font-bold text-crimson-alert ml-1.5">
                              (Lewat {inv.overdueDays} hari)
                            </span>
                          ) : null}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-4 lg:text-right">
                        <div>
                          <span className="block text-xs text-muted">Total Faktur</span>
                          <span className="ledger-num text-sm font-bold text-ink">
                            {formatIDR(inv.amount)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-xs text-muted">Terbayar</span>
                          <span className="ledger-num text-sm font-bold text-emerald-safe">
                            {formatIDR(inv.paidAmount)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-xs text-muted">Sisa Tagihan</span>
                          <span
                            className={`ledger-num text-lg font-extrabold ${
                              remaining > 0 ? "text-crimson-alert" : "text-emerald-safe"
                            }`}
                          >
                            {formatIDR(remaining)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Promise-to-Pay info & actions */}
                    <div className="pt-3 perforation-x flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="text-xs text-muted">
                        {client?.promiseToPayDate ? (
                          <span>
                            Janji bayar:{" "}
                            <strong className="text-ink ledger-num">
                              {formatShortDate(client.promiseToPayDate)}
                            </strong>{" "}
                            ({client.promiseNote})
                          </span>
                        ) : (
                          <span>Belum ada jadwal janji bayar tercatat.</span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {client && remaining > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPromiseClient(client);
                              setPromiseDate(client.promiseToPayDate ?? "2026-12-20");
                              setPromiseNote(client.promiseNote ?? "");
                            }}
                            className="stamp-btn stamp-btn-surface text-xs"
                          >
                            Catat Janji Bayar
                          </button>
                        ) : null}

                        {remaining > 0 ? (
                          <a
                            href={buildWhatsAppUrl(inv.whatsapp, waText)}
                            target="_blank"
                            rel="noreferrer"
                            className="stamp-btn stamp-btn-surface text-xs"
                          >
                            <span>Kirim WA Tagihan</span>
                            <ExternalLinkIcon />
                          </a>
                        ) : null}

                        {remaining > 0 ? (
                          <button
                            type="button"
                            disabled={!canVerifyCash || isPending}
                            onClick={() => openPaymentDialog(inv)}
                            title={
                              canVerifyCash
                                ? "Catat kas masuk untuk faktur ini"
                                : "Khusus Admin Keuangan atau Pemilik"
                            }
                            className="stamp-btn stamp-btn-primary text-xs"
                          >
                            {canVerifyCash
                              ? "Verifikasi Kas Masuk"
                              : "Verifikasi Kas (Admin Keu)"}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* TAB 2: Cash-Based Sales Commission (3% only on 100% PAID) */
        <section
          role="tabpanel"
          id="panel-comm"
          aria-labelledby="tab-comm"
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          {/* Column 1: Pending Payment */}
          <div className="die-sheet p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border-sharp">
              <div>
                <h2 className="text-base font-extrabold text-ink">
                  Komisi 3% Tertunda
                </h2>
                <p className="text-xs text-muted">
                  Terkunci sampai kas klien masuk 100% di rekening perusahaan.
                </p>
              </div>
              <span className="ledger-num text-sm font-extrabold text-terracotta-ink">
                {formatIDRCompact(pendingCommissionTotal)}
              </span>
            </div>

            {commissions.filter((c) => c.status === "PENDING_PAYMENT").length === 0 ? (
              <EmptyState
                title="Semua komisi sales sudah lolos verifikasi kas"
                cause="Tidak ada faktur belum lunas yang menahan komisi sales."
              />
            ) : (
              <ul className="space-y-2.5">
                {commissions
                  .filter((c) => c.status === "PENDING_PAYMENT")
                  .map((c) => (
                    <li
                      key={c.id}
                      className="p-3.5 bg-kraft-recess border border-border-sharp flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-ink">
                          {c.salesName} ({c.invoiceCode})
                        </p>
                        <p className="text-xs text-muted truncate">{c.clientName}</p>
                        <p className="text-[11px] text-muted ledger-num">
                          Faktur {formatIDR(c.invoiceAmount)}
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <p className="ledger-num text-sm font-extrabold text-ink">
                          {formatIDR(c.amount)}
                        </p>
                        <StatusStamp tone="warn">TERTUNDA</StatusStamp>
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          {/* Column 2: Eligible & Disbursed */}
          <div className="die-sheet p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border-sharp">
              <div>
                <h2 className="text-base font-extrabold text-ink">
                  Komisi 3% Siap Cair & Cair
                </h2>
                <p className="text-xs text-muted">
                  Otomatis berpindah begitu Admin Keuangan memverifikasi pelunasan 100%.
                </p>
              </div>
              <span className="ledger-num text-sm font-extrabold text-emerald-safe">
                {formatIDRCompact(eligibleCommissionTotal)}
              </span>
            </div>

            {commissions.filter((c) => c.status !== "PENDING_PAYMENT").length === 0 ? (
              <EmptyState
                title="Belum ada komisi yang siap dicairkan"
                cause="Verifikasi pelunasan 100% pada Tab Daftar Piutang untuk memindahkan komisi sales ke kolom ini."
                action={
                  <button
                    type="button"
                    onClick={() => setActiveTab("RECEIVABLES")}
                    className="stamp-btn stamp-btn-surface text-xs"
                  >
                    Buka Daftar Piutang
                  </button>
                }
              />
            ) : (
              <ul className="space-y-2.5">
                {commissions
                  .filter((c) => c.status !== "PENDING_PAYMENT")
                  .map((c) => (
                    <li
                      key={c.id}
                      className="p-3.5 bg-emerald-soft border border-emerald-safe flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-extrabold text-ink">
                          {c.salesName} ({c.invoiceCode})
                        </p>
                        <p className="text-xs text-muted">{c.clientName}</p>
                        <p className="ledger-num text-sm font-extrabold text-emerald-safe mt-1">
                          {formatIDR(c.amount)}
                        </p>
                      </div>
                      <div className="shrink-0">
                        {c.status === "DISBURSED" ? (
                          <StatusStamp tone="safe">SUDAH CAIR</StatusStamp>
                        ) : (
                          <button
                            type="button"
                            disabled={!canVerifyCash || isPending}
                            onClick={() => handleDisburse(c.id)}
                            className="stamp-btn stamp-btn-primary text-xs"
                          >
                            Cairkan Komisi
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Modal 1: Log Promise to Pay */}
      <SheetDialog
        open={Boolean(promiseClient)}
        title={`Catat Janji Bayar: ${promiseClient?.name ?? ""}`}
        subtitle="Dokumentasikan jadwal komitmen transfer klien agar penagihan terlacak."
        onClose={() => setPromiseClient(null)}
      >
        <form onSubmit={handleSavePromise} className="space-y-4">
          <div>
            <label htmlFor="promise-date" className="block text-xs font-bold text-ink mb-1">
              Tanggal Janji Bayar
            </label>
            <input
              id="promise-date"
              type="date"
              required
              value={promiseDate}
              onChange={(e) => setPromiseDate(e.target.value)}
              className="spec-input"
            />
          </div>
          <div>
            <label htmlFor="promise-note" className="block text-xs font-bold text-ink mb-1">
              Catatan Komitmen Klien
            </label>
            <textarea
              id="promise-note"
              required
              rows={3}
              value={promiseNote}
              onChange={(e) => setPromiseNote(e.target.value)}
              placeholder="Contoh: Janji cicil mingguan Rp10 jt setiap hari Jumat."
              className="spec-input py-2"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPromiseClient(null)}
              className="stamp-btn stamp-btn-surface text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="stamp-btn stamp-btn-primary text-xs"
            >
              Simpan Janji Bayar
            </button>
          </div>
        </form>
      </SheetDialog>

      {/* Modal 2: Verify Payment (Finance Admin / Owner) */}
      <SheetDialog
        open={Boolean(payInvoice)}
        title={`Verifikasi Kas Masuk: ${payInvoice?.invoiceCode ?? ""}`}
        subtitle={
          payInvoice
            ? `${payInvoice.clientName} | Sisa tagihan ${formatIDR(
                Math.max(0, payInvoice.amount - payInvoice.paidAmount),
              )}`
            : undefined
        }
        onClose={() => setPayInvoice(null)}
      >
        {payInvoice ? (
          <form onSubmit={handleVerifyPayment} className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setPayType("DP");
                  setPayAmount(String(Math.ceil(payInvoice.amount * 0.5)));
                }}
                className="min-h-11 px-3 text-xs font-bold border border-border-control bg-kraft-recess hover:bg-surface"
              >
                Isi DP 50% ({formatIDRCompact(Math.ceil(payInvoice.amount * 0.5))})
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayType("FULL");
                  setPayAmount(
                    String(Math.max(0, payInvoice.amount - payInvoice.paidAmount)),
                  );
                }}
                className="min-h-11 px-3 text-xs font-bold border border-border-control bg-kraft-recess hover:bg-surface"
              >
                Lunasi 100% ({formatIDRCompact(Math.max(0, payInvoice.amount - payInvoice.paidAmount))})
              </button>
            </div>

            <div>
              <label htmlFor="pay-type" className="block text-xs font-bold text-ink mb-1">
                Kategori Pembayaran
              </label>
              <select
                id="pay-type"
                value={payType}
                onChange={(e) => setPayType(e.target.value as "DP" | "PARTIAL" | "FULL")}
                className="spec-input"
              >
                <option value="DP">DP 50% Pesanan B2B</option>
                <option value="PARTIAL">Cicilan / Pelunasan Parsial</option>
                <option value="FULL">Pelunasan 100%</option>
              </select>
            </div>

            <div>
              <label htmlFor="pay-amount" className="block text-xs font-bold text-ink mb-1">
                Nominal Masuk Rekening (Rupiah)
              </label>
              <input
                id="pay-amount"
                type="number"
                min={1000}
                max={Math.max(1000, payInvoice.amount - payInvoice.paidAmount)}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="spec-input ledger-num"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayInvoice(null)}
                className="stamp-btn stamp-btn-surface text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="stamp-btn stamp-btn-terracotta text-xs"
              >
                Konfirmasi Kas Masuk
              </button>
            </div>
          </form>
        ) : null}
      </SheetDialog>

      {/* Modal 3: Create B2B Order (Demonstrates Server-Side 403 CREDIT_HOLD Hard Gate) */}
      <SheetDialog
        open={orderModalOpen}
        title="Input Pesanan B2B Custom Baru"
        subtitle="Sistem otomatis memeriksa tunggakan >30 hari sebelum pesanan dapat dibuat."
        onClose={() => setOrderModalOpen(false)}
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div>
            <label htmlFor="order-client" className="block text-xs font-bold text-ink mb-1">
              Klien B2B
            </label>
            <select
              id="order-client"
              value={orderClientId}
              onChange={(e) => {
                setOrderClientId(e.target.value);
                setOrderGuardError(null);
              }}
              className="spec-input"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Tier {c.tier}
                  {c.isBlocked ? ` - TERBLOKIR ${formatIDRCompact(c.overdueAmount)}` : " - Bersih"})
                </option>
              ))}
            </select>
          </div>

          {selectedOrderClient?.isBlocked ? (
            <HardGateBanner
              code="403 CREDIT_HOLD"
              title="Klien ini dalam status TERBLOKIR"
              description={`Tunggakan ${formatIDR(
                selectedOrderClient.overdueAmount,
              )} (${selectedOrderClient.overdueDays} hari). Anda dapat menekan tombol di bawah untuk menguji penolakan langsung dari server, atau pilih klien Tier A yang bersih.`}
            />
          ) : null}

          {orderGuardError ? (
            <HardGateBanner
              code="DITOLAK SERVER"
              title="Server memblokir pembuatan pesanan"
              description={orderGuardError}
            />
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="order-cup" className="block text-xs font-bold text-ink mb-1">
                Ukuran Wadah
              </label>
              <select
                id="order-cup"
                value={orderCupSize}
                onChange={(e) => setOrderCupSize(e.target.value)}
                className="spec-input"
              >
                {CUP_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="order-ink" className="block text-xs font-bold text-ink mb-1">
                Warna Tinta
              </label>
              <select
                id="order-ink"
                value={orderInkColor}
                onChange={(e) => setOrderInkColor(e.target.value)}
                className="spec-input"
              >
                {INK_COLORS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="order-pos" className="block text-xs font-bold text-ink mb-1">
              Posisi Cetak
            </label>
            <input
              id="order-pos"
              type="text"
              required
              value={orderPosition}
              onChange={(e) => setOrderPosition(e.target.value)}
              className="spec-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="order-qty" className="block text-xs font-bold text-ink mb-1">
                Jumlah Cetak (pcs, min 500)
              </label>
              <input
                id="order-qty"
                type="number"
                min={500}
                step={500}
                required
                value={orderQty}
                onChange={(e) => setOrderQty(e.target.value)}
                className="spec-input ledger-num"
              />
            </div>
            <div>
              <label htmlFor="order-price" className="block text-xs font-bold text-ink mb-1">
                Harga Satuan (Rp)
              </label>
              <input
                id="order-price"
                type="number"
                min={500}
                required
                value={orderUnitPrice}
                onChange={(e) => setOrderUnitPrice(e.target.value)}
                className="spec-input ledger-num"
              />
            </div>
          </div>

          <p className="text-xs text-muted">
            Estimasi total faktur:{" "}
            <strong className="ledger-num text-ink">
              {formatIDR((Number(orderQty) || 0) * (Number(orderUnitPrice) || 0))}
            </strong>{" "}
            (Wajib DP 50% setelah desain dikunci).
          </p>

          <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
            <Link href="/design" className="text-xs font-bold underline text-muted hover:text-ink">
              Lihat daftar kunci desain
            </Link>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOrderModalOpen(false)}
                className="stamp-btn stamp-btn-surface text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="stamp-btn stamp-btn-terracotta text-xs"
              >
                Buat SPK & Tautan Desain
              </button>
            </div>
          </div>
        </form>
      </SheetDialog>
    </div>
  );
}
