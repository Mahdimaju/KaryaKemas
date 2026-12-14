import type { Metadata } from "next";
import WarehouseClient from "@/components/WarehouseClient";
import { getActiveProfile } from "@/lib/session";
import { readStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Gudang Jalur Ganda & Likuidasi Stok",
};

export default async function WarehousePage() {
  const [profile, state] = await Promise.all([getActiveProfile(), readStore()]);

  return (
    <WarehouseClient
      profile={profile}
      orders={state.orders}
      inventoryItems={state.inventoryItems}
      purchaseOrders={state.purchaseOrders}
    />
  );
}
