import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import PublicApproveClient from "@/components/PublicApproveClient";
import { ErrorState, LoadingSheet } from "@/components/StateViews";
import { readStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Persetujuan Desain Final Klien",
};

async function ApproveLoader({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const state = await readStore();
  const approval = state.designApprovals.find((d) => d.token === token);

  if (!approval) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="min-h-dvh bg-kraft-bg p-6 max-w-2xl mx-auto flex flex-col justify-center gap-4"
      >
        <h1 className="text-2xl font-extrabold text-ink">
          Persetujuan Desain Final KaryaKemas
        </h1>
        <ErrorState
          title="Tautan persetujuan desain tidak ditemukan"
          detail={`Token "${token}" tidak cocok dengan SPK aktif mana pun. Periksa kembali tautan dari tim Sales B2B KaryaKemas Supply.`}
        />
        <div>
          <Link href="/" className="stamp-btn stamp-btn-surface text-xs">
            Kembali ke Halaman Awal
          </Link>
        </div>
      </main>
    );
  }

  return <PublicApproveClient approval={approval} />;
}

export default function PublicApprovePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-kraft-bg p-6 max-w-3xl mx-auto">
          <LoadingSheet label="Memuat lembar persetujuan desain klien..." />
        </div>
      }
    >
      <ApproveLoader params={params} />
    </Suspense>
  );
}
