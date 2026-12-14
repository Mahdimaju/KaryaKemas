"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { overrideUnlockDesign, updateDesignProof } from "@/lib/actions";
import { buildWhatsAppUrl, formatNumber, formatShortDate } from "@/lib/format";
import type { Client, DesignApproval, Order, StaffProfile } from "@/lib/types";
import { ExternalLinkIcon } from "./Icons";
import ProofSpecVisual from "./ProofSpecVisual";
import {
  EmptyState,
  FeedbackNotice,
  HardGateBanner,
  SheetDialog,
  StatusStamp,
} from "./StateViews";

const CUP_SIZES = ["Cup 16oz", "Paper Bowl 650ml", "Lunch Box Kraft M", "Cup 12oz"];
const INK_COLORS = [
  "Terracotta #C85A17",
  "Hitam Pekat #181A1B",
  "Hijau Botani #137A55",
];

async function compressImageToWebP(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxWidth = 800;
  const scale = Math.min(1, maxWidth / bitmap.width);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia di browser ini.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL("image/webp", 0.78);
}

export default function DesignClient({
  profile,
  approvals,
  orders,
  clients,
}: {
  profile: StaffProfile;
  approvals: DesignApproval[];
  orders: Order[];
  clients: Client[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [editing, setEditing] = useState<DesignApproval | null>(null);
  const [cupSize, setCupSize] = useState(CUP_SIZES[0]);
  const [inkColor, setInkColor] = useState(INK_COLORS[0]);
  const [printPosition, setPrintPosition] = useState("");
  const [mockupDataUrl, setMockupDataUrl] = useState<string | null>(null);
  const [compressNote, setCompressNote] = useState<string | null>(null);

  const [overrideTarget, setOverrideTarget] = useState<DesignApproval | null>(null);
  const [overrideReason, setOverrideReason] = useState("");

  const orderMap = new Map(orders.map((o) => [o.id, o]));
  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const canOverride = ["OWNER", "OPS_HEAD"].includes(profile.role);

  function openEditDialog(approval: DesignApproval) {
    setEditing(approval);
    setCupSize(approval.cupSize);
    setInkColor(approval.inkColor);
    setPrintPosition(approval.printPosition);
    setMockupDataUrl(approval.mockupUrl);
    setCompressNote(null);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const webp = await compressImageToWebP(file);
      setMockupDataUrl(webp);
      const kb = Math.round((webp.length * 3) / 4 / 1024);
      setCompressNote(`Gambar dikompresi otomatis ke WebP (${kb} KB).`);
    } catch {
      setCompressNote("Gagal memproses gambar. Gunakan format PNG/JPG standar.");
    }
  }

  function handleSaveProof(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    startTransition(async () => {
      const res = await updateDesignProof({
        approvalId: editing.id,
        cupSize,
        inkColor,
        printPosition,
        mockupUrl: mockupDataUrl,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setEditing(null);
        router.refresh();
      }
    });
  }

  function handleOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!overrideTarget) return;
    startTransition(async () => {
      const res = await overrideUnlockDesign({
        orderId: overrideTarget.orderId,
        reason: overrideReason,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setOverrideTarget(null);
        setOverrideReason("");
        router.refresh();
      }
    });
  }

  async function copyApprovalLink(approval: DesignApproval) {
    const url = `${window.location.origin}/approve/${approval.token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(approval.id);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      setFeedback({
        ok: true,
        message: `Salin tautan klien secara manual: ${url}`,
      });
    }
  }

  const unlockedCount = approvals.filter((a) => !a.isLocked).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="ledger-num text-xs font-bold text-muted">
            MANIFEST 03 / GERBANG KUNCI DESAIN FINAL
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink mt-1">
            Persetujuan Proofing & Kunci Produksi
          </h1>
        </div>
        <Link href="/ar" className="stamp-btn stamp-btn-surface text-xs">
          Buat Pesanan B2B Baru
        </Link>
      </div>

      {feedback ? (
        <FeedbackNotice
          ok={feedback.ok}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      <HardGateBanner
        code="HARD GATE PRODUKSI"
        title={`${unlockedCount} SPK tertahan di Gerbang Desain (tidak muncul di layar Operator Mesin)`}
        description="Untuk menurunkan tingkat cacat 11,5% ke <= 2,0%, pesanan wajib dikunci klien melalui tautan bertoken sebelum DP dan penjadwalan batch berjalan."
      />

      {approvals.length === 0 ? (
        <EmptyState
          title="Belum ada proofing desain aktif"
          cause="Buat pesanan B2B baru di modul Piutang untuk menghasilkan tautan kunci desain klien secara otomatis."
          action={
            <Link href="/ar" className="stamp-btn stamp-btn-terracotta text-xs">
              Buka Modul Piutang
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {approvals.map((item) => {
            const order = orderMap.get(item.orderId);
            const client = order?.clientId ? clientMap.get(order.clientId) : undefined;
            const sharePath = `/approve/${item.token}`;
            const waMsg = `Halo ${
              client?.contactName ?? item.customerLabel
            }, silakan periksa dan kunci desain final untuk ${item.orderCode} (${item.cupSize}, ${
              item.inkColor
            }) melalui tautan resmi KaryaKemas Supply: ${
              typeof window !== "undefined" ? `${window.location.origin}${sharePath}` : sharePath
            }. Setelah disetujui, perubahan dikenakan biaya cetak ulang 100%.`;

            return (
              <article
                key={item.id}
                className="die-sheet p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="ledger-num text-xs font-extrabold px-1.5 py-0.5 bg-kraft-recess border border-border-control">
                          {item.orderCode}
                        </span>
                        {item.isLocked ? (
                          <StatusStamp tone="safe">DIKUNCI FINAL</StatusStamp>
                        ) : (
                          <StatusStamp tone="warn">MENUNGGU KUNCI KLIEN</StatusStamp>
                        )}
                        {item.overrideSurchargeApplied ? (
                          <StatusStamp tone="danger">BIAYA CETAK ULANG +100%</StatusStamp>
                        ) : null}
                      </div>
                      <h2 className="text-base font-extrabold text-ink mt-1.5">
                        {item.customerLabel}
                      </h2>
                    </div>

                    <span className="ledger-num text-xs font-bold text-muted">
                      Revisi {item.revisionCount}/{item.maxFreeRevisions}
                    </span>
                  </div>

                  <ProofSpecVisual
                    mockupUrl={item.mockupUrl}
                    orderCode={item.orderCode}
                    customerLabel={item.customerLabel}
                    cupSize={item.cupSize}
                    inkColor={item.inkColor}
                    printPosition={item.printPosition}
                    isLocked={item.isLocked}
                  />

                  <dl className="grid grid-cols-2 gap-2 text-xs bg-kraft-recess p-3 border border-border-sharp">
                    <div>
                      <dt className="text-muted">Ukuran & Jumlah</dt>
                      <dd className="font-bold text-ink ledger-num">
                        {item.cupSize} ({formatNumber(item.qty)} pcs)
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Status SPK</dt>
                      <dd className="font-bold text-ink ledger-num">
                        {order?.status ?? "DESIGN_PENDING"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Posisi Cetak</dt>
                      <dd className="font-bold text-ink">{item.printPosition}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Stempel Persetujuan</dt>
                      <dd className="font-bold text-ink">
                        {item.approvedAt
                          ? `${formatShortDate(item.approvedAt)} (${item.clientSignature})`
                          : "Belum dikunci"}
                      </dd>
                    </div>
                  </dl>

                  {item.revisionNote ? (
                    <div className="p-3 bg-terracotta-soft border border-terracotta-ink text-xs">
                      <span className="font-extrabold text-terracotta-ink block">
                        Catatan Revisi Terbaru:
                      </span>
                      <span className="text-ink">{item.revisionNote}</span>
                    </div>
                  ) : null}
                </div>

                {/* Action strip */}
                <div className="pt-3 perforation-x flex flex-wrap gap-2">
                  <Link
                    href={sharePath}
                    className="stamp-btn stamp-btn-terracotta text-xs"
                  >
                    Buka Halaman Klien
                  </Link>

                  <button
                    type="button"
                    onClick={() => copyApprovalLink(item)}
                    className="stamp-btn stamp-btn-surface text-xs"
                  >
                    {copiedId === item.id ? "Tautan Tersalin" : "Salin Link Klien"}
                  </button>

                  {client ? (
                    <a
                      href={buildWhatsAppUrl(client.whatsapp, waMsg)}
                      target="_blank"
                      rel="noreferrer"
                      className="stamp-btn stamp-btn-surface text-xs"
                    >
                      <span>Kirim WA</span>
                      <ExternalLinkIcon />
                    </a>
                  ) : null}

                  {!item.isLocked ? (
                    <button
                      type="button"
                      onClick={() => openEditDialog(item)}
                      className="stamp-btn stamp-btn-surface text-xs"
                    >
                      Unggah Mockup / Edit Spec
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canOverride || isPending}
                      onClick={() => setOverrideTarget(item)}
                      title={
                        canOverride
                          ? "Buka kunci desain dengan biaya cetak ulang 100%"
                          : "Hanya Kepala Operasional atau Pemilik"
                      }
                      className="stamp-btn stamp-btn-danger text-xs"
                    >
                      {canOverride
                        ? "Override Buka Kunci (+100%)"
                        : "Override (Kepala Ops)"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Dialog: Upload Mockup & Edit Spec */}
      <SheetDialog
        open={Boolean(editing)}
        title={`Edit Proofing: ${editing?.orderCode ?? ""}`}
        subtitle="Gambar yang diunggah otomatis dikompresi ke WebP agar ringan di koneksi pabrik."
        onClose={() => setEditing(null)}
      >
        <form onSubmit={handleSaveProof} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="proof-cup" className="block text-xs font-bold text-ink mb-1">
                Ukuran Wadah
              </label>
              <select
                id="proof-cup"
                value={cupSize}
                onChange={(e) => setCupSize(e.target.value)}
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
              <label htmlFor="proof-ink" className="block text-xs font-bold text-ink mb-1">
                Warna Tinta
              </label>
              <select
                id="proof-ink"
                value={inkColor}
                onChange={(e) => setInkColor(e.target.value)}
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
            <label htmlFor="proof-pos" className="block text-xs font-bold text-ink mb-1">
              Posisi Cetak
            </label>
            <input
              id="proof-pos"
              type="text"
              required
              value={printPosition}
              onChange={(e) => setPrintPosition(e.target.value)}
              className="spec-input"
            />
          </div>

          <div>
            <label htmlFor="proof-file" className="block text-xs font-bold text-ink mb-1">
              Unggah File Mockup (Opsional, PNG/JPG/WebP)
            </label>
            <input
              id="proof-file"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="spec-input py-2 text-xs"
            />
            {compressNote ? (
              <p className="text-xs font-semibold text-emerald-safe mt-1">
                {compressNote}
              </p>
            ) : null}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="stamp-btn stamp-btn-surface text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="stamp-btn stamp-btn-primary text-xs"
            >
              Simpan Perubahan Proof
            </button>
          </div>
        </form>
      </SheetDialog>

      {/* Dialog: Operations Head Override Unlock */}
      <SheetDialog
        open={Boolean(overrideTarget)}
        title={`Override Kunci Desain: ${overrideTarget?.orderCode ?? ""}`}
        subtitle="Membuka kunci desain final akan otomatis menambahkan biaya cetak ulang 100% ke faktur klien."
        onClose={() => setOverrideTarget(null)}
      >
        <form onSubmit={handleOverride} className="space-y-4">
          <HardGateBanner
            code="SURCHARGE +100%"
            title="Konsekuensi finansial otomatis"
            description="Faktur terkait akan ditambah 100% biaya cetak ulang dan tercatat permanen di Jurnal Audit."
          />
          <div>
            <label htmlFor="override-reason" className="block text-xs font-bold text-ink mb-1">
              Alasan Eskalasi & Bukti Persetujuan Biaya Klien
            </label>
            <textarea
              id="override-reason"
              required
              rows={3}
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Contoh: Klien menyetujui tagihan cetak ulang 100% via WA pukul 14.10 untuk ganti logo cabang."
              className="spec-input py-2"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOverrideTarget(null)}
              className="stamp-btn stamp-btn-surface text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="stamp-btn stamp-btn-danger text-xs"
            >
              Konfirmasi Override & Tambah Biaya 100%
            </button>
          </div>
        </form>
      </SheetDialog>
    </div>
  );
}
