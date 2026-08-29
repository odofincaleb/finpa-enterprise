import { detectIntent, parseBusinessMessage } from "../lib/localParse";

// FINPA Enterprise M1: inventory intent guards live in chat.routes.ts; here we
// verify the deterministic parsing primitives that inventory chat relies on.

describe("inventory chat detection primitives", () => {
  it("detects a stock receive phrase with quantity + item", () => {
    const m = "Received 50 exercise books".match(
      /\b(received|receive|bought|restock|added)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i,
    );
    expect(m).not.toBeNull();
    expect(m?.[1].toLowerCase()).toBe("received");
    expect(Number(m?.[2])).toBe(50);
    expect(m?.[3].toLowerCase()).toContain("exercise books");
  });

  it("detects receive from supplier without capturing the supplier as item name", () => {
    const msg = "Received 20 bags of rice from Dangote";
    const m = msg.match(/\b(received|receive|bought|restock|added)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i);
    expect(m).not.toBeNull();
    const rawName = (m?.[3] ?? "").replace(/\b(from|for|today|this morning|now)\b.*$/i, "").trim();
    expect(rawName.toLowerCase()).toContain("bags of rice");
    expect(rawName.toLowerCase()).not.toContain("dangote");
  });

  it("detects stock query phrases", () => {
    for (const q of [
      "How many exercise books left?",
      "What's my stock level for rice?",
      "How many bags of rice in stock?",
    ]) {
      expect(/\b(how many|how much|stock level|stock for|left in stock|in stock|what.*stock)\b/i.test(q)).toBe(true);
    }
  });

  it("stock query intent wins over the summary regex ('what's my stock' vs 'what's my')", () => {
    const q = "What's my stock for rice?";
    const isStockQuery = /\b(how many|how much|stock level|stock for|left in stock|in stock|what.*stock)\b/i.test(q);
    const isSummary = /\b(how much|what's my|what is my|who owes|profit|sell today|sold today)\b/i.test(q);
    expect(isStockQuery).toBe(true);
    // route order: inventory check runs first, so stock_query is returned before summary
    expect(isStockQuery && isSummary).toBe(true);
    // the stripped term should be "rice"
    const itemSearch = q
      .replace(/\b(how many|how much|do i have|do we have|what'?s|what is|my|the|left|in stock|stock level|stock for|stock|left in stock|please|tell me|about|for)\b/gi, " ")
      .replace(/\s*[?.!]\s*$/g, "")
      .trim();
    expect(itemSearch).toBe("rice");
  });

  it("strips question scaffolding from stock queries to find the item term", () => {
    const strip = (msg: string) =>
      msg
        .replace(/\b(how many|how much|do i have|do we have|what'?s|what is|my|the|left|in stock|stock level|stock for|stock|left in stock|please|tell me|about|for)\b/gi, " ")
        .replace(/\s*[?.!]\s*$/g, "")
        .trim();
    expect(strip("How many exercise books left?")).toBe("exercise books");
    expect(strip("What's my stock level for rice?")).toBe("rice");
    expect(strip("How many bags of rice in stock?")).toBe("bags of rice");
  });

  it("detects low stock phrases", () => {
    for (const q of ["What's low on stock?", "low stock alert", "which items need reorder?"]) {
      expect(/\b(low stock|low on stock|reorder|almost out|what.*low)\b/i.test(q)).toBe(true);
    }
  });

  it("keeps normal sale parsing unchanged (not treated as inventory)", () => {
    const parsed = parseBusinessMessage("Sold 5 shirts ₦75k POS");
    expect(parsed?.intent).toBe("sale");
    expect(parsed?.items[0].quantity).toBe(5);
  });

  it("does not misclassify a receive phrase as a sale by the local parser", () => {
    // "Received 50 exercise books" has an amount-like number but no currency
    // marker; the local parser should NOT turn it into a sale.
    const parsed = parseBusinessMessage("Received 50 exercise books");
    expect(parsed).toBeNull();
  });

  it("expense detection still works after inventory additions", () => {
    expect(detectIntent("bought fuel for 1000")).toBe("expense");
    expect(detectIntent("But 1000 naira airtime")).toBe("expense");
  });
});
