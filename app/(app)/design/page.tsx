import type { Metadata } from "next";
import DesignClient from "@/components/DesignClient";
import { getActiveProfile } from "@/lib/session";
import { readStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Gerbang Kunci Desain Final",
};

export default async function DesignPage() {
  const [profile, state] = await Promise.all([getActiveProfile(), readStore()]);

  return (
    <DesignClient
      profile={profile}
      approvals={state.designApprovals}
      orders={state.orders}
      clients={state.clients}
    />
  );
}
