import { getPool } from "../lib/pg";
import { AppError } from "../lib/errors";
import {
  allowDemoPins,
  generateActivationCode,
  isDemoPinCode,
} from "../lib/securePin";
import type { Profile, SubscriptionPeriod } from "../types/transaction";
import {
  DEFAULT_EXPENSE_CATEGORIES,
  type Branch,
  type BranchComparisonRow,
  type BranchWrite,
  type BusinessProfile,
  type DashboardSummary,
  type DebtorPayment,
  type DebtorRecord,
  type DebtorStatus,
  type DebtorWrite,
  type ExpenseCategory,
  type ExpenseRecord,
  type ExpenseWrite,
  type InventoryItem,
  type InventoryItemWrite,
  type InventoryLowStockItem,
  type Invoice,
  type InvoiceItem,
  type InvoiceStatus,
  type InvoiceWrite,
  type LedgerItem,
  type PoItem,
  type PurchaseOrder,
  type PurchaseOrderStatus,
  type PurchaseOrderWrite,
  type StaffContext,
  type StaffMember,
  type StaffRole,
  type SaleRecord,
  type SaleWrite,
  type StockMovement,
  type StockMovementType,
  type StockMovementWrite,
  type StockTransferResult,
  type Supplier,
  type SupplierWrite,
} from "../types/business";
import type { AdminPin, PinSale } from "../types/pins";

function iso(v: unknown, fallback?: string): string {
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "string" && v) return v;
  return fallback ?? new Date().toISOString();
}

function isoOrNull(v: unknown): string | null {
  if (v == null) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "string" && v) return v;
  return null;
}

function num(v: unknown): number {
  return Number(v ?? 0);
}

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    email: String(row.email ?? ""),
    preferred_currency: (row.preferred_currency as Profile["preferred_currency"]) || "NGN",
    subscription_period: (row.subscription_period as SubscriptionPeriod | null) ?? null,
    subscription_expires_at: isoOrNull(row.subscription_expires_at),
    activated_at: isoOrNull(row.activated_at),
    created_at: iso(row.created_at),
    tier: (row.tier as Profile["tier"]) ?? "business",
  };
}

function mapBusiness(row: Record<string, unknown>): BusinessProfile {
  return {
    id: String(row.id),
    owner_user_id: String(row.owner_user_id),
    business_name: String(row.business_name),
    business_type: row.business_type != null ? String(row.business_type) : null,
    currency: String(row.currency ?? "NGN"),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
  };
}

function mapStaff(row: Record<string, unknown>): StaffMember {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    user_id: row.user_id != null ? String(row.user_id) : null,
    email: String(row.email ?? ""),
    display_name: row.display_name != null ? String(row.display_name) : null,
    role: (row.role as StaffRole) || "cashier",
    status: (row.status as StaffMember["status"]) || "invited",
    invite_code: String(row.invite_code ?? ""),
    invited_by: String(row.invited_by ?? ""),
    accepted_at: isoOrNull(row.accepted_at),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
  };
}

function makeInviteCode() {
  return `STAFF-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function mapSale(row: Record<string, unknown>): SaleRecord {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    amount: num(row.amount),
    item_or_service: String(row.item_or_service ?? ""),
    payment_method: String(row.payment_method ?? "cash"),
    customer_name: row.customer_name != null ? String(row.customer_name) : null,
    staff_id: row.staff_id != null ? String(row.staff_id) : null,
    quantity: Number(row.quantity ?? 1),
    unit_price: row.unit_price != null ? num(row.unit_price) : null,
    sold_at: iso(row.sold_at),
    notes: row.notes != null ? String(row.notes) : null,
    created_by: String(row.created_by),
    created_at: iso(row.created_at),
    client_id: row.client_id != null ? String(row.client_id) : null,
    sync_status: String(row.sync_status ?? "synced"),
    branch_id: row.branch_id != null ? String(row.branch_id) : null,
  };
}

function mapExpense(row: Record<string, unknown>): ExpenseRecord {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    amount: num(row.amount),
    category: String(row.category ?? "general"),
    payment_method: String(row.payment_method ?? "cash"),
    notes: row.notes != null ? String(row.notes) : null,
    staff_id: row.staff_id != null ? String(row.staff_id) : null,
    incurred_at: iso(row.incurred_at),
    created_by: String(row.created_by),
    created_at: iso(row.created_at),
    client_id: row.client_id != null ? String(row.client_id) : null,
    sync_status: String(row.sync_status ?? "synced"),
    branch_id: row.branch_id != null ? String(row.branch_id) : null,
  };
}

function mapDebtor(row: Record<string, unknown>): DebtorRecord {
  const total = num(row.total_amount);
  const paid = num(row.amount_paid);
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    customer_name: String(row.customer_name),
    phone: row.phone != null ? String(row.phone) : null,
    total_amount: total,
    amount_paid: paid,
    balance: row.balance != null ? num(row.balance) : total - paid,
    due_date: row.due_date != null ? String(row.due_date).slice(0, 10) : null,
    status: (row.status as DebtorStatus) || "open",
    notes: row.notes != null ? String(row.notes) : null,
    created_by: String(row.created_by),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
  };
}

function mapPayment(row: Record<string, unknown>): DebtorPayment {
  return {
    id: String(row.id),
    debtor_id: String(row.debtor_id),
    amount_paid: num(row.amount_paid),
    paid_at: iso(row.paid_at),
    note: row.note != null ? String(row.note) : null,
    created_by: String(row.created_by),
  };
}

function mapPin(row: Record<string, unknown>, sale?: Record<string, unknown> | null): AdminPin {
  return {
    code: String(row.code),
    period: row.period as SubscriptionPeriod,
    duration_days: Number(row.duration_days),
    redeemed_by: row.redeemed_by != null ? String(row.redeemed_by) : null,
    redeemed_at: isoOrNull(row.redeemed_at),
    expires_at: isoOrNull(row.expires_at),
    notes: String(row.notes ?? ""),
    created_at: iso(row.created_at),
    source: ((sale?.source as "paystack" | undefined) ?? "admin") as "admin" | "paystack",
    buyer_email: sale?.buyer_email != null ? String(sale.buyer_email) : null,
    buyer_name: sale?.buyer_name != null ? String(sale.buyer_name) : null,
    buyer_phone: sale?.buyer_phone != null ? String(sale.buyer_phone) : null,
    amount_paid: sale?.amount_paid != null ? Number(sale.amount_paid) : null,
    currency: (sale?.currency as "NGN" | "USD" | null) ?? null,
    paystack_reference: sale?.paystack_reference != null ? String(sale.paystack_reference) : null,
    paystack_status: sale?.paystack_status != null ? String(sale.paystack_status) : null,
    sold_at: sale?.sold_at != null ? iso(sale.sold_at) : null,
    email_status: (sale?.email_status as "pending" | "sent" | "failed" | null) ?? null,
  };
}

function mapPinSale(row: Record<string, unknown>): PinSale {
  return {
    id: String(row.id),
    pin_code: String(row.pin_code),
    plan_id: String(row.plan_id),
    period: row.period as SubscriptionPeriod,
    duration_days: Number(row.duration_days),
    buyer_email: String(row.buyer_email),
    buyer_name: String(row.buyer_name ?? ""),
    buyer_phone: String(row.buyer_phone ?? ""),
    currency: row.currency as "NGN" | "USD",
    amount_paid: Number(row.amount_paid),
    paystack_reference: String(row.paystack_reference),
    paystack_status: String(row.paystack_status),
    source: "paystack",
    sold_at: iso(row.sold_at),
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    email_status: (row.email_status as "pending" | "sent" | "failed") ?? "pending",
  };
}

export async function pgGetProfile(userId: string, email: string): Promise<Profile> {
  const pool = getPool();
  const existing = await pool.query(`SELECT * FROM profiles WHERE id = $1`, [userId]);
  if (existing.rows[0]) return mapProfile(existing.rows[0]);
  const created = await pool.query(
    `INSERT INTO profiles (id, email, preferred_currency)
     VALUES ($1, $2, 'NGN')
     ON CONFLICT (id) DO UPDATE SET email = COALESCE(EXCLUDED.email, profiles.email)
     RETURNING *`,
    [userId, email],
  );
  return mapProfile(created.rows[0]);
}

export async function pgUpdateProfile(
  userId: string,
  patch: Partial<Pick<Profile, "preferred_currency" | "email">>,
): Promise<Profile> {
  const pool = getPool();
  const created = await pgGetProfile(userId, patch.email ?? "");
  const nextEmail = patch.email ?? created.email;
  const nextCurrency = patch.preferred_currency ?? created.preferred_currency;
  const { rows } = await pool.query(
    `UPDATE profiles SET email = $2, preferred_currency = $3 WHERE id = $1 RETURNING *`,
    [userId, nextEmail, nextCurrency],
  );
  if (!rows[0]) throw new AppError(500, "INTERNAL", "Update failed");
  return mapProfile(rows[0]);
}

export async function pgGeneratePins(
  period: SubscriptionPeriod,
  count: number,
  notes = "",
): Promise<AdminPin[]> {
  const pool = getPool();
  const duration_days = period === "annual" ? 365 : 30;
  const label = notes.trim();
  const out: AdminPin[] = [];
  for (let i = 0; i < count; i++) {
    const code = generateActivationCode();
    const { rows } = await pool.query(
      `INSERT INTO activation_pins (code, period, duration_days, notes)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [code, period, duration_days, label],
    );
    out.push(mapPin(rows[0]));
  }
  return out;
}

export async function pgListPins(
  status: "unused" | "redeemed" | "all" = "all",
  limit = 100,
  search = "",
  period: "monthly" | "annual" | "all" = "all",
): Promise<AdminPin[]> {
  const pool = getPool();
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (status === "unused") clauses.push("p.redeemed_by IS NULL");
  if (status === "redeemed") clauses.push("p.redeemed_by IS NOT NULL");
  if (period === "monthly" || period === "annual") {
    params.push(period);
    clauses.push(`p.period = $${params.length}`);
  }
  const needle = search.trim().replace(/[%_]/g, "");
  if (needle) {
    params.push(`%${needle}%`);
    clauses.push(`(p.code ILIKE $${params.length} OR p.notes ILIKE $${params.length})`);
  }
  params.push(Math.min(Math.max(limit, 1), 200));
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const { rows } = await pool.query(
    `SELECT p.*, row_to_json(s) AS sale
     FROM activation_pins p
     LEFT JOIN pin_sales s ON s.pin_code = p.code
     ${where}
     ORDER BY p.created_at DESC
     LIMIT $${params.length}`,
    params,
  );
  return rows.map((r) => mapPin(r, r.sale as Record<string, unknown> | null));
}

export async function pgGetPin(code: string): Promise<AdminPin | null> {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT p.*, row_to_json(s) AS sale
     FROM activation_pins p
     LEFT JOIN pin_sales s ON s.pin_code = p.code
     WHERE p.code = $1`,
    [code.trim().toUpperCase()],
  );
  if (!rows[0]) return null;
  return mapPin(rows[0], rows[0].sale as Record<string, unknown> | null);
}

export async function pgGetPinSaleByReference(reference: string): Promise<PinSale | null> {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM pin_sales WHERE paystack_reference = $1`,
    [reference.trim()],
  );
  return rows[0] ? mapPinSale(rows[0]) : null;
}

export async function pgCreatePinSale(input: Omit<PinSale, "id" | "pin_code">): Promise<PinSale> {
  const existing = await pgGetPinSaleByReference(input.paystack_reference);
  if (existing) return existing;
  const pool = getPool();
  const client = await pool.connect();
  const tier = input.tier ?? "business";
  const code = generateActivationCode(tier);
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO activation_pins (code, period, duration_days, notes, tier)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        code,
        input.period,
        input.duration_days,
        `Paystack sale ${input.paystack_reference} ${input.buyer_email}`.trim(),
        tier,
      ],
    );
    const { rows } = await client.query(
      `INSERT INTO pin_sales (
         pin_code, plan_id, period, duration_days, buyer_email, buyer_name, buyer_phone,
         currency, amount_paid, paystack_reference, paystack_status, source, sold_at, metadata, email_status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'paystack',$12,$13,$14)
       RETURNING *`,
      [
        code,
        input.plan_id,
        input.period,
        input.duration_days,
        input.buyer_email,
        input.buyer_name,
        input.buyer_phone,
        input.currency,
        input.amount_paid,
        input.paystack_reference,
        input.paystack_status,
        input.sold_at,
        JSON.stringify(input.metadata ?? {}),
        input.email_status,
      ],
    );
    await client.query("COMMIT");
    return mapPinSale(rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    const duplicate = await pgGetPinSaleByReference(input.paystack_reference);
    if (duplicate) return duplicate;
    throw err;
  } finally {
    client.release();
  }
}

export async function pgUpdatePinSaleEmailStatus(
  reference: string,
  email_status: "pending" | "sent" | "failed",
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE pin_sales SET email_status = $2 WHERE paystack_reference = $1`,
    [reference.trim(), email_status],
  );
}

export async function pgUpdatePin(
  code: string,
  patch: {
    period?: SubscriptionPeriod;
    duration_days?: number;
    expires_at?: string | null;
    notes?: string;
  },
): Promise<AdminPin> {
  const existing = await pgGetPin(code);
  if (!existing) throw new AppError(404, "NOT_FOUND", "PIN not found");
  if (existing.redeemed_by) {
    throw new AppError(400, "PIN_REDEEMED", "Cannot edit a redeemed PIN");
  }
  const period = patch.period ?? existing.period;
  const duration =
    patch.duration_days ??
    (patch.period ? (patch.period === "annual" ? 365 : 30) : existing.duration_days);
  const expires = patch.expires_at !== undefined ? patch.expires_at : existing.expires_at;
  const notes = patch.notes !== undefined ? patch.notes : existing.notes;
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE activation_pins
     SET period = $2, duration_days = $3, expires_at = $4, notes = $5
     WHERE code = $1 AND redeemed_by IS NULL
     RETURNING *`,
    [code.trim().toUpperCase(), period, duration, expires, notes],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "PIN not found or already redeemed");
  return mapPin(rows[0]);
}

export async function pgDeletePin(code: string): Promise<void> {
  const existing = await pgGetPin(code);
  if (!existing) throw new AppError(404, "NOT_FOUND", "PIN not found");
  if (existing.redeemed_by) {
    throw new AppError(400, "PIN_REDEEMED", "Cannot delete a redeemed PIN");
  }
  const pool = getPool();
  await pool.query(
    `DELETE FROM activation_pins WHERE code = $1 AND redeemed_by IS NULL`,
    [code.trim().toUpperCase()],
  );
}

export async function pgRedeemPin(userId: string, code: string): Promise<Profile> {
  const normalized = code.trim().toUpperCase();
  if (isDemoPinCode(normalized) && !allowDemoPins()) {
    throw new AppError(400, "PIN_INVALID", "Invalid or already used PIN");
  }
  const pool = getPool();
  try {
    const { rows } = await pool.query(
      `SELECT * FROM redeem_activation_pin($1, $2::uuid, $3)`,
      [normalized, userId, allowDemoPins()],
    );
    if (!rows[0]) throw new AppError(400, "PIN_INVALID", "Invalid or already used PIN");
    return mapProfile(rows[0]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("PIN_INVALID")) {
      throw new AppError(400, "PIN_INVALID", "Invalid or already used PIN");
    }
    throw err;
  }
}

export async function pgGetBusinessForOwner(userId: string): Promise<BusinessProfile | null> {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM business_profiles WHERE owner_user_id = $1 LIMIT 1`,
    [userId],
  );
  return rows[0] ? mapBusiness(rows[0]) : null;
}

export async function pgGetStaffContext(userId: string): Promise<StaffContext | null> {
  const owner = await pgGetBusinessForOwner(userId);
  if (owner) return { business: owner, membership: null, role: "owner" };
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT s.*, b.owner_user_id, b.business_name, b.business_type, b.currency, b.created_at AS business_created_at, b.updated_at AS business_updated_at
     FROM business_staff s
     JOIN business_profiles b ON b.id = s.business_id
     WHERE s.user_id = $1 AND s.status = 'active'
     ORDER BY s.accepted_at DESC NULLS LAST, s.created_at DESC
     LIMIT 1`,
    [userId],
  );
  if (!rows[0]) return null;
  const row = rows[0];
  const business = mapBusiness({
    id: row.business_id,
    owner_user_id: row.owner_user_id,
    business_name: row.business_name,
    business_type: row.business_type,
    currency: row.currency,
    created_at: row.business_created_at,
    updated_at: row.business_updated_at,
  });
  const membership = mapStaff(row);
  return { business, membership, role: membership.role };
}

export async function pgGetBusinessForUser(userId: string): Promise<BusinessProfile | null> {
  const ctx = await pgGetStaffContext(userId);
  return ctx?.business ?? null;
}

export async function pgRequireOwnedBusiness(userId: string): Promise<BusinessProfile> {
  const biz = await pgGetBusinessForOwner(userId);
  if (!biz) {
    throw new AppError(404, "NOT_FOUND", "Create a business profile first");
  }
  return biz;
}

export async function pgRequireBusiness(userId: string): Promise<BusinessProfile> {
  const biz = await pgGetBusinessForUser(userId);
  if (!biz) {
    throw new AppError(404, "NOT_FOUND", "Create a business profile or accept a staff invite first");
  }
  return biz;
}

async function seedCategories(businessId: string) {
  const pool = getPool();
  for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
    await pool.query(
      `INSERT INTO expense_categories (business_id, name, icon)
       VALUES ($1, $2, $3)
       ON CONFLICT (business_id, name) DO NOTHING`,
      [businessId, cat.name, cat.icon],
    );
  }
}

export async function pgCreateBusiness(
  userId: string,
  input: { business_name: string; business_type?: string | null; currency?: string },
): Promise<BusinessProfile> {
  const existing = await pgGetBusinessForOwner(userId);
  if (existing) return existing;
  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO business_profiles (owner_user_id, business_name, business_type, currency)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [userId, input.business_name.trim(), input.business_type ?? null, input.currency || "NGN"],
  );
  const biz = mapBusiness(rows[0]);
  await seedCategories(biz.id);
  await pool.query(
    `UPDATE profiles SET business_name = $2 WHERE id = $1`,
    [userId, biz.business_name],
  );
  return biz;
}

export async function pgUpdateBusiness(
  userId: string,
  patch: { business_name?: string; business_type?: string | null; currency?: string },
): Promise<BusinessProfile> {
  const biz = await pgRequireOwnedBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE business_profiles
     SET business_name = $2, business_type = $3, currency = $4, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [
      biz.id,
      patch.business_name?.trim() || biz.business_name,
      patch.business_type !== undefined ? patch.business_type : biz.business_type,
      patch.currency || biz.currency,
    ],
  );
  return mapBusiness(rows[0]);
}

export async function pgCreateSale(userId: string, input: SaleWrite): Promise<SaleRecord> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO sale_transactions (
       business_id, amount, item_or_service, payment_method, customer_name,
       quantity, unit_price, sold_at, notes, created_by, client_id, sync_status, branch_id
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::timestamptz, now()),$9,$10,$11,'synced',$12)
     RETURNING *`,
    [
      biz.id,
      input.amount,
      input.item_or_service ?? "",
      input.payment_method || "cash",
      input.customer_name ?? null,
      input.quantity ?? 1,
      input.unit_price ?? null,
      input.sold_at ?? null,
      input.notes ?? null,
      userId,
      input.client_id ?? null,
      input.branch_id ?? null,
    ],
  );
  const sale = mapSale(rows[0]);

  // FINPA Enterprise M1: auto-deduct inventory when a sale records a matching item.
  // Only when the item_or_service exactly matches an inventory item name (case-insensitive)
  // so generic free-text sales ("Sale") never touch stock.
  const itemName = (input.item_or_service ?? "").trim();
  if (itemName) {
    try {
      const { rows: invRows } = await pool.query(
        `SELECT id, name, current_stock FROM inventory_items
         WHERE business_id = $1 AND lower(name) = lower($2) AND is_active = TRUE
           AND COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'::uuid) =
               COALESCE($3, '00000000-0000-0000-0000-000000000000'::uuid)
         LIMIT 1`,
        [biz.id, itemName, input.branch_id ?? null],
      );
      if (invRows[0]) {
        const qty = input.quantity ?? 1;
        await pool.query(
          `SELECT apply_stock_movement($1,$2,'sold',$3,NULL,'sale',$4,$5,$6)`,
          [biz.id, invRows[0].id, qty, sale.id, input.notes ?? null, userId],
        );
      }
    } catch (invErr) {
      // Inventory deduction must never break the sale itself.
      console.error("Inventory auto-deduct failed for sale", sale.id, invErr);
    }
  }

  return sale;
}

export async function pgListSales(
  userId: string,
  opts: { from?: string; to?: string; limit?: number; offset?: number; branch_id?: string } = {},
): Promise<SaleRecord[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const params: unknown[] = [biz.id];
  const clauses = ["business_id = $1"];
  if (opts.from) {
    params.push(opts.from);
    clauses.push(`sold_at >= $${params.length}`);
  }
  if (opts.to) {
    params.push(opts.to);
    clauses.push(`sold_at <= $${params.length}`);
  }
  if (opts.branch_id) {
    params.push(opts.branch_id);
    clauses.push(`branch_id = $${params.length}`);
  }
  params.push(Math.min(Math.max(opts.limit ?? 100, 1), 200));
  params.push(Math.max(opts.offset ?? 0, 0));
  const { rows } = await pool.query(
    `SELECT * FROM sale_transactions
    WHERE ${clauses.join(" AND ")}
    ORDER BY sold_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return rows.map(mapSale);
}

export async function pgGetSale(userId: string, id: string): Promise<SaleRecord> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM sale_transactions WHERE id = $1 AND business_id = $2`,
    [id, biz.id],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Sale not found");
  return mapSale(rows[0]);
}

export async function pgUpdateSale(
  userId: string,
  id: string,
  patch: Partial<SaleWrite>,
): Promise<SaleRecord> {
  const current = await pgGetSale(userId, id);
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE sale_transactions SET
       amount = $3, item_or_service = $4, payment_method = $5, customer_name = $6,
       quantity = $7, unit_price = $8, sold_at = COALESCE($9::timestamptz, sold_at), notes = $10
     WHERE id = $1 AND business_id = $2
     RETURNING *`,
    [
      id,
      current.business_id,
      patch.amount ?? current.amount,
      patch.item_or_service ?? current.item_or_service,
      patch.payment_method ?? current.payment_method,
      patch.customer_name !== undefined ? patch.customer_name : current.customer_name,
      patch.quantity ?? current.quantity,
      patch.unit_price !== undefined ? patch.unit_price : current.unit_price,
      patch.sold_at ?? null,
      patch.notes !== undefined ? patch.notes : current.notes,
    ],
  );
  return mapSale(rows[0]);
}

export async function pgDeleteSale(userId: string, id: string): Promise<void> {
  const current = await pgGetSale(userId, id);
  const pool = getPool();
  await pool.query(`DELETE FROM sale_transactions WHERE id = $1 AND business_id = $2`, [
    id,
    current.business_id,
  ]);
}

export async function pgCreateExpense(userId: string, input: ExpenseWrite): Promise<ExpenseRecord> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO expense_transactions (
       business_id, amount, category, payment_method, notes, incurred_at, created_by, client_id, sync_status, branch_id
    ) VALUES ($1,$2,$3,$4,$5,COALESCE($6::timestamptz, now()),$7,$8,'synced',$9)
     RETURNING *`,
    [
      biz.id,
      input.amount,
      input.category || "general",
      input.payment_method || "cash",
      input.notes ?? null,
      input.incurred_at ?? null,
      userId,
      input.client_id ?? null,
      input.branch_id ?? null,
    ],
  );
  return mapExpense(rows[0]);
}

export async function pgListExpenses(
  userId: string,
  opts: { from?: string; to?: string; category?: string; limit?: number; branch_id?: string } = {},
): Promise<ExpenseRecord[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const params: unknown[] = [biz.id];
  const clauses = ["business_id = $1"];
  if (opts.from) {
    params.push(opts.from);
    clauses.push(`incurred_at >= $${params.length}`);
  }
  if (opts.to) {
    params.push(opts.to);
    clauses.push(`incurred_at <= $${params.length}`);
  }
  if (opts.category) {
    params.push(opts.category);
    clauses.push(`category = $${params.length}`);
  }
  if (opts.branch_id) {
    params.push(opts.branch_id);
    clauses.push(`branch_id = $${params.length}`);
  }
  params.push(Math.min(Math.max(opts.limit ?? 100, 1), 200));
  const { rows } = await pool.query(
    `SELECT * FROM expense_transactions
    WHERE ${clauses.join(" AND ")}
    ORDER BY incurred_at DESC
    LIMIT $${params.length}`,
    params,
  );
  return rows.map(mapExpense);
}

export async function pgGetExpense(userId: string, id: string): Promise<ExpenseRecord> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM expense_transactions WHERE id = $1 AND business_id = $2`,
    [id, biz.id],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Expense not found");
  return mapExpense(rows[0]);
}

export async function pgUpdateExpense(
  userId: string,
  id: string,
  patch: Partial<ExpenseWrite>,
): Promise<ExpenseRecord> {
  const current = await pgGetExpense(userId, id);
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE expense_transactions SET
       amount = $3, category = $4, payment_method = $5, notes = $6,
       incurred_at = COALESCE($7::timestamptz, incurred_at)
     WHERE id = $1 AND business_id = $2
     RETURNING *`,
    [
      id,
      current.business_id,
      patch.amount ?? current.amount,
      patch.category ?? current.category,
      patch.payment_method ?? current.payment_method,
      patch.notes !== undefined ? patch.notes : current.notes,
      patch.incurred_at ?? null,
    ],
  );
  return mapExpense(rows[0]);
}

export async function pgDeleteExpense(userId: string, id: string): Promise<void> {
  const current = await pgGetExpense(userId, id);
  const pool = getPool();
  await pool.query(`DELETE FROM expense_transactions WHERE id = $1 AND business_id = $2`, [
    id,
    current.business_id,
  ]);
}

export async function pgListExpenseCategories(userId: string): Promise<ExpenseCategory[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM expense_categories WHERE business_id = $1 ORDER BY name`,
    [biz.id],
  );
  return rows.map((r) => ({
    id: String(r.id),
    business_id: String(r.business_id),
    name: String(r.name),
    icon: String(r.icon ?? "📦"),
  }));
}

export async function pgCreateDebtor(userId: string, input: DebtorWrite): Promise<DebtorRecord> {
  const biz = await pgRequireBusiness(userId);
  const paid = input.amount_paid ?? 0;
  const status: DebtorStatus =
    paid <= 0 ? "open" : paid >= input.total_amount ? "paid" : "partial";
  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO debtors (
       business_id, customer_name, phone, total_amount, amount_paid, due_date, status, notes, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING *`,
    [
      biz.id,
      input.customer_name.trim(),
      input.phone ?? null,
      input.total_amount,
      paid,
      input.due_date ?? null,
      status,
      input.notes ?? null,
      userId,
    ],
  );
  return mapDebtor(rows[0]);
}

export async function pgListDebtors(
  userId: string,
  status?: "open" | "paid" | "all",
): Promise<DebtorRecord[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const params: unknown[] = [biz.id];
  let extra = "";
  if (status && status !== "all") {
    params.push(status);
    extra = ` AND status = $2`;
  }
  const { rows } = await pool.query(
    `SELECT * FROM debtors WHERE business_id = $1${extra} ORDER BY created_at DESC`,
    params,
  );
  return rows.map(mapDebtor);
}

export async function pgGetDebtor(userId: string, id: string): Promise<DebtorRecord> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM debtors WHERE id = $1 AND business_id = $2`,
    [id, biz.id],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Debtor not found");
  return mapDebtor(rows[0]);
}

export async function pgListDebtorPayments(debtorId: string): Promise<DebtorPayment[]> {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM debtor_payments WHERE debtor_id = $1 ORDER BY paid_at DESC`,
    [debtorId],
  );
  return rows.map(mapPayment);
}

export async function pgUpdateDebtor(
  userId: string,
  id: string,
  patch: Partial<DebtorWrite> & { status?: DebtorStatus },
): Promise<DebtorRecord> {
  const current = await pgGetDebtor(userId, id);
  const total = patch.total_amount ?? current.total_amount;
  const paid = patch.amount_paid ?? current.amount_paid;
  const status =
    patch.status ??
    (paid <= 0 ? "open" : paid >= total ? "paid" : "partial");
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE debtors SET
       customer_name = $3, phone = $4, total_amount = $5, amount_paid = $6,
       due_date = $7, status = $8, notes = $9, updated_at = now()
     WHERE id = $1 AND business_id = $2
     RETURNING *`,
    [
      id,
      current.business_id,
      patch.customer_name ?? current.customer_name,
      patch.phone !== undefined ? patch.phone : current.phone,
      total,
      paid,
      patch.due_date !== undefined ? patch.due_date : current.due_date,
      status,
      patch.notes !== undefined ? patch.notes : current.notes,
    ],
  );
  return mapDebtor(rows[0]);
}

export async function pgAddDebtorPayment(
  userId: string,
  id: string,
  amount: number,
  note?: string | null,
): Promise<{ debtor: DebtorRecord; payment: DebtorPayment }> {
  const current = await pgGetDebtor(userId, id);
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const pay = await client.query(
      `INSERT INTO debtor_payments (debtor_id, amount_paid, note, created_by)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [id, amount, note ?? null, userId],
    );
    const nextPaid = current.amount_paid + amount;
    const status: DebtorStatus =
      nextPaid <= 0 ? "open" : nextPaid >= current.total_amount ? "paid" : "partial";
    const updated = await client.query(
      `UPDATE debtors SET amount_paid = $2, status = $3, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [id, nextPaid, status],
    );
    await client.query("COMMIT");
    return { debtor: mapDebtor(updated.rows[0]), payment: mapPayment(pay.rows[0]) };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function pgDeleteDebtor(userId: string, id: string): Promise<void> {
  const current = await pgGetDebtor(userId, id);
  const pool = getPool();
  await pool.query(`DELETE FROM debtors WHERE id = $1 AND business_id = $2`, [
    id,
    current.business_id,
  ]);
}

function startOfTodayUtc() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export async function pgDashboard(
  userId: string,
  range: "today" | "weekly" | "monthly",
): Promise<DashboardSummary> {
  const biz = await pgRequireBusiness(userId).catch(() => null);
  if (!biz) {
    return {
      todaySales: 0,
      todayExpenses: 0,
      estimatedProfit: 0,
      salesCount: 0,
      openDebtors: 0,
      recentTransactions: [],
    };
  }
  const from =
    range === "today" ? startOfTodayUtc() : range === "weekly" ? daysAgoIso(7) : daysAgoIso(30);
  const pool = getPool();
  const salesAgg = await pool.query(
    `SELECT COALESCE(SUM(amount),0) AS total, COUNT(*)::int AS count
     FROM sale_transactions WHERE business_id = $1 AND sold_at >= $2`,
    [biz.id, from],
  );
  const expAgg = await pool.query(
    `SELECT COALESCE(SUM(amount),0) AS total
     FROM expense_transactions WHERE business_id = $1 AND incurred_at >= $2`,
    [biz.id, from],
  );
  const debtors = await pool.query(
    `SELECT COUNT(*)::int AS count FROM debtors WHERE business_id = $1 AND status <> 'paid'`,
    [biz.id],
  );
  const recentSales = await pool.query(
    `SELECT id, amount, item_or_service AS title, payment_method, sold_at AS occurred_at
     FROM sale_transactions WHERE business_id = $1 ORDER BY sold_at DESC LIMIT 8`,
    [biz.id],
  );
  const recentExp = await pool.query(
    `SELECT id, amount, category AS title, payment_method, incurred_at AS occurred_at
     FROM expense_transactions WHERE business_id = $1 ORDER BY incurred_at DESC LIMIT 8`,
    [biz.id],
  );
  const recent: LedgerItem[] = [
    ...recentSales.rows.map((r) => ({
      kind: "sale" as const,
      id: String(r.id),
      amount: num(r.amount),
      title: String(r.title ?? "Sale"),
      payment_method: String(r.payment_method ?? "cash"),
      occurred_at: iso(r.occurred_at),
    })),
    ...recentExp.rows.map((r) => ({
      kind: "expense" as const,
      id: String(r.id),
      amount: num(r.amount),
      title: String(r.title ?? "Expense"),
      payment_method: String(r.payment_method ?? "cash"),
      occurred_at: iso(r.occurred_at),
    })),
  ]
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
    .slice(0, 10);

  const todaySales = num(salesAgg.rows[0]?.total);
  const todayExpenses = num(expAgg.rows[0]?.total);
  return {
    todaySales,
    todayExpenses,
    estimatedProfit: todaySales - todayExpenses,
    salesCount: Number(salesAgg.rows[0]?.count ?? 0),
    openDebtors: Number(debtors.rows[0]?.count ?? 0),
    recentTransactions: recent,
  };
}

export async function pgLoadReportData(userId: string): Promise<{
  sales: SaleRecord[];
  expenses: ExpenseRecord[];
  debtors: DebtorRecord[];
  payments: DebtorPayment[];
}> {
  const biz = await pgRequireBusiness(userId).catch(() => null);
  if (!biz) return { sales: [], expenses: [], debtors: [], payments: [] };
  const pool = getPool();
  const [saleRes, expRes, debtorRes, payRes] = await Promise.all([
    pool.query(`SELECT * FROM sale_transactions WHERE business_id = $1`, [biz.id]),
    pool.query(`SELECT * FROM expense_transactions WHERE business_id = $1`, [biz.id]),
    pool.query(`SELECT * FROM debtors WHERE business_id = $1`, [biz.id]),
    pool.query(
      `SELECT p.* FROM debtor_payments p
       JOIN debtors d ON d.id = p.debtor_id
       WHERE d.business_id = $1`,
      [biz.id],
    ),
  ]);
  return {
    sales: saleRes.rows.map(mapSale),
    expenses: expRes.rows.map(mapExpense),
    debtors: debtorRes.rows.map(mapDebtor),
    payments: payRes.rows.map(mapPayment),
  };
}


export async function pgCreateStaffInvite(
  ownerUserId: string,
  input: { email: string; display_name?: string | null; role: StaffRole },
): Promise<StaffMember> {
  const biz = await pgRequireOwnedBusiness(ownerUserId);
  const pool = getPool();
  const email = input.email.trim().toLowerCase();
  const code = makeInviteCode();
  const { rows } = await pool.query(
    `INSERT INTO business_staff (business_id, email, display_name, role, status, invite_code, invited_by)
     VALUES ($1,$2,$3,$4,'invited',$5,$6)
     ON CONFLICT (business_id, lower(email))
     DO UPDATE SET display_name = EXCLUDED.display_name,
                   role = EXCLUDED.role,
                   status = 'invited',
                   invite_code = EXCLUDED.invite_code,
                   invited_by = EXCLUDED.invited_by,
                   user_id = NULL,
                   accepted_at = NULL,
                   updated_at = now()
     RETURNING *`,
    [biz.id, email, input.display_name?.trim() || null, input.role, code, ownerUserId],
  );
  return mapStaff(rows[0]);
}

export async function pgListStaff(ownerUserId: string): Promise<StaffMember[]> {
  const biz = await pgRequireOwnedBusiness(ownerUserId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM business_staff WHERE business_id = $1 ORDER BY created_at DESC`,
    [biz.id],
  );
  return rows.map(mapStaff);
}

export async function pgAcceptStaffInvite(userId: string, email: string, code: string): Promise<StaffContext> {
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE business_staff
     SET user_id = $1, status = 'active', accepted_at = now(), updated_at = now()
     WHERE lower(email) = lower($2) AND upper(invite_code) = upper($3) AND status = 'invited'
     RETURNING *`,
    [userId, email.trim(), code.trim()],
  );
  if (!rows[0]) throw new AppError(400, "VALIDATION_ERROR", "Invalid, used, or revoked staff invite");
  const membership = mapStaff(rows[0]);
  const { rows: bizRows } = await pool.query(`SELECT * FROM business_profiles WHERE id = $1`, [membership.business_id]);
  return { business: mapBusiness(bizRows[0]), membership, role: membership.role };
}

export async function pgRevokeStaff(ownerUserId: string, staffId: string): Promise<void> {
  const biz = await pgRequireOwnedBusiness(ownerUserId);
  const pool = getPool();
  await pool.query(
    `UPDATE business_staff SET status = 'revoked', updated_at = now() WHERE id = $1 AND business_id = $2`,
    [staffId, biz.id],
  );
}

export async function pgHasActiveStaffAccess(userId: string): Promise<boolean> {
  const ctx = await pgGetStaffContext(userId);
  if (!ctx?.membership) {
    // Check if user has a pending (invited) staff invite — allows them past PIN gate
    // Invited staff have user_id=NULL, so look up the profile email
    const poolInvite = getPool();
    const { rows: profRows } = await poolInvite.query(
      `SELECT email FROM profiles WHERE id = $1 LIMIT 1`,
      [userId],
    );
    if (profRows[0]?.email) {
      const { rows: inviteRows } = await poolInvite.query(
        `SELECT 1 FROM business_staff s
         JOIN business_profiles b ON b.id = s.business_id
         WHERE lower(s.email) = lower($1) AND s.status = 'invited'
         LIMIT 1`,
        [profRows[0].email],
      );
      if (inviteRows[0]) return true;
    }
    return false;
  }
  const poolActive = getPool();
  const { rows } = await poolActive.query(
    `SELECT p.subscription_expires_at
     FROM profiles p
     JOIN business_profiles b ON b.owner_user_id = p.id
     WHERE b.id = $1
     LIMIT 1`,
    [ctx.business.id],
  );
  return rows[0]?.subscription_expires_at
    ? new Date(rows[0].subscription_expires_at).getTime() > Date.now()
    : false;
}


// ====== FINPA Enterprise M1: Inventory ======

function mapInventoryItem(row: Record<string, unknown>): InventoryItem {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    name: String(row.name),
    category: String(row.category ?? "General"),
    unit: String(row.unit ?? "piece"),
    cost_price: num(row.cost_price),
    selling_price: num(row.selling_price),
    reorder_level: num(row.reorder_level),
    current_stock: num(row.current_stock),
    branch_id: row.branch_id != null ? String(row.branch_id) : null,
    is_active: Boolean(row.is_active),
    created_by: String(row.created_by),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
  };
}

function mapStockMovement(row: Record<string, unknown>): StockMovement {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    item_id: String(row.item_id),
    movement_type: row.movement_type as StockMovementType,
    quantity: num(row.quantity),
    unit_cost: row.unit_cost != null ? num(row.unit_cost) : null,
    reference_type: row.reference_type != null ? String(row.reference_type) : null,
    reference_id: row.reference_id != null ? String(row.reference_id) : null,
    branch_from: row.branch_from != null ? String(row.branch_from) : null,
    branch_to: row.branch_to != null ? String(row.branch_to) : null,
    notes: row.notes != null ? String(row.notes) : null,
    created_by: String(row.created_by),
    created_at: iso(row.created_at),
  };
}

export async function pgCreateInventoryItem(
  userId: string,
  input: InventoryItemWrite,
): Promise<InventoryItem> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO inventory_items (
       business_id, name, category, unit, cost_price, selling_price,
       reorder_level, current_stock, branch_id, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,0,$8,$9)
     RETURNING *`,
    [
      biz.id,
      input.name.trim(),
      input.category?.trim() || "General",
      input.unit?.trim() || "piece",
      input.cost_price ?? 0,
      input.selling_price ?? 0,
      input.reorder_level ?? 0,
      input.branch_id ?? null,
      userId,
    ],
  );
  return mapInventoryItem(rows[0]);
}

export async function pgListInventoryItems(
  userId: string,
  opts: { includeInactive?: boolean; category?: string; search?: string } = {},
): Promise<InventoryItem[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const params: unknown[] = [biz.id];
  const clauses = ["business_id = $1"];
  if (!opts.includeInactive) {
    params.push(true);
    clauses.push(`is_active = $${params.length}`);
  }
  if (opts.category) {
    params.push(opts.category);
    clauses.push(`category = $${params.length}`);
  }
  if (opts.search) {
    params.push(`%${opts.search.toLowerCase()}%`);
    clauses.push(`lower(name) LIKE $${params.length}`);
  }
  const { rows } = await pool.query(
    `SELECT * FROM inventory_items
     WHERE ${clauses.join(" AND ")}
     ORDER BY lower(name) ASC`,
    params,
  );
  return rows.map(mapInventoryItem);
}

export async function pgGetInventoryItem(userId: string, id: string): Promise<InventoryItem> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM inventory_items WHERE id = $1 AND business_id = $2`,
    [id, biz.id],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Inventory item not found");
  return mapInventoryItem(rows[0]);
}

export async function pgUpdateInventoryItem(
  userId: string,
  id: string,
  patch: Partial<InventoryItemWrite>,
): Promise<InventoryItem> {
  const current = await pgGetInventoryItem(userId, id);
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE inventory_items SET
       name = $3, category = $4, unit = $5, cost_price = $6, selling_price = $7,
       reorder_level = $8, branch_id = $9, updated_at = now()
     WHERE id = $1 AND business_id = $2
     RETURNING *`,
    [
      id,
      current.business_id,
      patch.name?.trim() ?? current.name,
      patch.category?.trim() || current.category,
      patch.unit?.trim() || current.unit,
      patch.cost_price ?? current.cost_price,
      patch.selling_price ?? current.selling_price,
      patch.reorder_level ?? current.reorder_level,
      patch.branch_id !== undefined ? patch.branch_id : current.branch_id,
    ],
  );
  return mapInventoryItem(rows[0]);
}

export async function pgDeleteInventoryItem(userId: string, id: string): Promise<void> {
  const current = await pgGetInventoryItem(userId, id);
  const pool = getPool();
  await pool.query(`DELETE FROM inventory_items WHERE id = $1 AND business_id = $2`, [
    id,
    current.business_id,
  ]);
}

export async function pgApplyStockMovement(
  userId: string,
  input: StockMovementWrite,
): Promise<InventoryItem> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `WITH m AS (
       SELECT apply_stock_movement($1,$2,$3,$4,$5,$6,$7,$8,$9) AS item
     )
     SELECT (m.item).* FROM m`,
    [
      biz.id,
      input.item_id,
      input.movement_type,
      input.quantity,
      input.unit_cost ?? null,
      input.reference_type ?? null,
      input.reference_id ?? null,
      input.notes ?? null,
      userId,
    ],
  );
  const item = rows[0] ?? null;
  if (!item) throw new AppError(400, "STOCK_MOVEMENT_FAILED", "Stock movement failed");
  return mapInventoryItem(item as Record<string, unknown>);
}

export async function pgListStockMovements(
  userId: string,
  opts: { item_id?: string; limit?: number } = {},
): Promise<StockMovement[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const params: unknown[] = [biz.id];
  const clauses = ["business_id = $1"];
  if (opts.item_id) {
    params.push(opts.item_id);
    clauses.push(`item_id = $${params.length}`);
  }
  params.push(Math.min(Math.max(opts.limit ?? 50, 1), 200));
  const { rows } = await pool.query(
    `SELECT * FROM stock_movements
     WHERE ${clauses.join(" AND ")}
     ORDER BY created_at DESC
     LIMIT $${params.length}`,
    params,
  );
  return rows.map(mapStockMovement);
}

export async function pgListLowStockItems(userId: string): Promise<InventoryLowStockItem[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT id, name, category, unit, current_stock, reorder_level,
            GREATEST(0, reorder_level - current_stock) AS shortfall
     FROM inventory_items
     WHERE business_id = $1 AND is_active = TRUE AND reorder_level > 0
       AND current_stock <= reorder_level
     ORDER BY (current_stock - reorder_level) ASC`,
    [biz.id],
  );
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    category: String(row.category ?? "General"),
    unit: String(row.unit ?? "piece"),
    current_stock: num(row.current_stock),
    reorder_level: num(row.reorder_level),
    shortfall: num(row.shortfall),
  }));
}

export async function pgFindInventoryItemByName(
  userId: string,
  name: string,
): Promise<InventoryItem | null> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM inventory_items
     WHERE business_id = $1 AND lower(name) = lower($2)
     LIMIT 1`,
    [biz.id, name.trim()],
  );
  return rows[0] ? mapInventoryItem(rows[0]) : null;
}


// ====== FINPA Enterprise M2: Branches ======

function mapBranch(row: Record<string, unknown>): Branch {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    name: String(row.name),
    location: row.location != null ? String(row.location) : null,
    phone: row.phone != null ? String(row.phone) : null,
    is_active: Boolean(row.is_active),
    created_by: String(row.created_by),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
  };
}

export async function pgListBranches(userId: string, opts: { includeInactive?: boolean } = {}): Promise<Branch[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const params: unknown[] = [biz.id];
  let sql = `SELECT * FROM branches WHERE business_id = $1`;
  if (!opts.includeInactive) {
    params.push(true);
    sql += ` AND is_active = $${params.length}`;
  }
  sql += ` ORDER BY created_at ASC`;
  const { rows } = await pool.query(sql, params);
  return rows.map(mapBranch);
}

export async function pgGetBranch(userId: string, id: string): Promise<Branch> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM branches WHERE id = $1 AND business_id = $2`,
    [id, biz.id],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Branch not found");
  return mapBranch(rows[0]);
}

export async function pgCreateBranch(userId: string, input: BranchWrite): Promise<Branch> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO branches (business_id, name, location, phone, is_active, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [
      biz.id,
      input.name.trim(),
      input.location?.trim() || null,
      input.phone?.trim() || null,
      input.is_active ?? true,
      userId,
    ],
  );
  return mapBranch(rows[0]);
}

export async function pgUpdateBranch(
  userId: string,
  id: string,
  patch: Partial<BranchWrite>,
): Promise<Branch> {
  const current = await pgGetBranch(userId, id);
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE branches SET
       name = $3, location = $4, phone = $5, is_active = $6, updated_at = now()
     WHERE id = $1 AND business_id = $2
     RETURNING *`,
    [
      id,
      current.business_id,
      patch.name?.trim() ?? current.name,
      patch.location !== undefined ? (patch.location?.trim() || null) : current.location,
      patch.phone !== undefined ? (patch.phone?.trim() || null) : current.phone,
      patch.is_active ?? current.is_active,
    ],
  );
  return mapBranch(rows[0]);
}

export async function pgDeleteBranch(userId: string, id: string): Promise<void> {
  const current = await pgGetBranch(userId, id);
  const pool = getPool();
  // Keep at least one branch per business
  const { rows: cnt } = await pool.query(
    `SELECT count(*)::int AS n FROM branches WHERE business_id = $1`,
    [current.business_id],
  );
  if (cnt[0]?.n && Number(cnt[0].n) <= 1) {
    throw new AppError(400, "LAST_BRANCH", "A business must keep at least one branch");
  }
  await pool.query(`DELETE FROM branches WHERE id = $1 AND business_id = $2`, [
    id,
    current.business_id,
  ]);
}

export async function pgTransferStock(
  userId: string,
  itemId: string,
  quantity: number,
  branchFrom: string,
  branchTo: string,
  notes?: string | null,
): Promise<StockTransferResult> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM transfer_stock($1,$2,$3,$4,$5,$6,$7)`,
    [biz.id, itemId, quantity, branchFrom, branchTo, notes ?? null, userId],
  );
  const row = rows[0] ?? null;
  if (!row) throw new AppError(400, "TRANSFER_FAILED", "Stock transfer failed");
  return {
    item_id: String(row.item_id),
    branch_from_qty: num(row.branch_from_qty),
    branch_to_qty: num(row.branch_to_qty),
  };
}


// ====== FINPA Enterprise M4: Suppliers & Purchase Orders ======

function mapSupplier(row: Record<string, unknown>): Supplier {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    name: String(row.name),
    phone: row.phone != null ? String(row.phone) : null,
    email: row.email != null ? String(row.email) : null,
    address: row.address != null ? String(row.address) : null,
    payment_terms: row.payment_terms != null ? String(row.payment_terms) : null,
    is_active: Boolean(row.is_active),
    created_by: String(row.created_by),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
  };
}

function mapPoItem(row: Record<string, unknown>): PoItem {
  return {
    id: String(row.id),
    po_id: String(row.po_id),
    item_id: row.item_id != null ? String(row.item_id) : null,
    item_name: String(row.item_name),
    quantity_ordered: num(row.quantity_ordered),
    quantity_received: num(row.quantity_received),
    unit_price: num(row.unit_price),
    branch_id: row.branch_id != null ? String(row.branch_id) : null,
  };
}

function mapPurchaseOrder(row: Record<string, unknown>, items: PoItem[]): PurchaseOrder {
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    po_number: String(row.po_number),
    supplier_id: row.supplier_id != null ? String(row.supplier_id) : null,
    supplier_name: row.supplier_name != null ? String(row.supplier_name) : null,
    status: (row.status as PurchaseOrderStatus) || "pending",
    total_amount: num(row.total_amount),
    ordered_at: iso(row.ordered_at),
    expected_delivery: row.expected_delivery != null ? String(row.expected_delivery).slice(0, 10) : null,
    delivered_at: row.delivered_at != null ? iso(row.delivered_at) : null,
    notes: row.notes != null ? String(row.notes) : null,
    created_by: String(row.created_by),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
    items,
  };
}

export async function pgListSuppliers(userId: string, opts: { includeInactive?: boolean } = {}): Promise<Supplier[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const params: unknown[] = [biz.id];
  let sql = `SELECT * FROM suppliers WHERE business_id = $1`;
  if (!opts.includeInactive) {
    params.push(true);
    sql += ` AND is_active = $${params.length}`;
  }
  sql += ` ORDER BY lower(name) ASC`;
  const { rows } = await pool.query(sql, params);
  return rows.map(mapSupplier);
}

export async function pgGetSupplier(userId: string, id: string): Promise<Supplier> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM suppliers WHERE id = $1 AND business_id = $2`,
    [id, biz.id],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Supplier not found");
  return mapSupplier(rows[0]);
}

export async function pgCreateSupplier(userId: string, input: SupplierWrite): Promise<Supplier> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `INSERT INTO suppliers (business_id, name, phone, email, address, payment_terms, is_active, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [
      biz.id,
      input.name.trim(),
      input.phone?.trim() || null,
      input.email?.trim() || null,
      input.address?.trim() || null,
      input.payment_terms?.trim() || null,
      input.is_active ?? true,
      userId,
    ],
  );
  return mapSupplier(rows[0]);
}

export async function pgUpdateSupplier(
  userId: string,
  id: string,
  patch: Partial<SupplierWrite>,
): Promise<Supplier> {
  const current = await pgGetSupplier(userId, id);
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE suppliers SET
       name = $3, phone = $4, email = $5, address = $6, payment_terms = $7, is_active = $8, updated_at = now()
     WHERE id = $1 AND business_id = $2
     RETURNING *`,
    [
      id,
      current.business_id,
      patch.name?.trim() ?? current.name,
      patch.phone !== undefined ? (patch.phone?.trim() || null) : current.phone,
      patch.email !== undefined ? (patch.email?.trim() || null) : current.email,
      patch.address !== undefined ? (patch.address?.trim() || null) : current.address,
      patch.payment_terms !== undefined ? (patch.payment_terms?.trim() || null) : current.payment_terms,
      patch.is_active ?? current.is_active,
    ],
  );
  return mapSupplier(rows[0]);
}

export async function pgDeleteSupplier(userId: string, id: string): Promise<void> {
  const current = await pgGetSupplier(userId, id);
  const pool = getPool();
  await pool.query(`DELETE FROM suppliers WHERE id = $1 AND business_id = $2`, [
    id,
    current.business_id,
  ]);
}

export async function pgFindSupplierByName(userId: string, name: string): Promise<Supplier | null> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM suppliers WHERE business_id = $1 AND lower(name) = lower($2) LIMIT 1`,
    [biz.id, name.trim()],
  );
  return rows[0] ? mapSupplier(rows[0]) : null;
}

export async function pgCreatePurchaseOrder(
  userId: string,
  input: PurchaseOrderWrite,
): Promise<PurchaseOrder> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const poNumber = `PO-${new Date().getFullYear()}-${String((await pool.query(`SELECT nextval('po_number_seq') AS n`)).rows[0].n)}`;
  const { rows: poRows } = await pool.query(
    `INSERT INTO purchase_orders (business_id, po_number, supplier_id, status, ordered_at, expected_delivery, notes, created_by)
     VALUES ($1,$2,$3,'pending',now(),$4::date,$5,$6) RETURNING *`,
    [biz.id, poNumber, input.supplier_id ?? null, input.expected_delivery ?? null, input.notes ?? null, userId],
  );
  const po = poRows[0];
  for (const item of input.items) {
    await pool.query(
      `INSERT INTO po_items (po_id, item_id, item_name, quantity_ordered, quantity_received, unit_price, branch_id)
       VALUES ($1, (SELECT id FROM inventory_items WHERE business_id = $2 AND lower(name) = lower($3) LIMIT 1), $3, $4, 0, $5, $6)`,
      [po.id, biz.id, item.item_name.trim(), item.quantity_ordered, item.unit_price, item.branch_id ?? null],
    );
  }
  await pool.query(
    `UPDATE purchase_orders SET total_amount = (SELECT COALESCE(sum(quantity_ordered * unit_price),0) FROM po_items WHERE po_id = $1) WHERE id = $1`,
    [po.id],
  );
  return pgGetPurchaseOrder(userId, po.id);
}

export async function pgGetPurchaseOrder(userId: string, id: string): Promise<PurchaseOrder> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT po.*, s.name AS supplier_name
     FROM purchase_orders po
     LEFT JOIN suppliers s ON s.id = po.supplier_id
     WHERE po.id = $1 AND po.business_id = $2`,
    [id, biz.id],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Purchase order not found");
  const { rows: itemRows } = await pool.query(
    `SELECT * FROM po_items WHERE po_id = $1 ORDER BY id ASC`,
    [id],
  );
  return mapPurchaseOrder(rows[0], itemRows.map(mapPoItem));
}

export async function pgListPurchaseOrders(
  userId: string,
  opts: { status?: string; supplier_id?: string; limit?: number } = {},
): Promise<PurchaseOrder[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const params: unknown[] = [biz.id];
  const clauses = ["po.business_id = $1"];
  if (opts.status) {
    params.push(opts.status);
    clauses.push(`po.status = $${params.length}`);
  }
  if (opts.supplier_id) {
    params.push(opts.supplier_id);
    clauses.push(`po.supplier_id = $${params.length}`);
  }
  params.push(Math.min(Math.max(opts.limit ?? 100, 1), 200));
  const { rows } = await pool.query(
    `SELECT po.*, s.name AS supplier_name
     FROM purchase_orders po
     LEFT JOIN suppliers s ON s.id = po.supplier_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY po.ordered_at DESC
     LIMIT $${params.length}`,
    params,
  );
  const result: PurchaseOrder[] = [];
  for (const row of rows) {
    const { rows: itemRows } = await pool.query(
      `SELECT * FROM po_items WHERE po_id = $1 ORDER BY id ASC`,
      [row.id],
    );
    result.push(mapPurchaseOrder(row, itemRows.map(mapPoItem)));
  }
  return result;
}

export async function pgReceivePoLine(
  userId: string,
  poId: string,
  poItemId: string,
  quantity: number,
): Promise<{ po_status: string; line_qty_received: number; item_stock: number }> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM receive_po_line($1,$2,$3,$4,$5)`,
    [biz.id, poId, poItemId, quantity, userId],
  );
  const row = rows[0] ?? null;
  if (!row) throw new AppError(400, "PO_RECEIVE_FAILED", "Purchase order receive failed");
  return {
    po_status: String(row.po_status),
    line_qty_received: num(row.line_qty_received),
    item_stock: num(row.item_stock),
  };
}


// ====== FINPA Enterprise M5: Invoices ======

function mapInvoice(row: Record<string, unknown>): Invoice {
  const total = num(row.total_amount);
  const paid = num(row.amount_paid);
  let items: InvoiceItem[] = [];
  try {
    const raw = row.items;
    if (typeof raw === "string") items = JSON.parse(raw);
    else if (Array.isArray(raw)) items = raw as unknown as InvoiceItem[];
  } catch {
    items = [];
  }
  return {
    id: String(row.id),
    business_id: String(row.business_id),
    invoice_number: String(row.invoice_number),
    customer_name: String(row.customer_name),
    customer_email: row.customer_email != null ? String(row.customer_email) : null,
    customer_phone: row.customer_phone != null ? String(row.customer_phone) : null,
    items,
    total_amount: total,
    amount_paid: paid,
    balance: num(row.balance ?? total - paid),
    status: (row.status as InvoiceStatus) || "draft",
    invoice_date: isoOrNull(row.invoice_date)?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
    due_date: row.due_date != null ? isoOrNull(row.due_date)?.slice(0, 10) ?? String(row.due_date).slice(0, 10) : null,
    payment_terms: row.payment_terms != null ? String(row.payment_terms) : null,
    notes: row.notes != null ? String(row.notes) : null,
    sale_id: row.sale_id != null ? String(row.sale_id) : null,
    pdf_url: row.pdf_url != null ? String(row.pdf_url) : null,
    created_by: String(row.created_by),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
  };
}

export async function pgListInvoices(
  userId: string,
  opts: { status?: string; limit?: number } = {},
): Promise<Invoice[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const params: unknown[] = [biz.id];
  const clauses = ["business_id = $1"];
  if (opts.status) {
    params.push(opts.status);
    clauses.push(`status = $${params.length}`);
  }
  params.push(Math.min(Math.max(opts.limit ?? 100, 1), 200));
  const { rows } = await pool.query(
    `SELECT *, (total_amount - amount_paid) AS balance FROM invoices
     WHERE ${clauses.join(" AND ")}
     ORDER BY invoice_date DESC
     LIMIT $${params.length}`,
    params,
  );
  return rows.map(mapInvoice);
}

export async function pgGetInvoice(userId: string, id: string): Promise<Invoice> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT *, (total_amount - amount_paid) AS balance FROM invoices WHERE id = $1 AND business_id = $2`,
    [id, biz.id],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Invoice not found");
  return mapInvoice(rows[0]);
}

export async function pgCreateInvoice(userId: string, input: InvoiceWrite): Promise<Invoice> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const total = input.items.reduce((s, i) => s + (i.total ?? i.quantity * i.unit_price), 0);
  const paid = input.amount_paid ?? 0;
  const status: InvoiceStatus =
    input.status ??
    (paid >= total && total > 0 ? "paid" : paid > 0 ? "partial" : "sent");
  const { rows } = await pool.query(
    `INSERT INTO invoices (
       business_id, invoice_number, customer_name, customer_email, customer_phone,
       items, total_amount, amount_paid, status, invoice_date, due_date, payment_terms, notes, sale_id, created_by
     ) VALUES (
       $1, 'INV-' || EXTRACT(YEAR FROM now())::text || '-' || nextval('invoice_number_seq')::text,
       $2,$3,$4,$5::jsonb,$6,$7,$8,COALESCE($9::date, CURRENT_DATE),$10::date,$11,$12,$13,$14
     ) RETURNING *, (total_amount - amount_paid) AS balance`,
    [
      biz.id,
      input.customer_name.trim(),
      input.customer_email?.trim() || null,
      input.customer_phone?.trim() || null,
      JSON.stringify(input.items),
      total,
      paid,
      status,
      input.invoice_date ?? null,
      input.due_date ?? null,
      input.payment_terms?.trim() || null,
      input.notes?.trim() || null,
      input.sale_id ?? null,
      userId,
    ],
  );
  return mapInvoice(rows[0]);
}

export async function pgUpdateInvoice(
  userId: string,
  id: string,
  patch: Partial<InvoiceWrite>,
): Promise<Invoice> {
  const current = await pgGetInvoice(userId, id);
  const pool = getPool();
  const items = patch.items ?? current.items;
  const total = items.reduce((s, i) => s + (i.total ?? i.quantity * i.unit_price), 0);
  const paid = patch.amount_paid ?? current.amount_paid;
  const status: InvoiceStatus =
    patch.status ??
    (paid >= total && total > 0 ? "paid" : paid > 0 ? "partial" : current.status);
  const { rows } = await pool.query(
    `UPDATE invoices SET
       customer_name = $3, customer_email = $4, customer_phone = $5,
       items = $6::jsonb, total_amount = $7, amount_paid = $8, status = $9,
       invoice_date = $10::date, due_date = $11::date, payment_terms = $12, notes = $13,
       updated_at = now()
     WHERE id = $1 AND business_id = $2
     RETURNING *, (total_amount - amount_paid) AS balance`,
    [
      id,
      current.business_id,
      patch.customer_name?.trim() ?? current.customer_name,
      patch.customer_email !== undefined ? (patch.customer_email?.trim() || null) : current.customer_email,
      patch.customer_phone !== undefined ? (patch.customer_phone?.trim() || null) : current.customer_phone,
      JSON.stringify(items),
      total,
      paid,
      status,
      patch.invoice_date ?? current.invoice_date,
      patch.due_date !== undefined ? patch.due_date : current.due_date,
      patch.payment_terms !== undefined ? (patch.payment_terms?.trim() || null) : current.payment_terms,
      patch.notes !== undefined ? (patch.notes?.trim() || null) : current.notes,
    ],
  );
  return mapInvoice(rows[0]);
}

export async function pgDeleteInvoice(userId: string, id: string): Promise<void> {
  const current = await pgGetInvoice(userId, id);
  const pool = getPool();
  await pool.query(`DELETE FROM invoices WHERE id = $1 AND business_id = $2`, [id, current.business_id]);
}

export async function pgCreateInvoiceFromSale(userId: string, saleId: string): Promise<Invoice> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT * FROM invoice_from_sale($1,$2,$3)`,
    [biz.id, saleId, userId],
  );
  const row = rows[0] ?? null;
  if (!row) throw new AppError(400, "INVOICE_CREATE_FAILED", "Invoice creation failed");
  const { rows: full } = await pool.query(
    `SELECT *, (total_amount - amount_paid) AS balance FROM invoices WHERE id = $1`,
    [row.id],
  );
  return mapInvoice(full[0]);
}

export async function pgBranchComparison(userId: string): Promise<BranchComparisonRow[]> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT
       br.id AS branch_id, br.name AS branch_name,
       COALESCE(s.sales, 0) AS sales,
       COALESCE(e.expenses, 0) AS expenses,
       COALESCE(s.sales, 0) - COALESCE(e.expenses, 0) AS profit,
       COALESCE(s.sales_count, 0) AS sales_count
     FROM branches br
     LEFT JOIN (
       SELECT branch_id, sum(amount) AS sales, count(*) AS sales_count
       FROM sale_transactions WHERE business_id = $1
       GROUP BY branch_id
     ) s ON s.branch_id = br.id
     LEFT JOIN (
       SELECT branch_id, sum(amount) AS expenses
       FROM expense_transactions WHERE business_id = $1
       GROUP BY branch_id
     ) e ON e.branch_id = br.id
     WHERE br.business_id = $1
     ORDER BY profit DESC`,
    [biz.id],
  );
  return rows.map((row) => ({
    branch_id: String(row.branch_id),
    branch_name: String(row.branch_name),
    sales: num(row.sales),
    expenses: num(row.expenses),
    profit: num(row.profit),
    sales_count: num(row.sales_count),
  }));
}


// ====== FINPA Enterprise: bulk debtor import ======

export interface BulkDebtorResult {
  created: number;
  skipped: number;
  rows: Array<{ row: number; status: "created" | "skipped"; customer_name: string; message?: string }>;
}

export async function pgBulkCreateDebtors(
  userId: string,
  rows: Array<{ row: number; customer_name: string; phone?: string | null; total_amount: number; amount_paid?: number; due_date?: string | null; notes?: string | null }>,
): Promise<BulkDebtorResult> {
  const biz = await pgRequireBusiness(userId);
  const pool = getPool();
  const created: BulkDebtorResult["rows"] = [];
  let createdCount = 0;

  for (const input of rows) {
    const paid = input.amount_paid ?? 0;
    const status: DebtorStatus =
      paid <= 0 ? "open" : paid >= input.total_amount ? "paid" : "partial";
    try {
      const { rows: debtorRows } = await pool.query(
        `INSERT INTO debtors (
           business_id, customer_name, phone, total_amount, amount_paid, due_date, status, notes, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING id`,
        [
          biz.id,
          input.customer_name.trim(),
          input.phone ?? null,
          input.total_amount,
          paid,
          input.due_date ?? null,
          status,
          input.notes ?? null,
          userId,
        ],
      );
      const debtorId = String(debtorRows[0].id);
      // Mirror single-debtor behavior: record the credit as a ledger sale.
      await pool.query(
        `INSERT INTO sale_transactions (
           business_id, item_or_service, quantity, unit_price, amount,
           payment_method, customer_name, notes, client_id, created_by
         ) VALUES ($1,$2,1,$3,$3,'credit',$4,$5,$6,$7)`,
        [
          biz.id,
          input.notes || `Credit sale to ${input.customer_name.trim()}`,
          input.total_amount,
          input.customer_name.trim(),
          `Linked debtor: ${debtorId}`,
          debtorId,
          userId,
        ],
      );
      created.push({ row: input.row, status: "created", customer_name: input.customer_name.trim() });
      createdCount++;
    } catch (err) {
      created.push({
        row: input.row,
        status: "skipped",
        customer_name: input.customer_name.trim(),
        message: err instanceof Error ? err.message.slice(0, 200) : "DB error",
      });
    }
  }
  return { created: createdCount, skipped: rows.length - createdCount, rows: created };
}
