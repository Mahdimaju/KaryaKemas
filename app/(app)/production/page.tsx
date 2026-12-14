import type { Metadata } from "next";
import ProductionClient from "@/components/ProductionClient";
import { getActiveProfile } from "@/lib/session";
import { readStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Penjadwalan Batch Mesin & Scrap Log",
};

export default async function ProductionPage() {
  const [profile, state] = await Promise.all([getActiveProfile(), readStore()]);

  return (
    <ProductionClient
      profile={profile}
      orders={state.orders}
      batches={state.productionBatches}
    />
  );
}
