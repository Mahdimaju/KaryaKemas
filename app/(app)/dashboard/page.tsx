import type { Metadata } from "next";
import DashboardClient from "@/components/DashboardClient";
import { computeDashboardMetrics } from "@/lib/domain";
import { getActiveProfile } from "@/lib/session";
import { readStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Dasbor Misi Kas 30 Hari",
};

export default async function DashboardPage() {
  const [profile, state] = await Promise.all([getActiveProfile(), readStore()]);
  const metrics = computeDashboardMetrics(state);

  return (
    <DashboardClient
      profile={profile}
      metrics={metrics}
      rescueDayCurrent={state.rescueDayCurrent}
      rescueDayTotal={state.rescueDayTotal}
      auditLogs={state.auditLogs}
    />
  );
}
