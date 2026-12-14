import { Suspense, type ReactNode } from "react";
import AppShell from "@/components/AppShell";
import { LoadingSheet } from "@/components/StateViews";
import { computeDashboardMetrics } from "@/lib/domain";
import { getActiveProfile } from "@/lib/session";
import { readStore } from "@/lib/store";

async function ShellLoader({ children }: { children: ReactNode }) {
  const [profile, state] = await Promise.all([getActiveProfile(), readStore()]);
  const metrics = computeDashboardMetrics(state);

  return (
    <AppShell
      profile={profile}
      currentCash={metrics.currentCash}
      cashTarget={metrics.cashTarget}
      overdueOver45={metrics.overdueOver45}
    >
      {children}
    </AppShell>
  );
}

export default function OperationalLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh p-6 bg-kraft-bg">
          <LoadingSheet label="Memuat ruang kerja operasional KaryaKemas OS..." />
        </div>
      }
    >
      <ShellLoader>{children}</ShellLoader>
    </Suspense>
  );
}
