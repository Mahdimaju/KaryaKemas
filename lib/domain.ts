import type {
  ActionResult,
  CashSource,
  Order,
  ProductionBatch,
  StoreState,
  UserRole,
} from "./types";

const formatIDR = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.round(n));

export interface ActorContext {
  name: string;
  role: UserRole;
}

function nowIso(): string {
  return new Date().toISOString();
}

function pushAudit(
  state: StoreState,
  actor: ActorContext,
  action: string,
  entityType: string,
  entityId: string,
  beforeValue: string,
  afterValue: string,
) {
  state.auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    beforeValue,
    afterValue,
    createdAt: nowIso(),
  });
  if (state.auditLogs.length > 50) {
    state.auditLogs.length = 50;
  }
}

export function computeDashboardMetrics(state: StoreState) {
  const cashAdded = state.cashEntries.reduce((sum, e) => sum + e.amount, 0);
  const currentCash = state.baselineCash + cashAdded;
  const cashProgressPct = Math.min(100, (currentCash / state.cashTarget) * 100);
  const cashCoverageRatio = currentCash / state.cashTarget;

  const cashBySource: Record<CashSource, number> = {
    AR_COLLECTION: 0,
    B2B_DP: 0,
    MARKETPLACE: 0,
    STOCK_LIQUIDATION: 0,
  };
  for (const entry of state.cashEntries) {
    cashBySource[entry.source] += entry.amount;
  }

  const overdueInvoices = state.invoices.filter(
    (inv) => inv.status !== "PAID" && inv.overdueDays > 30,
  );
  const overdueTotal = overdueInvoices.reduce(
    (sum, inv) => sum + Math.max(0, inv.amount - inv.paidAmount),
    0,
  );
  const overdueOver45 = state.invoices
    .filter((inv) => inv.status !== "PAID" && inv.overdueDays > 45)
    .reduce((sum, inv) => sum + Math.max(0, inv.amount - inv.paidAmount), 0);

  const blockedClientsCount = state.clients.filter((c) => c.isBlocked).length;

  // DSO drops proportionally as overdue >45d receivables are collected from the Rp142 jt baseline
  const overdueClearedRatio = Math.max(0, Math.min(1, 1 - overdueOver45 / 142_000_000));
  const currentDso = Math.round(47 - overdueClearedRatio * 28);

  const batchesWithOutput = state.productionBatches.filter(
    (b) => b.goodQty + b.defectQty > 0,
  );
  const totalProduced = batchesWithOutput.reduce(
    (sum, b) => sum + b.goodQty + b.defectQty,
    0,
  );
  const totalDefects = batchesWithOutput.reduce((sum, b) => sum + b.defectQty, 0);
  const defectRatePct =
    totalProduced > 0 ? (totalDefects / totalProduced) * 100 : 11.5;

  const mpOrders = state.orders.filter((o) => o.channel === "MARKETPLACE");
  const mpShipped = mpOrders.filter(
    (o) => o.status === "SHIPPED" || o.status === "COMPLETED",
  ).length;
  const marketplaceSlaPct =
    mpOrders.length > 0 ? (mpShipped / mpOrders.length) * 100 : 100;

  const slowMovingItems = state.inventoryItems.filter((i) => i.daysInWarehouse > 30);
  const slowMovingCapital = slowMovingItems.reduce(
    (sum, i) => sum + i.stockQty * i.unitCost,
    0,
  );

  const pendingOwnerPOs = state.purchaseOrders.filter(
    (po) => po.status === "PENDING" && po.requiresOwnerApproval,
  );

  const readyToPrintCount = state.orders.filter(
    (o) => o.status === "READY_TO_PRINT",
  ).length;

  // Estimate lead time: baseline 11 days, drops as batches are scheduled without excessive changeover
  const scheduledBatchesCount = state.productionBatches.length;
  const leadTimeDays = Math.max(4, 11 - Math.min(6, scheduledBatchesCount * 2));

  return {
    currentCash,
    cashAdded,
    cashTarget: state.cashTarget,
    cashProgressPct,
    cashCoverageRatio,
    cashBySource,
    overdueTotal,
    overdueOver45,
    blockedClientsCount,
    currentDso,
    defectRatePct,
    leadTimeDays,
    marketplaceSlaPct,
    slowMovingItemsCount: slowMovingItems.length,
    slowMovingCapital,
    pendingOwnerPOs,
    readyToPrintCount,
  };
}

export function createB2BOrderInState(
  state: StoreState,
  actor: ActorContext,
  input: {
    clientId: string;
    cupSize: string;
    inkColor: string;
    printPosition: string;
    qty: number;
    unitPrice: number;
  },
): ActionResult<{ order: Order; approvalToken: string }> {
  if (!["OWNER", "OPS_HEAD", "SALES_B2B", "FINANCE_ADMIN"].includes(actor.role)) {
    return {
      ok: false,
      code: "403_FORBIDDEN",
      message: "Peran aktif tidak memiliki izin membuat pesanan B2B.",
    };
  }

  const client = state.clients.find((c) => c.id === input.clientId);
  if (!client) {
    return { ok: false, code: "404_NOT_FOUND", message: "Klien tidak ditemukan." };
  }

  const hasOverdueOver30 = state.invoices.some(
    (inv) =>
      inv.clientId === client.id && inv.status !== "PAID" && inv.overdueDays > 30,
  );

  if (client.isBlocked || hasOverdueOver30) {
    return {
      ok: false,
      code: "403 CREDIT_HOLD",
      message: `403 CREDIT_HOLD: ${client.name} memiliki tunggakan ${formatIDR(
        client.overdueAmount,
      )} (${client.overdueDays} hari). Pesanan baru diblokir sampai ada pelunasan.`,
    };
  }

  const seq = 2606 + state.orders.length;
  const orderId = `ord-${seq}`;
  const orderCode = `SPK-${seq}`;
  const totalAmount = input.qty * input.unitPrice;
  const token = `kk-${orderCode.toLowerCase()}-${Math.random().toString(36).slice(2, 7)}`;

  const slaDate = new Date();
  slaDate.setDate(slaDate.getDate() + 5);

  const order: Order = {
    id: orderId,
    orderCode,
    channel: "B2B",
    clientId: client.id,
    customerLabel: client.name,
    cupSize: input.cupSize,
    inkColor: input.inkColor,
    qty: input.qty,
    totalAmount,
    dpAmount: 0,
    dpPaidAt: null,
    status: "DESIGN_PENDING",
    batchId: null,
    slaDeadline: slaDate.toISOString(),
    warehouseLane: "B_B2B",
    overrideSurcharge: 0,
    createdAt: nowIso(),
  };

  state.orders.unshift(order);

  state.designApprovals.unshift({
    id: `des-${seq}`,
    orderId,
    orderCode,
    customerLabel: client.name,
    token,
    mockupUrl: null,
    cupSize: input.cupSize,
    inkColor: input.inkColor,
    printPosition: input.printPosition,
    qty: input.qty,
    revisionCount: 0,
    maxFreeRevisions: 2,
    revisionNote: null,
    approvedAt: null,
    clientSignature: null,
    isLocked: false,
    overrideSurchargeApplied: false,
  });

  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + (client.tier === "A" ? 14 : 7));
  const invoiceId = `inv-${seq}`;
  const invoiceCode = `INV-26-${seq}`;

  state.invoices.unshift({
    id: invoiceId,
    invoiceCode,
    orderId,
    orderCode,
    clientId: client.id,
    clientName: client.name,
    whatsapp: client.whatsapp,
    salesId: client.salesId,
    salesName: client.salesName,
    amount: totalAmount,
    dueDate: dueDate.toISOString().slice(0, 10),
    overdueDays: 0,
    paidAmount: 0,
    paidAt: null,
    status: "UNPAID",
  });

  state.commissions.unshift({
    id: `com-${seq}`,
    salesId: client.salesId,
    salesName: client.salesName,
    invoiceId,
    invoiceCode,
    clientName: client.name,
    invoiceAmount: totalAmount,
    amount: Math.round(totalAmount * 0.03),
    status: "PENDING_PAYMENT",
    disbursedAt: null,
  });

  pushAudit(
    state,
    actor,
    "CREATE_B2B_ORDER",
    "orders",
    orderCode,
    "Belum ada",
    `${client.name} (${formatIDR(totalAmount)}, status DESIGN_PENDING)`,
  );

  return {
    ok: true,
    message: `Pesanan ${orderCode} dibuat. Kirim tautan kunci desain ke klien sebelum masuk antrean DP & cetak.`,
    data: { order, approvalToken: token },
  };
}

export function submitClientDesignApprovalInState(
  state: StoreState,
  input: {
    token: string;
    action: "APPROVE" | "REVISION";
    signature?: string;
    note?: string;
    agreedClause?: boolean;
  },
): ActionResult {
  const approval = state.designApprovals.find((d) => d.token === input.token);
  if (!approval) {
    return {
      ok: false,
      code: "404_INVALID_TOKEN",
      message: "Tautan persetujuan desain tidak valid atau tidak ditemukan.",
    };
  }

  if (approval.isLocked) {
    return {
      ok: false,
      code: "409_DESIGN_LOCKED",
      message:
        "Desain sudah dikunci sebagai versi final. Perubahan hanya dapat dibuka oleh Kepala Operasional dengan biaya cetak ulang 100%.",
    };
  }

  const order = state.orders.find((o) => o.id === approval.orderId);

  if (input.action === "REVISION") {
    if (approval.revisionCount >= approval.maxFreeRevisions) {
      return {
        ok: false,
        code: "422_REVISION_LIMIT",
        message:
          "Kuota 2x revisi gratis sudah habis. Hubungi Sales B2B untuk persetujuan biaya desain tambahan.",
      };
    }
    const cleanNote = (input.note ?? "").trim();
    if (!cleanNote) {
      return {
        ok: false,
        code: "400_NOTE_REQUIRED",
        message: "Tuliskan catatan revisi spesifik agar tim desain dapat memperbaiki mockup.",
      };
    }

    const before = `Revisi ${approval.revisionCount}/${approval.maxFreeRevisions}`;
    approval.revisionCount += 1;
    approval.revisionNote = cleanNote;

    pushAudit(
      state,
      { name: `Klien (${approval.customerLabel})`, role: "SALES_B2B" },
      "REQUEST_DESIGN_REVISION",
      "design_approvals",
      approval.orderCode,
      before,
      `Revisi ${approval.revisionCount}/${approval.maxFreeRevisions}: ${cleanNote}`,
    );

    return {
      ok: true,
      message: `Permintaan revisi ke-${approval.revisionCount} tercatat. Sisa kuota revisi gratis: ${
        approval.maxFreeRevisions - approval.revisionCount
      }.`,
    };
  }

  if (!input.agreedClause) {
    return {
      ok: false,
      code: "400_CLAUSE_REQUIRED",
      message:
        "Centang persetujuan klausul biaya cetak ulang 100% sebelum mengunci desain final.",
    };
  }

  const sig = (input.signature ?? "").trim() || `Klien ${approval.customerLabel}`;
  approval.isLocked = true;
  approval.approvedAt = nowIso();
  approval.clientSignature = sig;
  approval.revisionNote = null;

  const prevStatus = order?.status ?? "DESIGN_PENDING";
  if (order) {
    const dpSatisfied = order.dpAmount >= Math.ceil(order.totalAmount * 0.5);
    order.status = dpSatisfied ? "READY_TO_PRINT" : "WAITING_DP";
  }

  pushAudit(
    state,
    { name: sig, role: "SALES_B2B" },
    "LOCK_FINAL_DESIGN",
    "design_approvals",
    approval.orderCode,
    prevStatus,
    `DIKUNCI FINAL -> ${order?.status ?? "WAITING_DP"}`,
  );

  return {
    ok: true,
    message: `Desain ${approval.orderCode} resmi dikunci sebagai versi final. Pesanan berlanjut ke tahap ${
      order?.status === "READY_TO_PRINT" ? "SIAP CETAK" : "VERIFIKASI DP 50%"
    }.`,
  };
}

export function overrideUnlockDesignInState(
  state: StoreState,
  actor: ActorContext,
  orderId: string,
  reason: string,
): ActionResult {
  if (!["OWNER", "OPS_HEAD"].includes(actor.role)) {
    return {
      ok: false,
      code: "403_OPS_ONLY",
      message:
        "Hanya Kepala Operasional atau Pemilik yang boleh membuka kunci desain final (override).",
    };
  }

  const approval = state.designApprovals.find((d) => d.orderId === orderId);
  const order = state.orders.find((o) => o.id === orderId);
  if (!approval || !order) {
    return { ok: false, code: "404_NOT_FOUND", message: "Data desain tidak ditemukan." };
  }
  if (!approval.isLocked) {
    return { ok: false, code: "400_NOT_LOCKED", message: "Desain belum dalam status terkunci." };
  }

  const surcharge = order.totalAmount;
  approval.isLocked = false;
  approval.overrideSurchargeApplied = true;
  approval.revisionNote = `OVERRIDE KEPALA OPS: ${reason}`;
  order.overrideSurcharge += surcharge;
  order.status = "DESIGN_PENDING";

  const invoice = state.invoices.find((inv) => inv.orderId === order.id);
  if (invoice) {
    invoice.amount += surcharge;
    if (invoice.status === "PAID") {
      invoice.status = "PARTIAL";
    }
  }

  pushAudit(
    state,
    actor,
    "OVERRIDE_UNLOCK_DESIGN",
    "design_approvals",
    order.orderCode,
    "Terkunci (Final)",
    `Dibuka + biaya cetak ulang 100% (${formatIDR(surcharge)})`,
  );

  return {
    ok: true,
    message: `Kunci desain ${order.orderCode} dibuka oleh ${actor.name}. Biaya cetak ulang 100% (${formatIDR(
      surcharge,
    )}) otomatis ditambahkan ke faktur.`,
  };
}

export function verifyPaymentInState(
  state: StoreState,
  actor: ActorContext,
  input: {
    invoiceId: string;
    amount: number;
    type: "DP" | "FULL" | "PARTIAL";
  },
): ActionResult {
  if (!["OWNER", "FINANCE_ADMIN"].includes(actor.role)) {
    return {
      ok: false,
      code: "403_FINANCE_ONLY",
      message:
        "Verifikasi kas masuk hanya dapat dilakukan oleh Admin Keuangan atau Pemilik.",
    };
  }

  const invoice = state.invoices.find((inv) => inv.id === input.invoiceId);
  if (!invoice) {
    return { ok: false, code: "404_NOT_FOUND", message: "Faktur tidak ditemukan." };
  }

  const remaining = Math.max(0, invoice.amount - invoice.paidAmount);
  if (remaining === 0) {
    return { ok: false, code: "400_ALREADY_PAID", message: "Faktur ini sudah lunas 100%." };
  }

  const appliedAmount = Math.min(remaining, Math.round(input.amount));
  if (appliedAmount <= 0) {
    return { ok: false, code: "400_INVALID_AMOUNT", message: "Nominal kas masuk harus lebih dari 0." };
  }

  const beforeStatus = `${invoice.status} (${formatIDR(invoice.paidAmount)})`;
  invoice.paidAmount += appliedAmount;

  const isFullyPaid = invoice.paidAmount >= invoice.amount;
  if (isFullyPaid) {
    invoice.status = "PAID";
    invoice.paidAt = nowIso();
    invoice.overdueDays = 0;
  } else {
    invoice.status = invoice.overdueDays > 30 ? "OVERDUE" : "PARTIAL";
  }

  const cashSource: CashSource =
    input.type === "DP" ? "B2B_DP" : "AR_COLLECTION";
  state.cashEntries.unshift({
    id: `cash-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    source: cashSource,
    label: `${input.type === "DP" ? "DP 50% B2B" : "Pelunasan"} ${invoice.invoiceCode} (${
      invoice.clientName
    })`,
    amount: appliedAmount,
    recordedBy: actor.name,
    createdAt: nowIso(),
  });

  // Update linked client overdue balance and unblock when all >30d invoices are cleared
  const client = state.clients.find((c) => c.id === invoice.clientId);
  if (client) {
    const clientOverdueInvoices = state.invoices.filter(
      (inv) =>
        inv.clientId === client.id && inv.status !== "PAID" && inv.overdueDays > 30,
    );
    client.overdueAmount = clientOverdueInvoices.reduce(
      (sum, inv) => sum + Math.max(0, inv.amount - inv.paidAmount),
      0,
    );
    client.overdueDays = clientOverdueInvoices.reduce(
      (max, inv) => Math.max(max, inv.overdueDays),
      0,
    );
    if (client.overdueAmount === 0) {
      client.isBlocked = false;
    }
  }

  // Unlock order for production when DP >= 50% AND final design is locked
  const order = state.orders.find((o) => o.id === invoice.orderId);
  const approval = state.designApprovals.find((d) => d.orderId === invoice.orderId);
  let promotedToPrint = false;

  if (order) {
    order.dpAmount = Math.min(order.totalAmount, order.dpAmount + appliedAmount);
    if (!order.dpPaidAt && order.dpAmount >= Math.ceil(order.totalAmount * 0.5)) {
      order.dpPaidAt = nowIso();
    }
    if (
      approval?.isLocked &&
      order.dpAmount >= Math.ceil(order.totalAmount * 0.5) &&
      (order.status === "WAITING_DP" || order.status === "DESIGN_PENDING")
    ) {
      order.status = "READY_TO_PRINT";
      promotedToPrint = true;
    }
  }

  // Cash-based commission gate: 3% commission moves to ELIGIBLE strictly on 100% PAID
  let commissionUnlocked = false;
  if (isFullyPaid) {
    const commission = state.commissions.find((c) => c.invoiceId === invoice.id);
    if (commission && commission.status === "PENDING_PAYMENT") {
      commission.status = "ELIGIBLE";
      commissionUnlocked = true;
    }
  }

  pushAudit(
    state,
    actor,
    "VERIFY_PAYMENT",
    "invoices",
    invoice.invoiceCode,
    beforeStatus,
    `${invoice.status} (${formatIDR(invoice.paidAmount)})${
      commissionUnlocked ? " + Komisi 3% SIAP CAIR" : ""
    }${promotedToPrint ? " + Order SIAP CETAK" : ""}`,
  );

  const notes = [
    `Kas masuk ${formatIDR(appliedAmount)} untuk ${invoice.invoiceCode} terverifikasi.`,
  ];
  if (promotedToPrint) {
    notes.push("DP 50% & desain final terpenuhi: pesanan otomatis masuk antrean SIAP CETAK.");
  }
  if (commissionUnlocked) {
    notes.push("Faktur lunas 100%: komisi sales 3% berubah menjadi SIAP CAIR.");
  }
  if (client && !client.isBlocked && beforeStatus.startsWith("OVERDUE")) {
    notes.push(`Blokir kredit ${client.name} otomatis dibuka.`);
  }

  return { ok: true, message: notes.join(" ") };
}

export function groupOrdersIntoBatchInState(
  state: StoreState,
  actor: ActorContext,
  input: {
    orderIds: string[];
    machineId: string;
    batchDate: string;
  },
): ActionResult<{ batch: ProductionBatch; dailyChangeovers: number }> {
  if (!["OWNER", "OPS_HEAD"].includes(actor.role)) {
    return {
      ok: false,
      code: "403_OPS_ONLY",
      message: "Penjadwalan batch hanya dapat dijalankan oleh Kepala Operasional atau Pemilik.",
    };
  }

  if (input.orderIds.length === 0) {
    return {
      ok: false,
      code: "400_EMPTY_BATCH",
      message: "Pilih minimal satu pesanan SIAP CETAK untuk digabungkan ke batch.",
    };
  }

  const selected = input.orderIds
    .map((id) => state.orders.find((o) => o.id === id))
    .filter((o): o is Order => Boolean(o));

  if (selected.length !== input.orderIds.length) {
    return { ok: false, code: "404_ORDER_MISSING", message: "Ada pesanan yang tidak ditemukan." };
  }

  const notReady = selected.find((o) => o.status !== "READY_TO_PRINT");
  if (notReady) {
    return {
      ok: false,
      code: "409_HARD_GATE",
      message: `Pesanan ${notReady.orderCode} belum lolos gerbang cetak (status: ${notReady.status}). Pastikan desain final dikunci dan DP 50% lunas.`,
    };
  }

  const cupSize = selected[0].cupSize;
  const inkColor = selected[0].inkColor;
  const mismatched = selected.find(
    (o) => o.cupSize !== cupSize || o.inkColor !== inkColor,
  );
  if (mismatched) {
    return {
      ok: false,
      code: "422_SPEC_MISMATCH",
      message: `Pesanan ${mismatched.orderCode} (${mismatched.cupSize}, ${mismatched.inkColor}) tidak seragam dengan ${cupSize} + ${inkColor}. Gabungkan hanya spesifikasi yang sama.`,
    };
  }

  const existingSameDay = state.productionBatches.filter(
    (b) => b.batchDate === input.batchDate,
  );
  const dailyChangeovers = existingSameDay.length;

  const seq = state.productionBatches.length + 1;
  const batchCode = `BATCH-${input.batchDate.replaceAll("-", "").slice(4)}-${String.fromCharCode(
    64 + ((seq - 1) % 26) + 1,
  )}`;
  const totalQty = selected.reduce((sum, o) => sum + o.qty, 0);

  const batch: ProductionBatch = {
    id: `bat-${Date.now()}`,
    batchCode,
    batchDate: input.batchDate,
    machineId: input.machineId,
    cupSize,
    inkColor,
    orderIds: selected.map((o) => o.id),
    totalQty,
    goodQty: 0,
    defectQty: 0,
    operatorName: "Agus Pratama",
    status: "QUEUED",
  };

  state.productionBatches.unshift(batch);
  for (const order of selected) {
    order.status = "IN_PRODUCTION";
    order.batchId = batch.id;
  }

  pushAudit(
    state,
    actor,
    "SCHEDULE_BATCH",
    "production_batches",
    batchCode,
    `${selected.length} order READY_TO_PRINT`,
    `${input.machineId}: ${cupSize} / ${inkColor} (${totalQty} pcs)`,
  );

  const warning =
    dailyChangeovers > 2
      ? `Peringatan Changeover: jumlah ganti setelan mesin tanggal ${input.batchDate} mencapai ${dailyChangeovers}x (melebihi batas 2x/shift). Pertimbangkan penggabungan batch berikutnya.`
      : undefined;

  return {
    ok: true,
    message: `${batchCode} dijadwalkan di ${input.machineId} (${selected.length} SPK, total ${totalQty.toLocaleString("id-ID")} pcs).`,
    warning,
    data: { batch, dailyChangeovers },
  };
}

export function recordScrapLogInState(
  state: StoreState,
  actor: ActorContext,
  input: { batchId: string; goodQty: number; defectQty: number },
): ActionResult {
  if (!["OWNER", "OPS_HEAD", "OPERATOR"].includes(actor.role)) {
    return {
      ok: false,
      code: "403_OPERATOR_ONLY",
      message: "Pencatatan hasil cetak hanya untuk Operator Mesin, Kepala Ops, atau Pemilik.",
    };
  }

  const batch = state.productionBatches.find((b) => b.id === input.batchId);
  if (!batch) {
    return { ok: false, code: "404_NOT_FOUND", message: "Batch tidak ditemukan." };
  }

  const before = `Jadi ${batch.goodQty}, Cacat ${batch.defectQty}`;
  batch.goodQty = input.goodQty;
  batch.defectQty = input.defectQty;
  batch.operatorName = actor.name;
  batch.status = "DONE";

  for (const orderId of batch.orderIds) {
    const order = state.orders.find((o) => o.id === orderId);
    if (order && order.status === "IN_PRODUCTION") {
      order.status = "PACKING";
    }
  }

  const total = input.goodQty + input.defectQty;
  const scrapPct = total > 0 ? (input.defectQty / total) * 100 : 0;

  pushAudit(
    state,
    actor,
    "RECORD_SCRAP_LOG",
    "production_batches",
    batch.batchCode,
    before,
    `Jadi ${input.goodQty}, Cacat ${input.defectQty} (${scrapPct.toFixed(1)}%)`,
  );

  return {
    ok: true,
    message: `Hasil cetak ${batch.batchCode} tersimpan (Cacat ${scrapPct.toFixed(1)}%). Pesanan diteruskan ke Jalur Gudang B2B.`,
    warning:
      scrapPct > 2
        ? `Tingkat cacat ${scrapPct.toFixed(1)}% melampaui target <= 2,0%. Periksa setelan sablon sebelum batch berikutnya.`
        : undefined,
  };
}
