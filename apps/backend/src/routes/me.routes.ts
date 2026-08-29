import { Router } from "express";
import { z } from "zod";
import {
  AuthedRequest,
  isSuperAdminEmail,
  requireAuth,
} from "../middleware/auth";
import { getProfile, acceptStaffInvite, getStaffContext, hasActiveStaffAccess, isSubscriptionActive, updateProfile } from "../services/database";
import { CURRENCIES } from "../types/transaction";
import { AppError } from "../lib/errors";
import { getPool, hasDatabase } from "../lib/pg";

const router = Router();

/** Diagnostic: check staff status for a given email (admin only — uses x-admin-secret) */
router.get("/staff-check/:email", async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");
    const secret = req.headers["x-admin-secret"];
    if (process.env.ADMIN_SECRET && secret !== process.env.ADMIN_SECRET) {
      throw new AppError(403, "FORBIDDEN", "Invalid admin secret");
    }
    const email = req.params.email?.trim().toLowerCase();
    if (!email) throw new AppError(400, "VALIDATION_ERROR", "Email required");

    const pool = getPool();
    // Check staff record
    const { rows: staffRows } = await pool.query(
      `SELECT s.*, b.business_name, b.owner_user_id,
              p.subscription_expires_at AS owner_subscription_expires_at
       FROM business_staff s
       JOIN business_profiles b ON b.id = s.business_id
       LEFT JOIN profiles p ON p.id = b.owner_user_id
       WHERE lower(s.email) = lower($1)`,
      [email],
    );
    
    // Check profile
    const { rows: profRows } = await pool.query(
      `SELECT * FROM profiles WHERE lower(email) = lower($1)`,
      [email],
    );

    res.json({
      ok: true,
      email,
      profileExists: profRows.length > 0,
      profile: profRows[0] ? { id: profRows[0].id, email: profRows[0].email, subscription_expires_at: profRows[0].subscription_expires_at } : null,
      staffRecords: staffRows.map(r => ({
        id: r.id,
        user_id: r.user_id,
        status: r.status,
        role: r.role,
        business_name: r.business_name,
        owner_user_id: r.owner_user_id,
        owner_subscription_active: r.owner_subscription_expires_at
          ? new Date(r.owner_subscription_expires_at).getTime() > Date.now()
          : false,
        invite_code: r.invite_code,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/", requireAuth, async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");
    const { userId, userEmail, profile } = req as AuthedRequest;
    const fresh = await getProfile(userId, userEmail || profile.email);
    const email = userEmail || fresh.email;

    // Auto-accept pending staff invite if user just signed up after clicking confirmation link
    if (hasDatabase() && !(await getStaffContext(userId))?.membership) {
      const pool = getPool();
      const { rows } = await pool.query(
        `SELECT invite_code FROM business_staff
         WHERE lower(email) = lower($1) AND status = 'invited'
         LIMIT 1`,
        [email],
      );
      if (rows[0]?.invite_code) {
        try {
          await acceptStaffInvite(userId, email, rows[0].invite_code);
        } catch {
          // Auto-accept failed — user will need to enter code manually
        }
      }
    }

    const staffContext = await getStaffContext(userId);
    const staffActive = await hasActiveStaffAccess(userId);
    res.json({
      profile: fresh,
      subscriptionActive: isSubscriptionActive(fresh) || staffActive,
      isSuperAdmin: isSuperAdminEmail(email),
      staffContext,
      currencies: CURRENCIES,
    });
  } catch (err) {
    next(err);
  }
});

const patchSchema = z.object({
  preferred_currency: z.enum(CURRENCIES).optional(),
});

router.patch("/", requireAuth, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", parsed.error.message);
    }
    if (!parsed.data.preferred_currency) {
      throw new AppError(400, "VALIDATION_ERROR", "No updatable fields provided");
    }
    const profile = await updateProfile(userId, {
      preferred_currency: parsed.data.preferred_currency,
    });
    res.json({ profile, subscriptionActive: isSubscriptionActive(profile) });
  } catch (err) {
    next(err);
  }
});

export default router;
