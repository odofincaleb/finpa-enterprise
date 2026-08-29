export interface DashboardSummary {
  todaySales: number;
  todayExpenses: number;
  estimatedProfit: number;
  salesCount: number;
  openDebtors: number;
  recentTransactions: Array<{ kind: "sale" | "expense"; id: string; amount: number; title: string; payment_method: string; occurred_at: string }>;
}

export interface Sale {
  id: string;
  amount: number;
  item_or_service: string;
  payment_method: string;
  customer_name: string | null;
  quantity: number;
  sold_at: string;
  branch_id: string | null;
}

export interface Expense {
  id: string;
  amount: number;
  category: string;
  payment_method: string;
  notes: string | null;
  incurred_at: string;
  branch_id: string | null;
}

export interface Debtor {
  id: string;
  customer_name: string;
  phone: string | null;
  total_amount: number;
  amount_paid: number;
  balance: number;
  status: string;
  due_date: string | null;
}

export interface Branch {
  id: string;
  name: string;
  location: string | null;
  phone?: string | null;
  is_active: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  current_stock: number;
  reorder_level: number;
  cost_price: number;
  selling_price: number;
  branch_id: string | null;
  is_active?: boolean;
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

export interface StaffMember {
  id: string;
  email: string;
  display_name: string | null;
  role: string;
  status: string;
  branch_id: string | null;
}

export interface DailyReport {
  date: string;
  sales: { total: number; count: number; byMethod: Record<string, number> };
  expenses: { total: number; count: number };
  profit: number;
  debtors: { open: number };
}

export interface WeeklyReport {
  startDate: string;
  endDate: string;
  totalSales: number;
  totalExpenses: number;
  totalProfit: number;
  bestDay: { date: string } | null;
  dailyBreakdown: Array<{ date: string; sales: number; expenses: number; profit: number }>;
}

export interface MonthlyReport {
  year: number;
  month: number;
  monthName: string;
  totalSales: number;
  totalExpenses: number;
  totalProfit: number;
  profitMargin: number;
  topSellingItems: Array<{ item: string; quantity: number; revenue: number }>;
  topExpenseCategories: Array<{ category: string; total: number; pct: number }>;
}

export type PurchaseOrderStatus = "pending" | "partial" | "delivered";

export interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  payment_terms: string | null;
  is_active: boolean;
}

export interface PoItem {
  id: string;
  item_name: string;
  quantity_ordered: number;
  quantity_received: number;
  unit_price: number;
  branch_id: string | null;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  supplier_id: string | null;
  supplier_name: string | null;
  status: PurchaseOrderStatus;
  total_amount: number;
  ordered_at: string;
  expected_delivery: string | null;
  delivered_at: string | null;
  notes: string | null;
  items: PoItem[];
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
  invoice_number: string;
  customer_name: string;
  customer_email: string | null;
  items: InvoiceItem[];
  total_amount: number;
  amount_paid: number;
  balance: number;
  status: InvoiceStatus;
  invoice_date: string;
  due_date: string | null;
  notes: string | null;
}

export interface BranchComparisonRow {
  branch_id: string;
  branch_name: string;
  sales: number;
  expenses: number;
  profit: number;
  sales_count: number;
}
