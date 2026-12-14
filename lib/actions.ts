"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createB2BOrderInState,
  groupOrdersIntoBatchInState,
  overrideUnlockDesignInState,
  recordScrapLogInState,
  submitClientDesignApprovalInState,
  verifyPaymentInState,
} from "./domain";
import { formatIDR } from "./format";
import { getActiveProfile, setActiveRoleCookie } from "./session";
import { readStore, resetStore, writeStore } from "./store";
import type { ActionResult, UserRole } from "./types";

const REVALIDATE_PATHS = [
  "/",
  "/dashboard",
  "/ar",
  "/design",
  "/production",
  "/warehouse",
];

function revalidateAll(extraPath?: string) {
  for (const p of REVALIDATE_PATHS) {
    revalidatePath(p);
  }
  if (extraPath) {
    revalidatePath(extraPath);
  }
}

const roleSchema = z.enum([
  "OWNER",
  "OPS_HEAD",
  "FINANCE_ADMIN",
  "SALES_B2B",
  "OPERATOR",
  "WAREHOUSE",
]);

export async function switchSessionRole(roleInput: string): Promise<ActionResult<{ role: UserRole }>> {
  const parsed = roleSchema.safeParse(roleInput);
  if (!parsed.success) {
    return { ok: false, code: "400_INVALID_ROLE", message: "Peran tidak valid." };
  }
  await setActiveRoleCookie(parsed.data);
  revalidateAll();
  return { ok: true, message: "Peran aktif diperbarui.", data: { role: parsed.data } };
}

const createOrderSchema = z.object({
  clientId: z.string().min(1, "Pilih klien B2B."),
  cupSize: z.string().min(2, "Pilih ukuran wadah."),
  inkColor: z.string().min(2, "Pilih warna tinta."),
  printPosition: z.string().min(2, "Tentukan posisi cetak."),
  qty: z.coerce.number().int().min(500, "Minimal order B2B 500 pcs."),
  unitPrice: z.coerce.number().int().min(100, "Harga satuan tidak valid."),
});

export async function createB2BOrder(
  payload: z.input<typeof createOrderSchema>,
): Promise<ActionResult<{ orderCode: string; approvalToken: string }>> {
  const parsed = createOrderSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Data pesanan tidak valid.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const res = createB2BOrderInState(state, actor, parsed.data);
  if (!res.ok || !res.data) {
    return { ok: false, code: res.code, message: res.message };
  }

  await writeStore(state);
  revalidateAll();
  return {
    ok: true,
    message: res.message,
    data: {
      orderCode: res.data.order.orderCode,
      approvalToken: res.data.approvalToken,
    },
  };
}

const promiseSchema = z.object({
  clientId: z.string().min(1),
  promiseDate: z.string().min(8, "Tanggal janji bayar wajib diisi."),
  note: z.string().min(3, "Tambahkan catatan komitmen pembayaran klien.").max(240),
});

export async function logPromiseToPay(
  payload: z.input<typeof promiseSchema>,
): Promise<ActionResult> {
  const parsed = promiseSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Data janji bayar tidak valid.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const client = state.clients.find((c) => c.id === parsed.data.clientId);
  if (!client) {
    return { ok: false, code: "404_NOT_FOUND", message: "Klien tidak ditemukan." };
  }

  const before = client.promiseToPayDate ?? "Belum ada janji bayar";
  client.promiseToPayDate = parsed.data.promiseDate;
  client.promiseNote = parsed.data.note.trim();

  state.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorName: actor.name,
    actorRole: actor.role,
    action: "LOG_PROMISE_TO_PAY",
    entityType: "clients",
    entityId: client.name,
    beforeValue: before,
    afterValue: `${client.promiseToPayDate}: ${client.promiseNote}`,
    createdAt: new Date().toISOString(),
  });

  await writeStore(state);
  revalidateAll();
  return {
    ok: true,
    message: `Janji bayar ${client.name} untuk tanggal ${client.promiseToPayDate} berhasil dicatat.`,
  };
}

const verifyPaymentSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.coerce.number().positive("Nominal pembayaran harus lebih dari Rp0."),
  type: z.enum(["DP", "FULL", "PARTIAL"]),
});

export async function verifyPayment(
  payload: z.input<typeof verifyPaymentSchema>,
): Promise<ActionResult> {
  const parsed = verifyPaymentSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Nominal kas masuk tidak valid.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const res = verifyPaymentInState(state, actor, parsed.data);
  if (!res.ok) return res;

  await writeStore(state);
  revalidateAll();
  return res;
}

export async function disburseCommission(commissionId: string): Promise<ActionResult> {
  const actor = await getActiveProfile();
  if (!["OWNER", "FINANCE_ADMIN"].includes(actor.role)) {
    return {
      ok: false,
      code: "403_FINANCE_ONLY",
      message: "Pencairan komisi hanya boleh dilakukan Admin Keuangan atau Pemilik.",
    };
  }

  const state = await readStore();
  const com = state.commissions.find((c) => c.id === commissionId);
  if (!com) {
    return { ok: false, code: "404_NOT_FOUND", message: "Data komisi tidak ditemukan." };
  }
  if (com.status !== "ELIGIBLE") {
    return {
      ok: false,
      code: "409_NOT_ELIGIBLE",
      message:
        com.status === "DISBURSED"
          ? "Komisi ini sudah dicairkan."
          : "Komisi masih TERTUNDA karena faktur klien belum lunas 100%.",
    };
  }

  com.status = "DISBURSED";
  com.disbursedAt = new Date().toISOString();
  state.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorName: actor.name,
    actorRole: actor.role,
    action: "DISBURSE_COMMISSION",
    entityType: "commissions",
    entityId: com.invoiceCode,
    beforeValue: "ELIGIBLE",
    afterValue: `DISBURSED (${formatIDR(com.amount)} ke ${com.salesName})`,
    createdAt: new Date().toISOString(),
  });

  await writeStore(state);
  revalidateAll();
  return {
    ok: true,
    message: `Komisi ${formatIDR(com.amount)} untuk ${com.salesName} (${com.invoiceCode}) ditandai CAIR.`,
  };
}

const updateProofSchema = z.object({
  approvalId: z.string().min(1),
  cupSize: z.string().min(2),
  inkColor: z.string().min(2),
  printPosition: z.string().min(2),
  mockupUrl: z.string().max(450_000).nullable().optional(),
});

export async function updateDesignProof(
  payload: z.input<typeof updateProofSchema>,
): Promise<ActionResult> {
  const parsed = updateProofSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: "Spesifikasi mockup desain tidak valid atau ukuran berkas terlalu besar.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const approval = state.designApprovals.find((d) => d.id === parsed.data.approvalId);
  if (!approval) {
    return { ok: false, code: "404_NOT_FOUND", message: "Data proofing tidak ditemukan." };
  }
  if (approval.isLocked) {
    return {
      ok: false,
      code: "409_LOCKED",
      message: "Desain sudah terkunci. Gunakan Override Kepala Operasional jika perlu ubah.",
    };
  }

  approval.cupSize = parsed.data.cupSize;
  approval.inkColor = parsed.data.inkColor;
  approval.printPosition = parsed.data.printPosition;
  if (parsed.data.mockupUrl !== undefined) {
    approval.mockupUrl = parsed.data.mockupUrl;
  }

  const order = state.orders.find((o) => o.id === approval.orderId);
  if (order) {
    order.cupSize = parsed.data.cupSize;
    order.inkColor = parsed.data.inkColor;
  }

  state.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorName: actor.name,
    actorRole: actor.role,
    action: "UPDATE_DESIGN_PROOF",
    entityType: "design_approvals",
    entityId: approval.orderCode,
    beforeValue: "Draft Proof",
    afterValue: `${approval.cupSize}, ${approval.inkColor} (${approval.printPosition})`,
    createdAt: new Date().toISOString(),
  });

  await writeStore(state);
  revalidateAll(`/approve/${approval.token}`);
  return {
    ok: true,
    message: `Proofing ${approval.orderCode} diperbarui dan siap dikirim ke klien.`,
  };
}

const publicApproveSchema = z.object({
  token: z.string().min(4),
  action: z.enum(["APPROVE", "REVISION"]),
  signature: z.string().max(120).optional(),
  note: z.string().max(400).optional(),
  agreedClause: z.boolean().optional(),
});

export async function submitClientDesignApproval(
  payload: z.input<typeof publicApproveSchema>,
): Promise<ActionResult> {
  const parsed = publicApproveSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, code: "400_VALIDATION", message: "Format konfirmasi tidak valid." };
  }

  const state = await readStore();
  const res = submitClientDesignApprovalInState(state, parsed.data);
  if (!res.ok) return res;

  await writeStore(state);
  revalidateAll(`/approve/${parsed.data.token}`);
  return res;
}

const overrideSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().min(4, "Tuliskan alasan eskalasi pembukaan kunci desain.").max(240),
});

export async function overrideUnlockDesign(
  payload: z.input<typeof overrideSchema>,
): Promise<ActionResult> {
  const parsed = overrideSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Alasan override wajib diisi.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const res = overrideUnlockDesignInState(
    state,
    actor,
    parsed.data.orderId,
    parsed.data.reason,
  );
  if (!res.ok) return res;

  await writeStore(state);
  revalidateAll();
  return res;
}

const batchSchema = z.object({
  orderIds: z.array(z.string().min(1)).min(1, "Pilih minimal satu SPK."),
  machineId: z.enum(["Mesin Cetak 1", "Mesin Cetak 2", "Mesin Cetak 3"]),
  batchDate: z.string().min(8),
});

export async function groupOrdersIntoBatch(
  payload: z.input<typeof batchSchema>,
): Promise<ActionResult> {
  const parsed = batchSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Data batch tidak valid.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const res = groupOrdersIntoBatchInState(state, actor, parsed.data);
  if (!res.ok) return { ok: false, code: res.code, message: res.message };

  await writeStore(state);
  revalidateAll();
  return { ok: true, message: res.message, warning: res.warning };
}

const scrapSchema = z.object({
  batchId: z.string().min(1),
  goodQty: z.coerce.number().int().min(0, "Jumlah jadi minimal 0."),
  defectQty: z.coerce.number().int().min(0, "Jumlah cacat minimal 0."),
});

export async function recordScrapLog(
  payload: z.input<typeof scrapSchema>,
): Promise<ActionResult> {
  const parsed = scrapSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Angka hasil cetak tidak valid.",
    };
  }

  if (parsed.data.goodQty + parsed.data.defectQty === 0) {
    return {
      ok: false,
      code: "400_ZERO_OUTPUT",
      message: "Total cetak jadi + cacat harus lebih dari 0 pcs.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const res = recordScrapLogInState(state, actor, parsed.data);
  if (!res.ok) return res;

  await writeStore(state);
  revalidateAll();
  return res;
}

export async function advanceWarehouseOrder(orderId: string): Promise<ActionResult> {
  const actor = await getActiveProfile();
  const state = await readStore();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) {
    return { ok: false, code: "404_NOT_FOUND", message: "Pesanan gudang tidak ditemukan." };
  }

  // Enforce 50% balance payment before B2B shipping for non-Tier-A clients
  if (order.channel === "B2B" && order.status === "PACKING") {
    const client = state.clients.find((c) => c.id === order.clientId);
    const invoice = state.invoices.find((inv) => inv.orderId === order.id);
    if (
      client &&
      client.tier !== "A" &&
      invoice &&
      invoice.paidAmount < invoice.amount
    ) {
      return {
        ok: false,
        code: "403_BALANCE_REQUIRED",
        message: `Pengiriman B2B ${order.orderCode} ditahan: klien Tier ${client.tier} wajib melunasi sisa 50% sebelum barang keluar gudang.`,
      };
    }
  }

  const before = order.status;
  if (order.status === "PACKING") {
    order.status = "SHIPPED";
    if (order.channel === "MARKETPLACE") {
      state.cashEntries.unshift({
        id: `cash-mp-${Date.now()}`,
        source: "MARKETPLACE",
        label: `Penjualan Tunai ${order.orderCode} (${order.customerLabel})`,
        amount: order.totalAmount,
        recordedBy: actor.name,
        createdAt: new Date().toISOString(),
      });
    }
  } else if (order.status === "SHIPPED") {
    order.status = "COMPLETED";
  } else {
    return {
      ok: false,
      code: "400_INVALID_TRANSITION",
      message: `Status ${order.status} tidak bisa diproses di papan gudang.`,
    };
  }

  state.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorName: actor.name,
    actorRole: actor.role,
    action: "WAREHOUSE_ADVANCE",
    entityType: "orders",
    entityId: order.orderCode,
    beforeValue: before,
    afterValue: order.status,
    createdAt: new Date().toISOString(),
  });

  await writeStore(state);
  revalidateAll();
  return {
    ok: true,
    message:
      order.channel === "MARKETPLACE" && order.status === "SHIPPED"
        ? `${order.orderCode} dikirim (Jalur A Marketplace). Kas tunai ${formatIDR(order.totalAmount)} masuk ke pelacak Misi Kas.`
        : `${order.orderCode} diperbarui dari ${before} menjadi ${order.status}.`,
  };
}

const promoSchema = z.object({
  itemId: z.string().min(1),
  promoPrice: z.coerce.number().int().min(100, "Harga promo tunai tidak valid."),
});

export async function activateSlowMovingPromo(
  payload: z.input<typeof promoSchema>,
): Promise<ActionResult> {
  const parsed = promoSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Harga promo tidak valid.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const item = state.inventoryItems.find((i) => i.id === parsed.data.itemId);
  if (!item) {
    return { ok: false, code: "404_NOT_FOUND", message: "SKU bahan tidak ditemukan." };
  }

  item.promoActive = true;
  item.promoPrice = parsed.data.promoPrice;

  state.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorName: actor.name,
    actorRole: actor.role,
    action: "ACTIVATE_CASH_PROMO",
    entityType: "inventory_items",
    entityId: item.sku,
    beforeValue: "Stok Mengendap",
    afterValue: `Paket Promo Tunai ${formatIDR(parsed.data.promoPrice)}/${item.unit}`,
    createdAt: new Date().toISOString(),
  });

  await writeStore(state);
  revalidateAll();
  return {
    ok: true,
    message: `Paket Promo Tunai untuk ${item.sku} aktif pada ${formatIDR(parsed.data.promoPrice)}/${item.unit}.`,
  };
}

const liquidateSchema = z.object({
  itemId: z.string().min(1),
  qtySold: z.coerce.number().int().min(100, "Minimal likuidasi paket 100 pcs."),
});

export async function recordPromoCashSale(
  payload: z.input<typeof liquidateSchema>,
): Promise<ActionResult> {
  const parsed = liquidateSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Jumlah paket terjual tidak valid.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const item = state.inventoryItems.find((i) => i.id === parsed.data.itemId);
  if (!item) {
    return { ok: false, code: "404_NOT_FOUND", message: "SKU tidak ditemukan." };
  }
  if (!item.promoActive || !item.promoPrice) {
    return {
      ok: false,
      code: "409_PROMO_INACTIVE",
      message: "Aktifkan Paket Promo Tunai terlebih dahulu sebelum mencatat penjualan.",
    };
  }
  if (parsed.data.qtySold > item.stockQty) {
    return {
      ok: false,
      code: "400_EXCEEDS_STOCK",
      message: `Stok tersedia hanya ${item.stockQty.toLocaleString("id-ID")} ${item.unit}.`,
    };
  }

  const proceeds = parsed.data.qtySold * item.promoPrice;
  const beforeQty = item.stockQty;
  item.stockQty -= parsed.data.qtySold;

  state.cashEntries.unshift({
    id: `cash-liq-${Date.now()}`,
    source: "STOCK_LIQUIDATION",
    label: `Likuidasi Tunai ${item.sku} (${parsed.data.qtySold.toLocaleString("id-ID")} ${item.unit})`,
    amount: proceeds,
    recordedBy: actor.name,
    createdAt: new Date().toISOString(),
  });

  state.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorName: actor.name,
    actorRole: actor.role,
    action: "LIQUIDATE_SLOW_STOCK",
    entityType: "inventory_items",
    entityId: item.sku,
    beforeValue: `${beforeQty} ${item.unit}`,
    afterValue: `${item.stockQty} ${item.unit} (+${formatIDR(proceeds)} kas tunai)`,
    createdAt: new Date().toISOString(),
  });

  await writeStore(state);
  revalidateAll();
  return {
    ok: true,
    message: `Likuidasi ${item.sku} terjual tunai ${formatIDR(proceeds)}. Saldo Misi Kas 30 Hari langsung bertambah.`,
  };
}

const poCreateSchema = z.object({
  supplierName: z.string().min(3, "Nama pemasok minimal 3 karakter."),
  itemSummary: z.string().min(4, "Rincian bahan baku wajib diisi."),
  amount: z.coerce.number().int().min(100_000, "Nilai PO minimal Rp100.000."),
});

export async function createPurchaseOrder(
  payload: z.input<typeof poCreateSchema>,
): Promise<ActionResult> {
  const parsed = poCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      code: "400_VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Data PO tidak valid.",
    };
  }

  const actor = await getActiveProfile();
  const state = await readStore();
  const needsOwner = parsed.data.amount > 5_000_000;
  const poCode = `PO-26-${403 + state.purchaseOrders.length}`;

  state.purchaseOrders.unshift({
    id: `po-${Date.now()}`,
    poCode,
    supplierName: parsed.data.supplierName.trim(),
    itemSummary: parsed.data.itemSummary.trim(),
    amount: parsed.data.amount,
    requiresOwnerApproval: needsOwner,
    status: needsOwner ? "PENDING" : "APPROVED",
    requestedBy: actor.name,
    decidedBy: needsOwner ? null : "Otomatis (<= Rp5 jt)",
    createdAt: new Date().toISOString(),
  });

  state.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorName: actor.name,
    actorRole: actor.role,
    action: "CREATE_PURCHASE_ORDER",
    entityType: "purchase_orders",
    entityId: poCode,
    beforeValue: "Baru",
    afterValue: needsOwner
      ? `MENUNGGU PEMILIK (${formatIDR(parsed.data.amount)} > Rp5 jt)`
      : `DISETUJUI OTOMATIS (${formatIDR(parsed.data.amount)})`,
    createdAt: new Date().toISOString(),
  });

  await writeStore(state);
  revalidateAll();
  return {
    ok: true,
    message: needsOwner
      ? `${poCode} (${formatIDR(parsed.data.amount)}) ditahan untuk persetujuan Pemilik (aturan batas Rp5 jt).`
      : `${poCode} (${formatIDR(parsed.data.amount)}) disetujui otomatis.`,
  };
}

export async function decidePurchaseOrder(
  poId: string,
  decision: "APPROVED" | "REJECTED",
): Promise<ActionResult> {
  const actor = await getActiveProfile();
  if (actor.role !== "OWNER") {
    return {
      ok: false,
      code: "403_OWNER_ONLY",
      message: "PO bahan baku di atas Rp5 juta hanya boleh diputuskan oleh Pemilik.",
    };
  }

  const state = await readStore();
  const po = state.purchaseOrders.find((p) => p.id === poId);
  if (!po) {
    return { ok: false, code: "404_NOT_FOUND", message: "PO tidak ditemukan." };
  }

  const before = po.status;
  po.status = decision;
  po.decidedBy = actor.name;

  state.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorName: actor.name,
    actorRole: actor.role,
    action: `PO_${decision}`,
    entityType: "purchase_orders",
    entityId: po.poCode,
    beforeValue: before,
    afterValue: `${decision} (${formatIDR(po.amount)})`,
    createdAt: new Date().toISOString(),
  });

  await writeStore(state);
  revalidateAll();
  return {
    ok: true,
    message:
      decision === "APPROVED"
        ? `${po.poCode} disetujui Pemilik.`
        : `${po.poCode} ditolak Pemilik demi menjaga kas 30 hari.`,
  };
}

export async function resetSimulationData(): Promise<ActionResult> {
  await resetStore();
  revalidateAll();
  return {
    ok: true,
    message: "Data simulasi PRD v1.0 dikembalikan ke kondisi awal (Hari 1, kas Rp18 jt).",
  };
}
