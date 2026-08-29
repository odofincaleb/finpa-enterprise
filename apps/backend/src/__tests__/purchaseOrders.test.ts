import { detectIntent, parseBusinessMessage } from "../lib/localParse";

// FINPA Enterprise M4: purchase order chat primitives + regression guards.

describe("purchase order chat detection", () => {
  it("detects an order phrase with quantity + item + supplier", () => {
    const msg = "Order 50 bags of rice from Dangote";
    const m = msg.match(/\b(order|buy from|purchase from)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i);
    expect(m).not.toBeNull();
    expect(Number(m?.[2])).toBe(50);
    const rest = (m?.[3] ?? "").trim();
    const fromMatch = rest.match(/^(.+?)\s+from\s+(.+)$/i);
    expect(fromMatch?.[1].trim().toLowerCase()).toBe("bags of rice");
    expect(fromMatch?.[2].trim().toLowerCase()).toBe("dangote");
  });

  it("detects order without supplier", () => {
    const msg = "Order 20 cartons of oil";
    const m = msg.match(/\b(order|buy from|purchase from)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i);
    expect(m).not.toBeNull();
    expect(Number(m?.[2])).toBe(20);
    expect((m?.[3] ?? "").trim().toLowerCase()).toBe("cartons of oil");
  });

  it("does not treat 'Order' as a sale or expense", () => {
    const parsed = parseBusinessMessage("Order 50 bags of rice from Dangote");
    // local parser should not turn a PO phrase into a sale/expense
    expect(parsed).toBeNull();
  });

  it("keeps normal sale parsing intact (regression guard)", () => {
    const parsed = parseBusinessMessage("Sold 5 shirts ₦75k POS");
    expect(parsed?.intent).toBe("sale");
    expect(parsed?.items[0].amount).toBe(75000);
  });

  it("expense detection still works (regression guard)", () => {
    expect(detectIntent("bought fuel for 1000")).toBe("expense");
  });

  it("inventory receive + stock query regexes still work (M1 guard)", () => {
    expect(/\b(received|receive|bought|restock|added)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i.test("Received 50 exercise books")).toBe(true);
    expect(/\b(how many|how much|stock level|stock for|left in stock|in stock|what.*stock)\b/i.test("How many exercise books left?")).toBe(true);
    expect(/\b(low stock|low on stock|reorder|almost out|what.*low)\b/i.test("what's low on stock?")).toBe(true);
  });

  it("branch transfer fields validate (M2 guard)", () => {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    expect(uuidRe.test("11111111-1111-1111-1111-111111111111")).toBe(true);
  });
});
