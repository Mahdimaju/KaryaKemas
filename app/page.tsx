import { Suspense } from "react";
import EntryClient from "@/components/EntryClient";
import { LoadingSheet } from "@/components/StateViews";
import { computeDashboardMetrics } from "@/lib/domain";
import { readStore } from "@/lib/store";

async function EntryLoader() {
  const state = await readStore();
  const metrics = computeDashboardMetrics(state);
  const openProof =
    state.designApprovals.find((d) => !d.isLocked) ?? state.designApprovals[0];

  return (
    <EntryClient
      currentCash={metrics.currentCash}
      cashTarget={metrics.cashTarget}
      overdueOver45={metrics.overdueOver45}
      blockedCount={metrics.blockedClientsCount}
      sampleApprovalToken={openProof?.token ?? "kk-spk2603-proof"}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh p-6 bg-kraft-bg">
          <LoadingSheet label="Memuat Gerbang Masuk 3D KaryaKemas OS..." />
        </div>
      }
    >
      <EntryLoader />
    </Suspense>
  );
}
