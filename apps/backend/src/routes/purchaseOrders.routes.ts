import { Router } from "express";
import { z } from "zod";
import { AuthedRequest, canManageBusinessRecords, canViewBusiness, requireAuth, requireSubscription, requireEnterpriseTier } from "../middleware/auth";
import { AppError } from "../lib/errors";
import {
  pgCreatePurchaseOrder,
  pgCreateSupplier,
  pgDeleteSupplier,
  pgGetPurchaseOrder,
  pgGetSupplier,
  pgListPurchaseOrders,
  pgListSuppliers,
  pgReceivePoLine,
  pgUpdateSupplier,
} from "../services/pgStore";

const router = Router();

const supplierSchema = z.object({
  name: z.string().min(1).max(120),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().email().max(120).nullable().optional(),
  address: z.string().max(200).nullable().optional(),
  payment_terms: z.string().max(120).nullable().optional(),
  is_active: z.boolean().optional(),
});

const poItemSchema = z.object({
  item_name: z.string().min(1).max(120),
  quantity_ordered: z.number().positive(),
  unit_price: z.number().min(0),
  branch_id: z.string().uuid().nullable().optional(),
});

const poSchema = z.object({
  supplier_id: z.string().uuid().nullable().optional(),
  expected_delivery: z.string().nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  items: z.array(poItemSchema).min(1),
});

const receiveSchema = z.object({
  quantity: z.number().positive(),
});

// ===== Suppliers =====

router.get("/suppliers", requireAuth, requireSubscription, requireEnterpriseTier, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const suppliers = await pgListSuppliers(userId, {
      includeInactive: req.query.include_inactive === "true",
    });
    res.json({ suppliers });
  } catch (err) {
    next(err);
  }
});

router.post("/suppliers", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = supplierSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid supplier");
    const supplier = await pgCreateSupplier(userId, parsed.data);
    res.status(201).json({ supplier });
  } catch (err) {
    next(err);
  }
});

router.patch("/suppliers/:id", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = supplierSchema.partial().safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid supplier update");
    const supplier = await pgUpdateSupplier(userId, req.params.id, parsed.data);
    res.json({ supplier });
  } catch (err) {
    next(err);
  }
});

router.delete("/suppliers/:id", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    await pgDeleteSupplier(userId, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ===== Purchase Orders =====
// Router mounted at /api/business/purchase-orders, so "/" is the PO list.

router.get("/", requireAuth, requireSubscription, requireEnterpriseTier, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const supplierId = typeof req.query.supplier_id === "string" ? req.query.supplier_id : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const orders = await pgListPurchaseOrders(userId, { status, supplier_id: supplierId, limit });
    res.json({ purchaseOrders: orders });
  } catch (err) {
    next(err);
  }
});

router.post("/", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = poSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid purchase order");
    const order = await pgCreatePurchaseOrder(userId, parsed.data);
    res.status(201).json({ purchaseOrder: order });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", requireAuth, requireSubscription, requireEnterpriseTier, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const order = await pgGetPurchaseOrder(userId, req.params.id);
    res.json({ purchaseOrder: order });
  } catch (err) {
    next(err);
  }
});

// POST /api/business/purchase-orders/:id/receive/:poItemId  body: { quantity }
router.post("/:id/receive/:poItemId", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = receiveSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid receive quantity");
    const result = await pgReceivePoLine(userId, req.params.id, req.params.poItemId, parsed.data.quantity);
    const order = await pgGetPurchaseOrder(userId, req.params.id);
    res.status(201).json({ ok: true, result, purchaseOrder: order });
  } catch (err) {
    next(err);
  }
});

export default router;