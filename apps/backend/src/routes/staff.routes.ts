import { Router } from "express";
import { z } from "zod";
import { AuthedRequest, requireAuth, requireOwner, requireSubscription } from "../middleware/auth";
import { AppError } from "../lib/errors";
import {
  acceptStaffInvite,
  createStaffInvite,
  getStaffContext,
  listStaff,
  revokeStaff,
} from "../services/database";
import { deliverStaffInviteEmail } from "../services/staffEmail";
import { getSupabase, hasSupabase } from "../lib/supabase";
import { getPool, hasDatabase } from "../lib/pg";

const router = Router();

const roleSchema = z.enum(["manager", "cashier", "viewer"]);

const inviteSchema = z.object({
  email: z.string().email().max(180),
  display_name: z.string().max(120).optional().nullable(),
  role: roleSchema.default("cashier"),
});

const acceptSchema = z.object({
  invite_code: z.string().min(6).max(40),
});

const confirmLinkSchema = z.object({
  email: z.string().email().max(180),
  invite_code: z.string().min(6).max(40),
});

/** Public endpoint — staff clicks confirmation link in email, auto-accepts if user exists */
router.post("/confirm-by-link", async (req, res, next) => {
  try {
    const parsed = confirmLinkSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Email and invite code are required");

    const { email, invite_code } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    // Look up user by email in Supabase Auth
    if (hasSupabase()) {
      const supabase = getSupabase();
      const { data: users, error } = await supabase.auth.admin.listUsers();
      if (error) throw new AppError(502, "INTERNAL", "Could not verify user account");

      const user = users?.users?.find((u: { email?: string | null }) => u.email?.toLowerCase() === normalizedEmail);
      if (!user) {
        // User hasn't signed up yet — can't auto-accept
        res.json({
          ok: true,
          accepted: false,
          message: "Sign up with this email first, then open the app — your invite will activate automatically.",
        });
        return;
      }

      // User exists — auto-accept the invite
      const context = await acceptStaffInvite(user.id, normalizedEmail, invite_code);
      res.json({
        ok: true,
        accepted: true,
        context,
        message: `Invitation accepted! You are now a ${context.role} at ${context.business.business_name}. Open the app to get started.`,
      });
    } else {
      throw new AppError(501, "INTERNAL", "Production auth required");
    }
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const context = await getStaffContext(userId);
    res.json({ context });
  } catch (err) {
    next(err);
  }
});

router.post("/accept", requireAuth, async (req, res, next) => {
  try {
    const { userId, userEmail, profile } = req as AuthedRequest;
    const parsed = acceptSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invite code is required");
    const context = await acceptStaffInvite(userId, userEmail || profile.email, parsed.data.invite_code);
    res.json({ context });
  } catch (err) {
    next(err);
  }
});

router.get("/", requireAuth, requireSubscription, requireOwner, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const staff = await listStaff(userId);
    res.json({ staff });
  } catch (err) {
    next(err);
  }
});

router.post("/", requireAuth, requireSubscription, requireOwner, async (req, res, next) => {
  try {
    const { userId, userEmail, profile } = req as AuthedRequest;
    const parsed = inviteSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Valid staff email and role are required");
    const staff = await createStaffInvite(userId, parsed.data);
    const context = await getStaffContext(userId);
    const email_status = await deliverStaffInviteEmail({
      staff,
      businessName: context?.business.business_name,
      ownerEmail: userEmail || profile.email,
    });
    res.status(201).json({ staff, email_status });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", requireAuth, requireSubscription, requireOwner, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    await revokeStaff(userId, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/** Resend invite email for a pending staff member */
router.post("/:id/resend-email", requireAuth, requireSubscription, requireOwner, async (req, res, next) => {
  try {
    const { userId, userEmail, profile } = req as AuthedRequest;
    const staffId = req.params.id;

    // Get the staff member
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT s.*, b.business_name
       FROM business_staff s
       JOIN business_profiles b ON b.id = s.business_id
       WHERE s.id = $1 AND b.owner_user_id = $2 AND s.status = 'invited'
       LIMIT 1`,
      [staffId, userId],
    );
    if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Staff invite not found or already accepted");

    const staff = rows[0];
    const email_status = await deliverStaffInviteEmail({
      staff: {
        id: staff.id,
        business_id: staff.business_id,
        user_id: staff.user_id,
        email: staff.email,
        display_name: staff.display_name,
        role: staff.role,
        status: staff.status,
        invite_code: staff.invite_code,
        invited_by: staff.invited_by,
        accepted_at: staff.accepted_at,
        created_at: staff.created_at,
        updated_at: staff.updated_at,
      },
      businessName: staff.business_name,
      ownerEmail: userEmail || profile.email,
    });

    res.json({ ok: true, email_status });
  } catch (err) {
    next(err);
  }
});

export default router;
