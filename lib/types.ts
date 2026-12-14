export type UserRole =
  | "OWNER"
  | "OPS_HEAD"
  | "FINANCE_ADMIN"
  | "SALES_B2B"
  | "OPERATOR"
  | "WAREHOUSE";

export type WarehouseLane = "A_MARKETPLACE" | "B_B2B";

export interface StaffProfile {
  id: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  teamCount: number;
  summary: string;
  defaultRoute: string;
  allowedRoutes: string[];
  warehouseLane?: WarehouseLane;
}

export type ClientTier = "A" | "B" | "C";

export interface Client {
  id: string;
  name: string;
  contactName: string;
  whatsapp: string;
  tier: ClientTier;
  creditLimit: number;
  isBlocked: boolean;
  overdueAmount: number;
  overdueDays: number;
  promiseToPayDate: string | null;
  promiseNote: string | null;
  salesId: string;
  salesName: string;
}

export type OrderChannel = "B2B" | "MARKETPLACE";

export type OrderStatus =
  | "DRAFT"
  | "DESIGN_PENDING"
  | "WAITING_DP"
  | "READY_TO_PRINT"
  | "IN_PRODUCTION"
  | "PACKING"
  | "SHIPPED"
  | "COMPLETED";

export interface Order {
  id: string;
  orderCode: string;
  channel: OrderChannel;
  clientId: string | null;
  customerLabel: string;
  cupSize: string;
  inkColor: string;
  qty: number;
  totalAmount: number;
  dpAmount: number;
  dpPaidAt: string | null;
  status: OrderStatus;
  batchId: string | null;
  slaDeadline: string;
  warehouseLane: WarehouseLane;
  overrideSurcharge: number;
  createdAt: string;
}

export interface DesignApproval {
  id: string;
  orderId: string;
  orderCode: string;
  customerLabel: string;
  token: string;
  mockupUrl: string | null;
  cupSize: string;
  inkColor: string;
  printPosition: string;
  qty: number;
  revisionCount: number;
  maxFreeRevisions: number;
  revisionNote: string | null;
  approvedAt: string | null;
  clientSignature: string | null;
  isLocked: boolean;
  overrideSurchargeApplied: boolean;
}

export type BatchStatus = "QUEUED" | "PRINTING" | "DONE";

export interface ProductionBatch {
  id: string;
  batchCode: string;
  batchDate: string;
  machineId: string;
  cupSize: string;
  inkColor: string;
  orderIds: string[];
  totalQty: number;
  goodQty: number;
  defectQty: number;
  operatorName: string;
  status: BatchStatus;
}

export type InvoiceStatus = "UNPAID" | "PARTIAL" | "OVERDUE" | "PAID";

export interface Invoice {
  id: string;
  invoiceCode: string;
  orderId: string;
  orderCode: string;
  clientId: string;
  clientName: string;
  whatsapp: string;
  salesId: string;
  salesName: string;
  amount: number;
  dueDate: string;
  overdueDays: number;
  paidAmount: number;
  paidAt: string | null;
  status: InvoiceStatus;
}

export type CommissionStatus = "PENDING_PAYMENT" | "ELIGIBLE" | "DISBURSED";

export interface Commission {
  id: string;
  salesId: string;
  salesName: string;
  invoiceId: string;
  invoiceCode: string;
  clientName: string;
  invoiceAmount: number;
  amount: number;
  status: CommissionStatus;
  disbursedAt: string | null;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  stockQty: number;
  unit: string;
  unitCost: number;
  daysInWarehouse: number;
  isSlowMoving: boolean;
  promoActive: boolean;
  promoPrice: number | null;
}

export type PurchaseOrderStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface PurchaseOrder {
  id: string;
  poCode: string;
  supplierName: string;
  itemSummary: string;
  amount: number;
  requiresOwnerApproval: boolean;
  status: PurchaseOrderStatus;
  requestedBy: string;
  decidedBy: string | null;
  createdAt: string;
}

export type CashSource =
  | "AR_COLLECTION"
  | "B2B_DP"
  | "MARKETPLACE"
  | "STOCK_LIQUIDATION";

export interface CashEntry {
  id: string;
  source: CashSource;
  label: string;
  amount: number;
  recordedBy: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  beforeValue: string;
  afterValue: string;
  createdAt: string;
}

export interface StoreState {
  version: number;
  isSimulationData: boolean;
  baselineCash: number;
  cashTarget: number;
  rescueDayCurrent: number;
  rescueDayTotal: number;
  clients: Client[];
  orders: Order[];
  designApprovals: DesignApproval[];
  productionBatches: ProductionBatch[];
  invoices: Invoice[];
  commissions: Commission[];
  inventoryItems: InventoryItem[];
  purchaseOrders: PurchaseOrder[];
  cashEntries: CashEntry[];
  auditLogs: AuditLog[];
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  code?: string;
  message: string;
  warning?: string;
  data?: T;
}
