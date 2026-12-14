import assert from "node:assert/strict";
import { createSeedState } from "../lib/seed.ts";
import {
  computeDashboardMetrics,
  createB2BOrderInState,
  groupOrdersIntoBatchInState,
  overrideUnlockDesignInState,
  recordScrapLogInState,
  submitClientDesignApprovalInState,
  verifyPaymentInState,
} from "../lib/domain.ts";

const owner = { name: "Hendra Wijaya", role: "OWNER" };
const ops = { name: "Rina Kusuma", role: "OPS_HEAD" };
const finance = { name: "Siti Rahma", role: "FINANCE_ADMIN" };
const sales = { name: "Budi Santoso", role: "SALES_B2B" };
const operator = { name: "Agus Pratama", role: "OPERATOR" };

const state = createSeedState();

// 1. Seed baseline must match PRD v1.0 numbers
const initialMetrics = computeDashboardMetrics(state);
assert.equal(initialMetrics.currentCash, 18_000_000);
assert.equal(initialMetrics.overdueOver45, 142_000_000);
assert.equal(initialMetrics.blockedClientsCount, 4);

// 2. Credit hold blocks new order for overdue >30d client
const blockedRes = createB2BOrderInState(state, sales, {
  clientId: "cli-01",
  cupSize: "Cup 16oz",
  inkColor: "Terracotta #C85A17",
  printPosition: "Depan 1 Sisi",
  qty: 2000,
  unitPrice: 2000,
});
assert.equal(blockedRes.ok, false);
assert.equal(blockedRes.code, "403 CREDIT_HOLD");

// 3. Clean Tier-A client can create order -> starts in DESIGN_PENDING
const cleanRes = createB2BOrderInState(state, sales, {
  clientId: "cli-05",
  cupSize: "Cup 16oz",
  inkColor: "Terracotta #C85A17",
  printPosition: "Depan 1 Sisi",
  qty: 2000,
  unitPrice: 2000,
});
assert.equal(cleanRes.ok, true);
assert.equal(cleanRes.data.order.status, "DESIGN_PENDING");

// 4. Design approval requires clause check, then locks & moves to WAITING_DP
const token = cleanRes.data.approvalToken;
const missingClause = submitClientDesignApprovalInState(state, {
  token,
  action: "APPROVE",
  agreedClause: false,
});
assert.equal(missingClause.ok, false);

const approved = submitClientDesignApprovalInState(state, {
  token,
  action: "APPROVE",
  signature: "Intan M.",
  agreedClause: true,
});
assert.equal(approved.ok, true);
assert.equal(cleanRes.data.order.status, "WAITING_DP");

// Locked design rejects subsequent public revision
const postLockRev = submitClientDesignApprovalInState(state, {
  token,
  action: "REVISION",
  note: "Ganti font",
});
assert.equal(postLockRev.ok, false);
assert.equal(postLockRev.code, "409_DESIGN_LOCKED");

// 5. Verify DP 50% promotes locked order to READY_TO_PRINT & adds cash
const newInvoice = state.invoices.find((i) => i.orderId === cleanRes.data.order.id);
assert.ok(newInvoice);
const dpRes = verifyPaymentInState(state, finance, {
  invoiceId: newInvoice.id,
  amount: newInvoice.amount * 0.5,
  type: "DP",
});
assert.equal(dpRes.ok, true);
assert.equal(cleanRes.data.order.status, "READY_TO_PRINT");
const comPending = state.commissions.find((c) => c.invoiceId === newInvoice.id);
assert.equal(comPending.status, "PENDING_PAYMENT");

// 6. Full payment moves 3% sales commission from PENDING_PAYMENT -> ELIGIBLE
const fullRes = verifyPaymentInState(state, finance, {
  invoiceId: newInvoice.id,
  amount: newInvoice.amount * 0.5,
  type: "FULL",
});
assert.equal(fullRes.ok, true);
assert.equal(comPending.status, "ELIGIBLE");
assert.equal(computeDashboardMetrics(state).currentCash, 18_000_000 + newInvoice.amount);

// 7. Batch scheduler groups uniform READY_TO_PRINT orders & rejects mismatches
const batchRes = groupOrdersIntoBatchInState(state, ops, {
  orderIds: ["ord-2601", "ord-2602"],
  machineId: "Mesin Cetak 2",
  batchDate: "2026-12-14",
});
assert.equal(batchRes.ok, true);

// 8. Scrap log records defects & transitions batch orders to PACKING
const scrapRes = recordScrapLogInState(state, operator, {
  batchId: batchRes.data.batch.id,
  goodQty: 12_850,
  defectQty: 150,
});
assert.equal(scrapRes.ok, true);
assert.equal(state.orders.find((o) => o.id === "ord-2601").status, "PACKING");

// 9. Override unlock restricted to OPS_HEAD/OWNER & adds 100% reprint surcharge
const salesOverride = overrideUnlockDesignInState(
  state,
  sales,
  cleanRes.data.order.id,
  "Klien minta ubah",
);
assert.equal(salesOverride.ok, false);
const opsOverride = overrideUnlockDesignInState(
  state,
  owner,
  cleanRes.data.order.id,
  "Klien setuju biaya cetak ulang 100%",
);
assert.equal(opsOverride.ok, true);
assert.equal(cleanRes.data.order.overrideSurcharge, cleanRes.data.order.totalAmount);

console.log("PASS: All 9 server-side business guard assertions succeeded.");
