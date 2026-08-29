import { DEBTOR_SAMPLE_CSV, parseDebtorCsv } from "../lib/debtorImport";

// FINPA Enterprise: bulk debtor CSV import parser.

describe("debtor CSV import parser", () => {
  it("parses the sample template into 4 valid rows", () => {
    const result = parseDebtorCsv(DEBTOR_SAMPLE_CSV);
    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(4);
    expect(result.rows[0]).toMatchObject({
      row: 2,
      customer_name: "Adewale Ojo",
      phone: "08012345678",
      total_amount: 50000,
      amount_paid: 0,
      due_date: "2026-10-15",
      notes: "Term 1 school fees",
    });
  });

  it("handles quoted fields with commas", () => {
    const csv = `customer_name,phone,total_amount,amount_paid,due_date,notes
"Okafor, Chinedu",08011112222,45000,0,2026-11-01,"Uniform, books & bag"`;
    const result = parseDebtorCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.rows[0].customer_name).toBe("Okafor, Chinedu");
    expect(result.rows[0].notes).toBe("Uniform, books & bag");
  });

  it("rejects rows missing customer_name", () => {
    const csv = `customer_name,phone,total_amount,amount_paid,due_date,notes
,08011112222,45000,0,2026-11-01,`;
    const result = parseDebtorCsv(csv);
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0].message).toContain("customer_name is required");
  });

  it("rejects bad amount values", () => {
    const csv = `customer_name,phone,total_amount,amount_paid,due_date,notes
Adewale,0801,abc,0,,`;
    const result = parseDebtorCsv(csv);
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0].message).toContain("total_amount");
  });

  it("accepts Naira commas and currency symbols", () => {
    const csv = `customer_name,phone,total_amount,amount_paid,due_date,notes
Adewale,0801,"₦50,000","₦10,000",,`;
    const result = parseDebtorCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.rows[0].total_amount).toBe(50000);
    expect(result.rows[0].amount_paid).toBe(10000);
  });

  it("accepts DD/MM/YYYY dates and converts to ISO", () => {
    const csv = `customer_name,phone,total_amount,amount_paid,due_date,notes
Adewale,0801,10000,0,15/10/2026,`;
    const result = parseDebtorCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.rows[0].due_date).toBe("2026-10-15");
  });

  it("requires the essential header columns", () => {
    const csv = `name,phone,amount
Adewale,0801,5000`;
    const result = parseDebtorCsv(csv);
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0].message).toContain("Missing required columns");
  });

  it("tolerates reordered columns and BOM", () => {
    const csv = `\uFEFFtotal_amount,customer_name,notes
5000,"Eze, Blessing",school fees`;
    const result = parseDebtorCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.rows[0].customer_name).toBe("Eze, Blessing");
    expect(result.rows[0].total_amount).toBe(5000);
  });

  it("keeps normal sale parsing intact (regression guard)", () => {
    const { parseBusinessMessage } = require("../lib/localParse");
    const parsed = parseBusinessMessage("Sold 5 shirts ₦75k POS");
    expect(parsed?.intent).toBe("sale");
  });
});
