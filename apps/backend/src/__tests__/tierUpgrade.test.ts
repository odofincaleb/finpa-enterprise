import { generateActivationCode, isDemoPinCode } from "../lib/securePin";
import { BUSINESS_PAYSTACK_PLANS } from "../services/payments";

// FINPA Enterprise M6: tier upgrade path primitives.

describe("enterprise tier upgrade path", () => {
  it("generates ENT- prefixed PINs for enterprise tier", () => {
    const code = generateActivationCode("enterprise");
    expect(code).toMatch(/^ENT-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });

  it("generates BUS- prefixed PINs for business tier (default)", () => {
    expect(generateActivationCode()).toMatch(/^BUS-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(generateActivationCode("business")).toMatch(/^BUS-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });

  it("demo PIN detection still works", () => {
    expect(isDemoPinCode("BUS-DEMO-0001")).toBe(true);
    expect(isDemoPinCode("ENT-ABCD-EFGH")).toBe(false);
  });

  it("enterprise plans exist for NGN and USD with correct pricing", () => {
    const ngn = BUSINESS_PAYSTACK_PLANS.enterprise_monthly_ngn;
    expect(ngn.tier).toBe("enterprise");
    expect(ngn.amountSubunits).toBe(1_000_000); // ₦10,000
    expect(BUSINESS_PAYSTACK_PLANS.enterprise_annual_ngn.amountSubunits).toBe(9_000_000); // ₦90,000
    expect(BUSINESS_PAYSTACK_PLANS.enterprise_launch_annual_ngn.amountSubunits).toBe(7_000_000); // ₦70,000
    expect(BUSINESS_PAYSTACK_PLANS.enterprise_monthly_usd.amountSubunits).toBe(2_499); // $24.99
    expect(BUSINESS_PAYSTACK_PLANS.enterprise_annual_usd.amountSubunits).toBe(19_900); // $199
  });

  it("business plans remain unchanged (no accidental price change)", () => {
    expect(BUSINESS_PAYSTACK_PLANS.monthly_ngn.amountSubunits).toBe(300_000);
    expect(BUSINESS_PAYSTACK_PLANS.monthly_ngn.tier).toBe("business");
    expect(BUSINESS_PAYSTACK_PLANS.launch_annual_ngn.amountSubunits).toBe(2_000_000);
  });

  it("keeps normal sale parsing intact (regression guard)", () => {
    const { parseBusinessMessage } = require("../lib/localParse");
    const parsed = parseBusinessMessage("Sold 5 shirts ₦75k POS");
    expect(parsed?.intent).toBe("sale");
  });
});
