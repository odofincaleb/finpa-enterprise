import { Router } from "express";
import { z } from "zod";
import { AuthedRequest, canManageBusinessRecords, canViewBusiness, requireAuth, requireSubscription, requireEnterpriseTier } from "../middleware/auth";
import { AppError } from "../lib/errors";
import {
  pgCreateBranch,
  pgDeleteBranch,
  pgGetBranch,
  pgListBranches,
  pgTransferStock,
  pgUpdateBranch,
} from "../services/pgStore";

const router = Router();

const branchSchema = z.object({
  name: z.string().min(1).max(120),
  location: z.string().max(200).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  is_active: z.boolean().optional(),
});

const transferSchema = z.object({
  item_id: z.string().uuid(),
  quantity: z.number().positive(),
  branch_from: z.string().uuid(),
  branch_to: z.string().uuid(),
  notes: z.string().max(500).nullable().optional(),
});

// GET /api/business/branches
router.get("/", requireAuth, requireSubscription, requireEnterpriseTier, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const branches = await pgListBranches(userId, {
      includeInactive: req.query.include_inactive === "true",
    });
    res.json({ branches });
  } catch (err) {
    next(err);
  }
});

// POST /api/business/branches
router.post("/", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = branchSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid branch");
    const branch = await pgCreateBranch(userId, parsed.data);
    res.status(201).json({ branch });
  } catch (err) {
    next(err);
  }
});

// GET /api/business/branches/:id
router.get("/:id", requireAuth, requireSubscription, requireEnterpriseTier, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const branch = await pgGetBranch(userId, req.params.id);
    res.json({ branch });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/business/branches/:id
router.patch("/:id", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = branchSchema.partial().safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid branch update");
    const branch = await pgUpdateBranch(userId, req.params.id, parsed.data);
    res.json({ branch });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/business/branches/:id
router.delete("/:id", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    await pgDeleteBranch(userId, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/business/branches/transfer
// Body: { item_id, quantity, branch_from, branch_to, notes? }
router.post("/transfer", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = transferSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid transfer");
    const result = await pgTransferStock(
      userId,
      parsed.data.item_id,
      parsed.data.quantity,
      parsed.data.branch_from,
      parsed.data.branch_to,
      parsed.data.notes,
    );
    res.status(201).json({ ok: true, transfer: result });
  } catch (err) {
    next(err);
  }
});

export default router;