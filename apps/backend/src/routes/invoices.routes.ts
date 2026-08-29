import { Router } from "express";
import { z } from "zod";
import { AuthedRequest, canManageBusinessRecords, canViewBusiness, requireAuth, requireSubscription, requireEnterpriseTier } from "../middleware/auth";
import { AppError } from "../lib/errors";
import {
  pgBranchComparison,
  pgCreateInvoice,
  pgCreateInvoiceFromSale,
  pgDeleteInvoice,
  pgGetInvoice,
  pgListInvoices,
  pgUpdateInvoice,
} from "../services/pgStore";

const router = Router();

const invoiceItemSchema = z.object({
  description: z.string().min(1).max(200),
  quantity: z.number().positive(),
  unit_price: z.number().min(0),
  total: z.number().min(0).optional(),
}).transform((v) => ({ ...v, total: v.total ?? v.quantity * v.unit_price }));

const invoiceSchema = z.object({
  customer_name: z.string().min(1).max(120),
  customer_email: z.string().email().max(120).nullable().optional(),
  customer_phone: z.string().max(40).nullable().optional(),
  items: z.array(invoiceItemSchema).min(1),
  amount_paid: z.number().min(0).optional(),
  status: z.enum(["draft", "sent", "paid", "partial"]).optional(),
  invoice_date: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
  payment_terms: z.string().max(120).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  sale_id: z.string().uuid().nullable().optional(),
});

// GET /api/business/invoices?status=&limit=
router.get("/", requireAuth, requireSubscription, requireEnterpriseTier, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const invoices = await pgListInvoices(userId, { status, limit });
    res.json({ invoices });
  } catch (err) {
    next(err);
  }
});

// POST /api/business/invoices
router.post("/", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = invoiceSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid invoice");
    const invoice = await pgCreateInvoice(userId, parsed.data);
    res.status(201).json({ invoice });
  } catch (err) {
    next(err);
  }
});

// POST /api/business/invoices/from-sale/:saleId
router.post("/from-sale/:saleId", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const invoice = await pgCreateInvoiceFromSale(userId, req.params.saleId);
    res.status(201).json({ invoice });
  } catch (err) {
    next(err);
  }
});

// GET /api/business/invoices/branches  (branch comparison report)
router.get("/branches", requireAuth, requireSubscription, requireEnterpriseTier, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const rows = await pgBranchComparison(userId);
    res.json({ branches: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/business/invoices/:id
router.get("/:id", requireAuth, requireSubscription, requireEnterpriseTier, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const invoice = await pgGetInvoice(userId, req.params.id);
    res.json({ invoice });
  } catch (err) {
    next(err);
  }
});

// GET /api/business/invoices/:id/print  (printable HTML invoice)
router.get("/:id/print", requireAuth, requireSubscription, requireEnterpriseTier, canViewBusiness, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const invoice = await pgGetInvoice(userId, req.params.id);
    const lines = invoice.items
      .map(
        (i) => `<tr>
          <td style="padding:10px 0;border-bottom:1px solid #eee">${escapeHtml(i.description)}</td>
          <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:center">${i.quantity}</td>
          <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right">₦${Number(i.unit_price).toLocaleString()}</td>
          <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right">₦${Number(i.total ?? i.quantity * i.unit_price).toLocaleString()}</td>
        </tr>`,
      )
      .join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${invoice.invoice_number}</title>
      <style>body{font-family:Inter,Arial,sans-serif;color:#111;max-width:720px;margin:40px auto;padding:0 20px}
      h1{font-size:26px;margin:0}.muted{color:#666;font-size:13px}table{width:100%;border-collapse:collapse;margin-top:20px}
      th{text-align:left;font-size:12px;color:#666;border-bottom:2px solid #333;padding:8px 0}
      .total{font-size:18px;font-weight:800;margin-top:16px;text-align:right}
      .paid{color:#0a7a53;font-weight:700}.due{color:#b84635;font-weight:700}
      @media print{body{margin:10px}}</style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:flex-start">
        <div><h1>FINPA <span style="color:#b47a10">Enterprise</span></h1>
        <div class="muted">${invoice.invoice_number} · ${invoice.invoice_date}</div></div>
        <div style="text-align:right"><div style="font-weight:800;font-size:18px">INVOICE</div>
        <div class="muted">Due: ${invoice.due_date ?? "—"}</div></div>
      </div>
      <div style="margin-top:24px"><div style="font-weight:700">Bill to</div>
      <div>${escapeHtml(invoice.customer_name)}</div>
      ${invoice.customer_email ? `<div class="muted">${escapeHtml(invoice.customer_email)}</div>` : ""}
      ${invoice.customer_phone ? `<div class="muted">${escapeHtml(invoice.customer_phone)}</div>` : ""}</div>
      <table><thead><tr><th>Description</th><th style="text-align:center">Qty</th><th style="text-align:right">Unit</th><th style="text-align:right">Total</th></tr></thead>
      <tbody>${lines}</tbody></table>
      <div class="total">Total: ₦${Number(invoice.total_amount).toLocaleString()}</div>
      <div style="text-align:right;margin-top:8px">Paid: ₦${Number(invoice.amount_paid).toLocaleString()} <span class="paid">(balance ₦${Number(invoice.balance).toLocaleString()})</span></div>
      <div style="text-align:right;margin-top:4px">Status: <span class="${invoice.status === "paid" ? "paid" : invoice.status === "partial" ? "due" : ""}">${invoice.status.toUpperCase()}</span></div>
      ${invoice.notes ? `<div class="muted" style="margin-top:16px">${escapeHtml(invoice.notes)}</div>` : ""}
      <div style="margin-top:32px;font-size:11px;color:#999">FINPA Enterprise · Fidean Technologies · chat-first business tools</div>
      <script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>
      </body></html>`;
    res.type("html").send(html);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/business/invoices/:id  (mark paid/partial, edit)
router.patch("/:id", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    const parsed = invoiceSchema.partial().safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid invoice update");
    const invoice = await pgUpdateInvoice(userId, req.params.id, parsed.data);
    res.json({ invoice });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/business/invoices/:id
router.delete("/:id", requireAuth, requireSubscription, requireEnterpriseTier, canManageBusinessRecords, async (req, res, next) => {
  try {
    const { userId } = req as AuthedRequest;
    await pgDeleteInvoice(userId, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

function escapeHtml(v: string): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default router;