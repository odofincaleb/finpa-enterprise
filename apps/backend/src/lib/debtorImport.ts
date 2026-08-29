// FINPA Enterprise — bulk debtor CSV import parsing + validation.
// The import file must have a header row with these columns:
//   customer_name, phone, total_amount, amount_paid, due_date, notes

export interface DebtorImportRow {
  row: number;
  customer_name: string;
  phone: string | null;
  total_amount: number;
  amount_paid: number;
  due_date: string | null;
  notes: string | null;
}

export interface DebtorImportError {
  row: number;
  message: string;
}

export interface DebtorImportResult {
  rows: DebtorImportRow[];
  errors: DebtorImportError[];
}

export const DEBTOR_CSV_HEADER = "customer_name,phone,total_amount,amount_paid,due_date,notes";
export const DEBTOR_CSV_COLUMNS = ["customer_name", "phone", "total_amount", "amount_paid", "due_date", "notes"];

export const DEBTOR_SAMPLE_CSV = `${DEBTOR_CSV_HEADER}
Adewale Ojo,08012345678,50000,0,2026-10-15,Term 1 school fees
Blessing Eze,08123456789,75000,25000,2026-10-15,
Chiamaka Nwosu,,30000,30000,,Fully paid - uniform
David Ibrahim,07098765432,120000,0,2026-11-30,
`;

/** Minimal RFC4180-ish CSV parser: quoted fields, commas, escapes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const src = text.replace(/^\uFEFF/, ""); // strip BOM
  while (i < src.length) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (c === ",") {
      row.push(field);
      field = "";
      i++;
      continue;
    }
    if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
      continue;
    }
    if (c === "\r") {
      i++;
      continue;
    }
    field += c;
    i++;
  }
  // trailing field without newline
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function parseAmount(value: string, row: number, field: string, errors: DebtorImportError[]): number | null {
  const clean = value.trim().replace(/[₦,]/g, "");
  if (clean === "") return null;
  const n = Number(clean);
  if (!Number.isFinite(n) || n < 0) {
    errors.push({ row, message: `${field} must be a non-negative number, got "${value.trim()}"` });
    return null;
  }
  return Math.round(n * 100) / 100;
}

function parseDate(value: string): string | null {
  const clean = value.trim();
  if (!clean) return null;
  // Accept YYYY-MM-DD or DD/MM/YYYY (common in Nigeria)
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const m = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

/**
 * Parse + validate the uploaded CSV text. Returns structured rows and per-row errors.
 * Rows with errors are NOT included in `rows` — the caller decides whether to
 * skip them or abort (we skip by default; the UI shows the errors).
 */
export function parseDebtorCsv(text: string): DebtorImportResult {
  const errors: DebtorImportError[] = [];
  const grid = parseCsv(text);
  if (grid.length < 2) {
    errors.push({ row: 1, message: "File is empty or missing a header row" });
    return { rows: [], errors };
  }

  const header = grid[0].map(normalizeHeader);
  // Require the essential columns; tolerate extra columns and reordered columns.
  const nameIdx = header.indexOf("customer_name");
  const amountIdx = header.indexOf("total_amount");
  if (nameIdx === -1 || amountIdx === -1) {
    errors.push({
      row: 1,
      message: `Missing required columns. Header must contain "customer_name" and "total_amount". Found: ${header.join(", ") || "(empty)"}`,
    });
    return { rows: [], errors };
  }
  const phoneIdx = header.indexOf("phone");
  const paidIdx = header.indexOf("amount_paid");
  const dueIdx = header.indexOf("due_date");
  const notesIdx = header.indexOf("notes");

  const get = (row: string[], idx: number) => (idx >= 0 ? (row[idx] ?? "").trim() : "");

  const rows: DebtorImportRow[] = [];
  for (let r = 1; r < grid.length; r++) {
    const raw = grid[r];
    const rowNum = r + 1;
    const customerName = get(raw, nameIdx);
    if (!customerName) {
      errors.push({ row: rowNum, message: "customer_name is required" });
      continue;
    }
    const total = parseAmount(get(raw, amountIdx), rowNum, "total_amount", errors);
    if (total === null) continue;
    const paid = parseAmount(get(raw, paidIdx), rowNum, "amount_paid", errors) ?? 0;
    const dueDate = parseDate(get(raw, dueIdx));
    if (get(raw, dueIdx) && !dueDate) {
      errors.push({ row: rowNum, message: `due_date must be YYYY-MM-DD or DD/MM/YYYY, got "${get(raw, dueIdx)}"` });
      continue;
    }
    rows.push({
      row: rowNum,
      customer_name: customerName,
      phone: get(raw, phoneIdx) || null,
      total_amount: total,
      amount_paid: paid,
      due_date: dueDate,
      notes: get(raw, notesIdx) || null,
    });
  }
  return { rows, errors };
}
