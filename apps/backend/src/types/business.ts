export const DEFAULT_EXPENSE_CATEGORIES: { name: string; icon: string }[] = [
  { name: "Rent", icon: "🏠" },
  { name: "Utilities", icon: "⚡" },
  { name: "Salaries", icon: "👥" },
  { name: "Inventory", icon: "📦" },
  { name: "Transport", icon: "🚚" },
  { name: "Marketing", icon: "📢" },
  { name: "Repairs", icon: "🔧" },
  { name: "Food & Drinks", icon: "🍽️" },
  { name: "Miscellaneous", icon: "📌" },
];

export const PAYMENT_METHODS = ["cash", "pos", "transfer", "credit"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type DebtorStatus = "open" | "paid" | "partial";
export type StaffRole = "manager" | "cashier" | "viewer";
export type StaffStatus = "invited" | "active" | "revoked";

export interface BusinessProfile {
  id: string;
  owner_user_id: string;
  business_name: string;
  business_type: string | null;
  currency: string;
  created_at: string;
  updated_at: string;
}


export interface StaffMember {
  id: string;
  business_id: string;
  user_id: string | null;
  email: string;
  display_name: string | null;
  role: StaffRole;
  status: StaffStatus;
  invite_code: string;
  invited_by: string;
  accepted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StaffContext {
  business: BusinessProfile;
  membership: StaffMember | null;
  role: "owner" | StaffRole;
}

export interface SaleRecord {
  id: string;
  business_id: string;
  amount: number;
  item_or_service: string;
  payment_method: string;
  customer_name: string | null;
  staff_id: string | null;
  quantity: number;
  unit_price: number | null;
  sold_at: string;
  notes: string | null;
  created_by: string;
  created_at: string;
  client_id: string | null;
  sync_status: string;
  branch_id: string | null;
}

export interface ExpenseRecord {
  id: string;
  business_id: string;
  amount: number;
  category: string;
  payment_method: string;
  notes: string | null;
  staff_id: string | null;
  incurred_at: string;
  created_by: string;
  created_at: string;
  client_id: string | null;
  sync_status: string;
  branch_id: string | null;
}

export interface ExpenseCategory {
  id: string;
  business_id: string;
  name: string;
  icon: string;
}

export interface DebtorRecord {
  id: string;
  business_id: string;
  customer_name: string;
  phone: string | null;
  total_amount: number;
  amount_paid: number;
  balance: number;
  due_date: string | null;
  status: DebtorStatus;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface DebtorPayment {
  id: string;
  debtor_id: string;
  amount_paid: number;
  paid_at: string;
  note: string | null;
  created_by: string;
}

export type LedgerKind = "sale" | "expense";

export interface LedgerItem {
  kind: LedgerKind;
  id: string;
  amount: number;
  title: string;
  payment_method: string;
  occurred_at: string;
}

export interface DashboardSummary {
  todaySales: number;
  todayExpenses: number;
  estimatedProfit: number;
  salesCount: number;
  openDebtors: number;
  recentTransactions: LedgerItem[];
}

export type SaleWrite = {
  amount: number;
  item_or_service?: string;
  payment_method?: string;
  customer_name?: string | null;
  quantity?: number;
  unit_price?: number | null;
  sold_at?: string;
  notes?: string | null;
  client_id?: string | null;
  branch_id?: string | null;
};

export type ExpenseWrite = {
  amount: number;
  category?: string;
  payment_method?: string;
  notes?: string | null;
  incurred_at?: string;
  client_id?: string | null;
  branch_id?: string | null;
};

export type DebtorWrite = {
  customer_name: string;
  phone?: string | null;
  total_amount: number;
  amount_paid?: number;
  due_date?: string | null;
  notes?: string | null;
};

export type StockMovementType = "receive" | "sold" | "adjust" | "transfer";

export interface InventoryItem {
  id: string;
  business_id: string;
  name: string;
  category: string;
  unit: string;
  cost_price: number;
  selling_price: number;
  reorder_level: number;
  current_stock: number;
  branch_id: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  business_id: string;
  item_id: string;
  movement_type: StockMovementType;
  quantity: number;
  unit_cost: number | null;
  reference_type: string | null;
  reference_id: string | null;
  branch_from: string | null;
  branch_to: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface InventoryItemWrite {
  name: string;
  category?: string;
  unit?: string;
  cost_price?: number;
  selling_price?: number;
  reorder_level?: number;
  branch_id?: string | null;
}

export interface StockMovementWrite {
  item_id: string;
  movement_type: StockMovementType;
  quantity: number;
  unit_cost?: number | null;
  reference_type?: string | null;
  reference_id?: string | null;
  notes?: string | null;
}

export interface InventoryLowStockItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  current_stock: number;
  reorder_level: number;
  shortfall: number;
}

export interface Branch {
  id: string;
  business_id: string;
  name: string;
  location: string | null;
  phone: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface BranchWrite {
  name: string;
  location?: string | null;
  phone?: string | null;
  is_active?: boolean;
}

export interface StockTransferResult {
  item_id: string;
  branch_from_qty: number;
  branch_to_qty: number;
}

export type PurchaseOrderStatus = "pending" | "partial" | "delivered";

export interface Supplier {
  id: string;
  business_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  payment_terms: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface SupplierWrite {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  payment_terms?: string | null;
  is_active?: boolean;
}

export interface PoItem {
  id: string;
  po_id: string;
  item_id: string | null;
  item_name: string;
  quantity_ordered: number;
  quantity_received: number;
  unit_price: number;
  branch_id: string | null;
}

export interface PurchaseOrder {
  id: string;
  business_id: string;
  po_number: string;
  supplier_id: string | null;
  supplier_name: string | null;
  status: PurchaseOrderStatus;
  total_amount: number;
  ordered_at: string;
  expected_delivery: string | null;
  delivered_at: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  items: PoItem[];
}

export interface PurchaseOrderWrite {
  supplier_id?: string | null;
  expected_delivery?: string | null;
  notes?: string | null;
  items: Array<{
    item_name: string;
    quantity_ordered: number;
    unit_price: number;
    branch_id?: string | null;
  }>;
}

export type InvoiceStatus = "draft" | "sent" | "paid" | "partial";

export interface InvoiceItem {
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface Invoice {
  id: string;
  business_id: string;
  invoice_number: string;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  items: InvoiceItem[];
  total_amount: number;
  amount_paid: number;
  balance: number;
  status: InvoiceStatus;
  invoice_date: string;
  due_date: string | null;
  payment_terms: string | null;
  notes: string | null;
  sale_id: string | null;
  pdf_url: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface InvoiceWrite {
  customer_name: string;
  customer_email?: string | null;
  customer_phone?: string | null;
  items: InvoiceItem[];
  amount_paid?: number;
  status?: InvoiceStatus;
  invoice_date?: string | null;
  due_date?: string | null;
  payment_terms?: string | null;
  notes?: string | null;
  sale_id?: string | null;
}

export interface BranchComparisonRow {
  branch_id: string;
  branch_name: string;
  sales: number;
  expenses: number;
  profit: number;
  sales_count: number;
}
