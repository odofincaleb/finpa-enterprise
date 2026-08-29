import { Router } from "express";
import { z } from "zod";
import { AuthedRequest, canRecordBusiness, requireAuth, requireSubscription, requireEnterpriseTier } from "../middleware/auth";
import {
  pgApplyStockMovement,
  pgCreateInventoryItem,
  pgDeleteInventoryItem,
  pgFindInventoryItemByName,
  pgGetInventoryItem,
  pgListInventoryItems,
  pgListLowStockItems,
  pgListStockMovements,
  pgUpdateInventoryItem,
} from "../services/pgStore";
import { AppError } from "../lib/errors";

const router = Router();

const itemSchema = z.object({
  name: z.string().min(1).max(120),
  category: z.string().max(64).optional(),
  unit: z.string().max(24).optional(),
  cost_price: z.number().min(0).optional(),
  selling_price: z.number().min(0).optional(),
  reorder_level: z.number().min(0).optional(),
  branch_id: z.string().uuid().nullable().optional(),
});

const movementSchema = z.object({
  item_id: z.string().uuid(),
  movement_type: z.enum(["receive", "sold", "adjust", "transfer"]),
  quantity: z.number().positive(),
  unit_cost: z.number().min(0).nullable().optional(),
  reference_type: z.string().max(40).nullable().optional(),
  reference_id: z.string().max(120).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
});

const receiveSchema = z.object({
  name: z.string().min(1).max(120),
  quantity: z.number().positive(),
  category: z.string().max(64).optional(),
  unit: z.string().max(24).optional(),
  cost_price: z.number().min(0).optional(),
  selling_price: z.number().min(0).optional(),
  reorder_level: z.number().min(0).optional(),
  notes: z.string().max(500).nullable().optional(),
});

const querySchema = z.object({
  search: z.string().max(120).optional(),
  category: z.string().max(64).optional(),
  include_inactive: z.boolean().optional(),
});

async function resolveItemOrCreate(
  userId: string,
  name: string,
  defaults: { category?: string; unit?: string; cost_price?: number; selling_price?: number; reorder_level?: number },
) {
  const existing = await pgFindInventoryItemByName(userId, name);
  if (existing) return existing;
  return pgCreateInventoryItem(userId, {
    name,
    category: defaults.category,
    unit: defaults.unit,
    cost_price: defaults.cost_price,
    selling_price: defaults.selling_price,
    reorder_level: defaults.reorder_level,
  });
}

// GET /api/business/inventory/items
router.get(
  "/items",
  requireAuth,
  requireSubscription,
  requireEnterpriseTier,
  canRecordBusiness,
  async (req, res, next) => {
    try {
      const { userId } = req as AuthedRequest;
      const parsed = querySchema.safeParse(req.query);
      if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid query");
      const items = await pgListInventoryItems(userId, {
        search: parsed.data.search,
        category: parsed.data.category,
        includeInactive: parsed.data.include_inactive,
      });
      res.json({ items });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/business/inventory/items/low-stock
router.get(
  "/items/low-stock",
  requireAuth,
  requireSubscription,
  requireEnterpriseTier,
  canRecordBusiness,
  async (req, res, next) => {
    try {
      const { userId } = req as AuthedRequest;
      const items = await pgListLowStockItems(userId);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/business/inventory/items
router.post(
  "/items",
  requireAuth,
  requireSubscription,
  requireEnterpriseTier,
  canRecordBusiness,
  async (req, res, next) => {
    try {
      const { userId } = req as AuthedRequest;
      const parsed = itemSchema.safeParse(req.body);
      if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", parsed.error.message);
      const item = await pgCreateInventoryItem(userId, parsed.data);
      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/business/inventory/items/:id
router.get(
  "/items/:id",
  requireAuth,
  requireSubscription,
  requireEnterpriseTier,
  canRecordBusiness,
  async (req, res, next) => {
    try {
      const { userId } = req as AuthedRequest;
      const item = await pgGetInventoryItem(userId, req.params.id);
      res.json({ item });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/business/inventory/items/:id
router.patch(
  "/items/:id",
  requireAuth,
  requireSubscription,
  requireEnterpriseTier,
  canRecordBusiness,
  async (req, res, next) => {
    try {
      const { userId } = req as AuthedRequest;
      const parsed = itemSchema.partial().safeParse(req.body);
      if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", parsed.error.message);
      const item = await pgUpdateInventoryItem(userId, req.params.id, parsed.data);
      res.json({ item });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/business/inventory/items/:id
router.delete(
  "/items/:id",
  requireAuth,
  requireSubscription,
  requireEnterpriseTier,
  canRecordBusiness,
  async (req, res, next) => {
    try {
      const { userId } = req as AuthedRequest;
      await pgDeleteInventoryItem(userId, req.params.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/business/inventory/receive
// Body: { name, quantity, category?, unit?, cost_price?, selling_price?, reorder_level?, notes? }
// Creates the item if it doesn't exist, then adds stock.
router.post(
  "/receive",
  requireAuth,
  requireSubscription,
  requireEnterpriseTier,
  canRecordBusiness,
  async (req, res, next) => {
    try {
      const { userId } = req as AuthedRequest;
      const parsed = receiveSchema.safeParse(req.body);
      if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", parsed.error.message);
      const item = await resolveItemOrCreate(userId, parsed.data.name, {
        category: parsed.data.category,
        unit: parsed.data.unit,
        cost_price: parsed.data.cost_price,
        selling_price: parsed.data.selling_price,
        reorder_level: parsed.data.reorder_level,
      });
      const updated = await pgApplyStockMovement(userId, {
        item_id: item.id,
        movement_type: "receive",
        quantity: parsed.data.quantity,
        unit_cost: parsed.data.cost_price ?? null,
        notes: parsed.data.notes,
      });
      res.status(201).json({ item: updated, received: parsed.data.quantity });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/business/inventory/movements
// Body: { item_id, movement_type: receive|sold|adjust|transfer, quantity, ... }
router.post(
  "/movements",
  requireAuth,
  requireSubscription,
  requireEnterpriseTier,
  canRecordBusiness,
  async (req, res, next) => {
    try {
      const { userId } = req as AuthedRequest;
      const parsed = movementSchema.safeParse(req.body);
      if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", parsed.error.message);
      const item = await pgApplyStockMovement(userId, parsed.data);
      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/business/inventory/movements?item_id=&limit=
router.get(
  "/movements",
  requireAuth,
  requireSubscription,
  requireEnterpriseTier,
  canRecordBusiness,
  async (req, res, next) => {
    try {
      const { userId } = req as AuthedRequest;
      const itemId = typeof req.query.item_id === "string" ? req.query.item_id : undefined;
      const limit = req.query.limit ? Number(req.query.limit) : undefined;
      const movements = await pgListStockMovements(userId, { item_id: itemId, limit });
      res.json({ movements });
    } catch (err) {
      next(err);
    }
  },
);

export default router;