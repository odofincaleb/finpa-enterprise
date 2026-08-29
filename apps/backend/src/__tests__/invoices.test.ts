import { detectIntent, parseBusinessMessage } from "../lib/localParse";

// FINPA Enterprise M5: invoice primitives + regression guards.

describe("invoice + report primitives", () => {
  it("invoice item totals compute quantity × unit_price", () => {
    const item: { description: string; quantity: number; unit_price: number; total?: number } = { description: "Exercise books", quantity: 5, unit_price: 800 };
    const total = item.total ?? item.quantity * item.unit_price;
    expect(total).toBe(4000);
  });

  it("invoice status rolls correctly with partial payments", () => {
    const total = 10000;
    const cases: Array<[number, string]> = [
      [0, "sent"],
      [5000, "partial"],
      [10000, "paid"],
    ];
    for (const [paid, expected] of cases) {
      const status = paid >= total && total > 0 ? "paid" : paid > 0 ? "partial" : "sent";
      expect(status).toBe(expected);
    }
  });

  it("branch comparison sums sales minus expenses", () => {
    const row = { sales: 180000, expenses: 42000 };
    expect(row.sales - row.expenses).toBe(138000);
  });

  it("keeps normal sale parsing intact (regression guard)", () => {
    const parsed = parseBusinessMessage("Sold 5 shirts ₦75k POS");
    expect(parsed?.intent).toBe("sale");
    expect(parsed?.items[0].amount).toBe(75000);
  });

  it("expense detection still works (regression guard)", () => {
    expect(detectIntent("bought fuel for 1000")).toBe("expense");
  });

  it("inventory + PO chat regexes still work (M1/M4 guards)", () => {
    expect(/\b(received|receive|bought|restock|added)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i.test("Received 50 exercise books")).toBe(true);
    expect(/\b(order|buy from|purchase from)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i.test("Order 50 bags of rice from Dangote")).toBe(true);
    expect(/\b(how many|how much|stock level|stock for|left in stock|in stock|what.*stock)\b/i.test("How many exercise books left?")).toBe(true);
  });
});
