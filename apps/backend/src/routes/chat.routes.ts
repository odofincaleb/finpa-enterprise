import { Router } from "express";
import { z } from "zod";
import { AuthedRequest, canRecordBusiness, requireAuth, requireSubscription } from "../middleware/auth";
import { chatExpenseLimiter } from "../middleware/rateLimit";
import { extractBusinessChat } from "../services/openrouter";
import {
  createDebtor,
  createExpense,
  createSale,
  getBusinessProfile,
  getDashboard,
} from "../services/database";
import { AppError } from "../lib/errors";
import { parseBusinessMessage } from "../lib/localParse";
import {
  pgApplyStockMovement,
  pgCreateInventoryItem,
  pgCreatePurchaseOrder,
  pgCreateSupplier,
  pgFindInventoryItemByName,
  pgFindSupplierByName,
  pgListInventoryItems,
  pgListLowStockItems,
} from "../services/pgStore";
import type { CurrencyCode } from "../types/transaction";

const router = Router();
const DEFAULT_CATS = [
  "Rent",
  "Utilities",
  "Salaries",
  "Inventory",
  "Transport",
  "Marketing",
  "Repairs",
  "Food & Drinks",
  "Miscellaneous",
];

const bodySchema = z.object({
  message: z.string().min(1).max(2000),
  categories: z.array(z.string().min(1).max(64)).max(40).optional(),
});

function methodOf(raw?: string): "cash" | "pos" | "transfer" | "credit" {
  if (!raw) return "cash";
  if (/pos/i.test(raw)) return "pos";
  if (/transfer/i.test(raw)) return "transfer";
  if (/credit/i.test(raw)) return "credit";
  return "cash";
}

async function applyParsed(
  userId: string,
  parsed: NonNullable<ReturnType<typeof parseBusinessMessage>>,
) {
  const sales = [];
  const expenses = [];
  let debtor = null;
  if (parsed.intent === "debtor" && parsed.debtor_name && parsed.debtor_total != null) {
    debtor = await createDebtor(userId, {
      customer_name: parsed.debtor_name,
      total_amount: parsed.debtor_total,
      amount_paid: parsed.debtor_paid ?? 0,
      notes: parsed.items[0]?.notes ?? null,
    });
  } else if (parsed.intent === "expense") {
    for (const item of parsed.items) {
      expenses.push(
        await createExpense(userId, {
          amount: item.amount,
          category: item.category || "Miscellaneous",
          payment_method: methodOf(item.payment_method),
          notes: item.notes,
        }),
      );
    }
  } else {
    for (const item of parsed.items) {
      sales.push(
        await createSale(userId, {
          amount: item.amount,
          item_or_service: item.item_or_service || "Sale",
          payment_method: methodOf(item.payment_method),
          customer_name: item.customer_name ?? null,
          quantity: item.quantity ?? 1,
          notes: item.notes,
        }),
      );
    }
  }
  return { sales, expenses, debtor };
}

async function handleChat(req: Parameters<typeof requireAuth>[0], res: import("express").Response) {
  const { userId, profile } = req as AuthedRequest;
  const parsedBody = bodySchema.safeParse(req.body);
  if (!parsedBody.success) {
    throw new AppError(400, "VALIDATION_ERROR", "message is required");
  }

  const biz = await getBusinessProfile(userId);
  if (!biz) {
    res.json({
      ok: false,
      action: "clarify",
      summary: "Set up your business profile first, then I can log sales and expenses.",
    });
    return;
  }

  const message = parsedBody.data.message;
  const categories = parsedBody.data.categories?.length
    ? parsedBody.data.categories
    : DEFAULT_CATS;

  const currency = (profile.preferred_currency || "NGN") as CurrencyCode;

  // ===== Inventory intents (deterministic, chat-first DNA) =====
  // Must run BEFORE the summary regex: "what's my stock for X?" also matches "what's my".
  // Low-stock must run BEFORE the generic stock query ("what's low on stock?" contains "stock").
  // 1) Low-stock alerts: "What's low on stock?" / "low stock"
  if (/\b(low stock|low on stock|reorder|almost out|what.*low)\b/i.test(message)) {
    const low = await pgListLowStockItems(userId);
    if (!low.length) {
      res.json({
        ok: true,
        action: "inventory",
        intent: "low_stock",
        summary: "✅ No items are below their reorder level.",
        items: [],
      });
      return;
    }
    res.json({
      ok: true,
      action: "inventory",
      intent: "low_stock",
      summary: `⚠️ Low stock: ${low.map((i) => `${i.name} (${i.current_stock} ${i.unit}, reorder ${i.reorder_level})`).join(" · ")}`,
      items: low,
    });
    return;
  }

  // 2) Stock level query: "How many exercise books left?" / "What's my stock for rice?"
  if (/\b(how many|how much|stock level|stock for|left in stock|in stock|what.*stock)\b/i.test(message)) {
    // Strip question scaffolding to extract the item search term:
    // "How many exercise books left?" -> "exercise books"
    const itemSearch = message
      .replace(/\b(how many|how much|do i have|do we have|what'?s|what is|my|the|left|in stock|stock level|stock for|stock|left in stock|please|tell me|about|for)\b/gi, " ")
      .replace(/\s*[?.!]\s*$/g, "")
      .trim();
    const items = await pgListInventoryItems(userId, { search: itemSearch || message });
    if (!items.length) {
      res.json({
        ok: true,
        action: "inventory",
        intent: "stock_query",
        summary: "I don't have that item in inventory yet. Say 'Received 50 exercise books' to add stock, or tell me the item name.",
        items: [],
      });
      return;
    }
    const lines = items.slice(0, 8).map(
      (i) => `${i.name}: ${i.current_stock} ${i.unit}${i.reorder_level > 0 ? ` (reorder at ${i.reorder_level})` : ""}`,
    );
    const low = items.filter((i) => i.reorder_level > 0 && i.current_stock <= i.reorder_level);
    res.json({
      ok: true,
      action: "inventory",
      intent: "stock_query",
      summary: `Stock: ${lines.join(" · ")}${low.length ? ` ⚠️ ${low.map((i) => i.name).join(", ")} need reordering` : ""}`,
      items,
    });
    return;
  }

  // 3) Stock receive: "Received 50 exercise books" / "Receive 20 bags of rice"
  if (/\b(received|receive|bought|restock|added)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i.test(message)) {
    const m = message.match(/\b(received|receive|bought|restock|added)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i);
    if (m) {
      const qty = Number(m[2]);
      const rawName = m[3].replace(/\b(from|for|today|this morning|now)\b.*$/i, "").trim();
      if (qty > 0 && rawName) {
        const existing = await pgFindInventoryItemByName(userId, rawName);
        const item = existing ?? (await pgCreateInventoryItem(userId, { name: rawName }));
        const updated = await pgApplyStockMovement(userId, {
          item_id: item.id,
          movement_type: "receive",
          quantity: qty,
          notes: message,
        });
        res.json({
          ok: true,
          action: "inventory",
          intent: "receive",
          summary: `Received ${qty} ${updated.unit} of ${updated.name}. New stock: ${updated.current_stock} ${updated.unit}.`,
          item: updated,
          received: qty,
        });
        return;
      }
    }
  }

  // 4) Purchase order: "Order 50 bags of rice from Dangote" / "Order 20 cartons of oil from Zenith"
  if (/\b(order|buy from|purchase from)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i.test(message)) {
    const m = message.match(/\b(order|buy from|purchase from)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i);
    if (m) {
      const qty = Number(m[2]);
      const rest = m[3].trim();
      // Split supplier: "50 bags of rice from Dangote" -> item "bags of rice", supplier "Dangote"
      const fromMatch = rest.match(/^(.+?)\s+from\s+(.+)$/i);
      const itemName = (fromMatch ? fromMatch[1] : rest).trim();
      const supplierName = fromMatch ? fromMatch[2].trim() : null;
      if (qty > 0 && itemName) {
        let supplierId: string | null = null;
        if (supplierName) {
          let supplier = await pgFindSupplierByName(userId, supplierName);
          if (!supplier) supplier = await pgCreateSupplier(userId, { name: supplierName });
          supplierId = supplier.id;
        }
        const order = await pgCreatePurchaseOrder(userId, {
          supplier_id: supplierId,
          notes: message,
          items: [{ item_name: itemName, quantity_ordered: qty, unit_price: 0 }],
        });
        res.json({
          ok: true,
          action: "purchase_order",
          intent: "purchase_order",
          summary: `📋 Created ${order.po_number}: ${qty} × ${itemName}${supplierName ? ` from ${supplierName}` : ""}. Status: pending.`,
          purchaseOrder: order,
        });
        return;
      }
    }
  }

  // Deterministic summary (runs after inventory so stock queries win the match)
  if (/\b(how much|what's my|what is my|who owes|profit|sell today|sold today)\b/i.test(message)) {
    const dash = await getDashboard(userId, "today");
    res.json({
      ok: true,
      action: "summary",
      intent: "summary",
      summary: `Today: sales ₦${dash.todaySales.toLocaleString("en-NG")}, expenses ₦${dash.todayExpenses.toLocaleString("en-NG")}, profit ₦${dash.estimatedProfit.toLocaleString("en-NG")}. Open debtors: ${dash.openDebtors}.`,
      dashboard: dash,
    });
    return;
  }

  // AI-first: natural language understanding primary
  let ai;
  try {
    ai = await extractBusinessChat(message, currency, categories);
  } catch {
    ai = null;
  }

  if (ai && ai.action !== "clarify") {
    if (ai.action === "summary" || ai.intent === "summary") {
      const dash = await getDashboard(userId, "today");
      res.json({
        ok: true,
        action: "summary",
        intent: "summary",
        summary: ai.summary,
        dashboard: dash,
      });
      return;
    }

    if (ai.intent === "debtor" && ai.debtor?.customer_name) {
      const debtor = await createDebtor(userId, {
        customer_name: ai.debtor.customer_name,
        total_amount: ai.debtor.total_amount,
        amount_paid: ai.debtor.amount_paid ?? 0,
        notes: ai.debtor.notes ?? message,
      });
      res.json({ ok: true, action: "create", intent: "debtor", summary: ai.summary, debtor });
      return;
    } else if (ai.intent === "expense" || (ai.items[0]?.category && !/\bsold|sale\b/i.test(message))) {
      const expenses = [];
      for (const item of ai.items) {
        expenses.push(
          await createExpense(userId, {
            amount: item.amount,
            category: item.category || "Miscellaneous",
            payment_method: methodOf(item.payment_method),
            notes: item.notes || message,
          }),
        );
      }
      res.json({
        ok: true,
        action: "create",
        intent: "expense",
        summary: ai.summary,
        expense: expenses[0] ?? null,
        expenses,
      });
      return;
    }

    const sales = [];
    for (const item of ai.items) {
      sales.push(
        await createSale(userId, {
          amount: item.amount,
          item_or_service: item.item_or_service || "Sale",
          payment_method: methodOf(item.payment_method),
          customer_name: item.customer_name ?? null,
          quantity: item.quantity ?? 1,
          notes: item.notes || message,
        }),
      );
    }
    res.json({
      ok: true,
      action: "create",
      intent: "sale",
      summary: ai.summary,
      sale: sales[0] ?? null,
      sales,
    });
    return;
  }

  // Fallback: local deterministic parser when AI is unavailable
  const local = parseBusinessMessage(message);
  if (local) {
    const created = await applyParsed(userId, local);
    res.json({
      ok: true,
      action: "create",
      intent: local.intent,
      summary: local.summary,
      sale: created.sales[0] ?? null,
      sales: created.sales,
      expense: created.expenses[0] ?? null,
      expenses: created.expenses,
      debtor: created.debtor,
    });
    return;
  }

  res.json({
    ok: false,
    action: "clarify",
    summary: "I didn't understand that. Try: Sold 5 shirts ₦75k POS",
  });
}

router.post("/", chatExpenseLimiter, requireAuth, requireSubscription, canRecordBusiness, async (req, res, next) => {
  try {
    await handleChat(req, res);
  } catch (err) {
    next(err);
  }
});

export default router;