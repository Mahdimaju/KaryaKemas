"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { submitClientDesignApproval } from "@/lib/actions";
import { formatNumber, formatShortDate } from "@/lib/format";
import type { DesignApproval } from "@/lib/types";
import { CheckStampIcon, PackagingMark } from "./Icons";
import ProofSpecVisual from "./ProofSpecVisual";
import { FeedbackNotice, StatusStamp } from "./StateViews";

export default function PublicApproveClient({
  approval,
}: {
  approval: DesignApproval;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [signature, setSignature] = useState("");
  const [agreedClause, setAgreedClause] = useState(false);
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [revisionNote, setRevisionNote] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  const remainingRevisions = Math.max(
    0,
    approval.maxFreeRevisions - approval.revisionCount,
  );

  function handleApprove(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await submitClientDesignApproval({
        token: approval.token,
        action: "APPROVE",
        signature,
        agreedClause,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        router.refresh();
      }
    });
  }

  function handleRequestRevision(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await submitClientDesignApproval({
        token: approval.token,
        action: "REVISION",
        note: revisionNote,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setRevisionNote("");
        setShowRevisionForm(false);
        router.refresh();
      }
    });
  }

  return (
    <div className="min-h-dvh bg-kraft-bg text-ink flex flex-col">
      <header className="border-b-2 border-ink bg-surface px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <PackagingMark />
          <div>
            <p className="font-extrabold text-sm text-ink leading-tight">
              KaryaKemas Supply
            </p>
            <p className="text-xs text-muted">
              Lembar Persetujuan Desain Final (Tautan Publik Klien)
            </p>
          </div>
        </div>
        <span className="ledger-num text-xs font-extrabold px-2.5 py-1 bg-kraft-recess border border-ink">
          {approval.orderCode}
        </span>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              Konfirmasi Proofing Kemasan {approval.orderCode}
            </h1>
            <p className="text-sm text-muted mt-0.5">
              Klien: <strong className="text-ink">{approval.customerLabel}</strong>
            </p>
          </div>
          {approval.isLocked ? (
            <StatusStamp tone="safe">DIKUNCI FINAL</StatusStamp>
          ) : (
            <StatusStamp tone="warn">MENUNGGU PERSETUJUAN KLIEN</StatusStamp>
          )}
        </div>

        {feedback ? (
          <FeedbackNotice
            ok={feedback.ok}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Mockup Preview */}
          <section className="lg:col-span-7 die-sheet p-4 space-y-3">
            <ProofSpecVisual
              mockupUrl={approval.mockupUrl}
              orderCode={approval.orderCode}
              customerLabel={approval.customerLabel}
              cupSize={approval.cupSize}
              inkColor={approval.inkColor}
              printPosition={approval.printPosition}
              isLocked={approval.isLocked}
              priority
            />
          </section>

          {/* Specification Table */}
          <section className="lg:col-span-5 die-sheet p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-ink pb-2 border-b border-border-sharp">
              Spesifikasi Cetak Resmi
            </h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Nomor Pesanan</dt>
                <dd className="ledger-num font-bold text-ink">{approval.orderCode}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Ukuran Wadah</dt>
                <dd className="font-bold text-ink">{approval.cupSize}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Warna Tinta</dt>
                <dd className="font-bold text-ink text-right">{approval.inkColor}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Posisi Cetak</dt>
                <dd className="font-bold text-ink text-right">{approval.printPosition}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Jumlah Pesanan</dt>
                <dd className="ledger-num font-bold text-ink">
                  {formatNumber(approval.qty)} pcs
                </dd>
              </div>
              <div className="flex justify-between gap-2 pt-2 perforation-x">
                <dt className="text-muted">Kuota Revisi Gratis</dt>
                <dd className="ledger-num font-bold text-terracotta-ink">
                  Sisa {remainingRevisions} dari {approval.maxFreeRevisions}x
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Approval Action Gate or Locked Receipt */}
        {approval.isLocked ? (
          <section
            aria-label="Bukti desain dikunci final"
            className="die-sheet-strong bg-emerald-soft border-emerald-safe p-5 sm:p-6 space-y-2"
          >
            <div className="flex items-center gap-2 text-emerald-safe">
              <CheckStampIcon />
              <h2 className="text-base font-extrabold">
                Desain Sudah Resmi Dikunci Sebagai Versi Final
              </h2>
            </div>
            <p className="text-sm text-ink">
              Disetujui oleh <strong>{approval.clientSignature}</strong> pada{" "}
              <span className="ledger-num font-bold">
                {formatShortDate(approval.approvedAt)}
              </span>
              . Pesanan Anda diteruskan ke tahap verifikasi DP 50% dan penjadwalan mesin cetak.
            </p>
            <p className="text-xs text-muted">
              Perubahan setelah stempel final hanya dapat diproses melalui eskalasi Kepala Operasional dengan biaya cetak ulang 100%.
            </p>
          </section>
        ) : (
          <section className="die-sheet-strong p-5 sm:p-6 space-y-5">
            <form onSubmit={handleApprove} className="space-y-4">
              <div>
                <label htmlFor="client-sig" className="block text-xs font-bold text-ink mb-1">
                  Nama Lengkap Penanggung Jawab Klien (Tanda Tangan Digital)
                </label>
                <input
                  id="client-sig"
                  type="text"
                  required
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder="Nama penanggung jawab pemesanan"
                  className="spec-input"
                />
              </div>

              <label className="flex items-start gap-3 p-3.5 bg-kraft-recess border-[1.5px] border-ink text-sm">
                <input
                  type="checkbox"
                  checked={agreedClause}
                  onChange={(e) => setAgreedClause(e.target.checked)}
                  className="mt-1 w-5 h-5 shrink-0 accent-terracotta-ink"
                />
                <span className="font-semibold text-ink leading-snug">
                  Saya menyetujui desain ini sebagai versi final. Perubahan setelah persetujuan dikenakan biaya cetak ulang 100%.
                </span>
              </label>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={isPending || !agreedClause}
                  className="stamp-btn stamp-btn-terracotta flex-1 text-sm"
                >
                  {isPending ? "Mengunci desain..." : "SETUJUI DESAIN FINAL"}
                </button>
                <button
                  type="button"
                  disabled={remainingRevisions === 0}
                  onClick={() => setShowRevisionForm((v) => !v)}
                  className="stamp-btn stamp-btn-surface text-sm"
                >
                  Minta Revisi (Sisa kuota: {remainingRevisions})
                </button>
              </div>
            </form>

            {showRevisionForm ? (
              <form
                onSubmit={handleRequestRevision}
                className="pt-4 perforation-x space-y-3"
              >
                <label htmlFor="rev-note" className="block text-xs font-bold text-ink">
                  Catatan Revisi Spesifik (warna, ukuran logo, posisi cetak)
                </label>
                <textarea
                  id="rev-note"
                  required
                  rows={3}
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Tuliskan bagian desain yang perlu diperbaiki..."
                  className="spec-input py-2"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRevisionForm(false)}
                    className="stamp-btn stamp-btn-surface text-xs"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="stamp-btn stamp-btn-primary text-xs"
                  >
                    Kirim Permintaan Revisi
                  </button>
                </div>
              </form>
            ) : null}
          </section>
        )}

        <div className="text-xs text-muted flex justify-between items-center pt-2">
          <span>Tautan bertoken resmi KaryaKemas OS (tanpa perlu login klien)</span>
          <Link href="/design" className="underline font-bold text-ink">
            Kembali ke Panel Internal
          </Link>
        </div>
      </main>
    </div>
  );
}
