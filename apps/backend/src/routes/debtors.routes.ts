import { Router } from "express";
import { z } from "zod";
import { AuthedRequest, canManageBusinessRecords, canRecordBusiness, canViewBusiness, requireAuth, requireSubscription } from "../middleware/auth";
import { AppError } from "../lib/errors";
import {
  addDebtorPayment,
  createSale,
  createDebtor,
  deleteSale,
  deleteDebtor,
  getDebtorWithPayments,
  listDebtors,
  listSales,
  updateSale,
  updateDebtor,
} from "../services/database";

const router = Router();

const writeSchema = z.object({
  customer_name: z.string().min(1).max(120),
  phone: z.string().max(40).optional().nullable(),
  total_amount: z.number().nonnegative(),
  amount_paid: z.number().nonnegative().optional(),
  due_date: z.string().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

const paymentSchema = z.object({
  amount: z.number().positive(),
  note: z.string().max(300).optional().nullable(),
});

async function findLinkedDebtorSale(userId: string, debtorId: string) {
  const sales = await listSales(userId, { limit: 500 });
  return sales.find((sale) => sale.client_id === debtorId || sale.notes === `Linked debtor: ${debtorId}`) ?? null;
}

router.post("/", requireAuth, requireSubscription, canRecordBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = writeSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid debtor");
    const debtor = await createDebtor(userId, parsed.data);
    // A debtor record is a credit sale: count the original amount as income/ledger.
    const sale = parsed.data.total_amount > 0
      ? await createSale(userId, {
          amount: parsed.data.total_amount,
          item_or_service: parsed.data.notes || `Credit sale to ${parsed.data.customer_name}`,
          payment_method: "credit",
          customer_name: parsed.data.customer_name,
          quantity: 1,
          notes: `Linked debtor: ${debtor.id}`,
          client_id: debtor.id,
        })
      : null;
    res.status(201).json({ debtor, sale });
  } catch (err) {
    next(err);
  }
});

router.get("/", requireAuth, requireSubscription, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const status =
      req.query.status === "open" || req.query.status === "paid" || req.query.status === "all"
        ? req.query.status
        : "all";
    const debtors = await listDebtors(userId, status);
    res.json({ debtors });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", requireAuth, requireSubscription, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const result = await getDebtorWithPayments(userId, req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put("/:id", requireAuth, requireSubscription, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = writeSchema.partial().extend({
      status: z.enum(["open", "paid", "partial"]).optional(),
    }).safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid debtor update");
    const debtor = await updateDebtor(userId, req.params.id, parsed.data);
    const linkedSale = await findLinkedDebtorSale(userId, req.params.id);
    if (linkedSale) {
      await updateSale(userId, linkedSale.id, {
        amount: debtor.total_amount,
        item_or_service: debtor.notes || `Credit sale to ${debtor.customer_name}`,
        payment_method: "credit",
        customer_name: debtor.customer_name,
        notes: `Linked debtor: ${debtor.id}`,
        client_id: debtor.id,
      });
    }
    res.json({ debtor });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/payments", requireAuth, requireSubscription, canRecordBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = paymentSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "amount is required");
    const result = await addDebtorPayment(
      userId,
      req.params.id,
      parsed.data.amount,
      parsed.data.note,
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", requireAuth, requireSubscription, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const linkedSale = await findLinkedDebtorSale(userId, req.params.id);
    await deleteDebtor(userId, req.params.id);
    if (linkedSale) await deleteSale(userId, linkedSale.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
