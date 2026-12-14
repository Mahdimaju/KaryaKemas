import type { Metadata } from "next";
import ArClient from "@/components/ArClient";
import { getActiveProfile } from "@/lib/session";
import { readStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Piutang B2B & Komisi Berbasis Kas",
};

export default async function ArPage() {
  const [profile, state] = await Promise.all([getActiveProfile(), readStore()]);

  return (
    <ArClient
      profile={profile}
      clients={state.clients}
      invoices={state.invoices}
      commissions={state.commissions}
    />
  );
}
