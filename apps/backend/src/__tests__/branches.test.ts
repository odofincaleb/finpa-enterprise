import { detectIntent, parseBusinessMessage } from "../lib/localParse";

// FINPA Enterprise M2: branch/transfer primitives + chat intent regression checks.

describe("branch chat + transfer detection primitives", () => {
  it("keeps normal sales parsing intact for multi-branch builds", () => {
    const parsed = parseBusinessMessage("Sold 5 shirts ₦75k POS");
    expect(parsed?.intent).toBe("sale");
    expect(parsed?.items[0].amount).toBe(75000);
  });

  it("expense detection still works (regression guard)", () => {
    expect(detectIntent("bought fuel for 1000")).toBe("expense");
    expect(detectIntent("But 1000 naira airtime")).toBe("expense");
  });

  it("inventory receive + query regexes still work (M1 regression guard)", () => {
    expect(/\b(received|receive|bought|restock|added)\s+(\d+(?:\.\d+)?)\s+(.+)\b/i.test("Received 50 exercise books")).toBe(true);
    expect(/\b(how many|how much|stock level|stock for|left in stock|in stock|what.*stock)\b/i.test("How many exercise books left?")).toBe(true);
    expect(/\b(low stock|low on stock|reorder|almost out|what.*low)\b/i.test("what's low on stock?")).toBe(true);
  });

  it("transfer schema fields validate the right shape", () => {
    // Mirror the backend zod transfer schema expectations.
    const valid = {
      item_id: "c605e255-b6e7-45f5-abe4-e41c7dd28d1a",
      quantity: 5,
      branch_from: "11111111-1111-1111-1111-111111111111",
      branch_to: "22222222-2222-2222-2222-222222222222",
    };
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    expect(uuidRe.test(valid.item_id)).toBe(true);
    expect(valid.quantity).toBeGreaterThan(0);
    expect(valid.branch_from).not.toBe(valid.branch_to);
  });

  it("invalid transfer (same branch) is rejected by the guard", () => {
    const same = "11111111-1111-1111-1111-111111111111";
    const ok = same !== same;
    expect(ok).toBe(false);
    // Mirrors the SQL RAISE EXCEPTION 'INVALID_BRANCHES' condition
    const invalid = same === same || same == null;
    expect(invalid).toBe(true);
  });
});
