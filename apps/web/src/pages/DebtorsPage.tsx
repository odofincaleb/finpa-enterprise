import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Debtor } from "../types";
import { fmt } from "../lib/format";
import { tableStyle, tdStyle, thStyle } from "./SalesPage";

interface ImportResult {
  parsedRows: number;
  validationErrors: Array<{ row: number; message: string }>;
  created: number;
  skipped: number;
}

export function DebtorsPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [debtors, setDebtors] = useState<Debtor[]>([]);
  const [status, setStatus] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api<{ debtors: Debtor[] }>(`/api/business/debtors?status=${status}`, token);
      setDebtors(res.debtors);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalOpen = debtors.filter((d) => d.status !== "paid").reduce((s, d) => s + Number(d.balance), 0);

  const downloadTemplate = () => {
    window.open("https://finpa-business.fideantech.com/api/business/debtors/import-template", "_blank", "noopener");
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    setError(null);
    try {
      const text = await file.text();
      const res = await api<ImportResult>("/api/business/debtors/import", token, { method: "POST", body: { csv: text } });
      setImportResult(res);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: 24, color: "#FFF7E6" }}>Debtors</h1>
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.24)", color: "#FFF7E6", borderRadius: 10, padding: "8px 12px", fontSize: 13 }}>
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="paid">Paid</option>
        </select>
        <button
          onClick={downloadTemplate}
          style={{ background: "rgba(242,193,78,0.12)", border: "1px solid rgba(242,193,78,0.3)", color: "#F2C14E", padding: "8px 12px", borderRadius: 10, fontWeight: 700, fontSize: 13, cursor: "pointer" }}
        >
          ⬇ Download CSV template
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={importing}
          style={{ background: importing ? "rgba(242,193,78,0.3)" : "rgba(35,201,135,0.15)", border: "1px solid rgba(35,201,135,0.4)", color: "#23C987", padding: "8px 12px", borderRadius: 10, fontWeight: 700, fontSize: 13, cursor: importing ? "wait" : "pointer" }}
        >
          {importing ? "Importing…" : "📥 Import CSV"}
        </button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: "none" }} onChange={(e) => onFile(e.target.files?.[0])} />
        <div style={{ marginLeft: "auto", fontSize: 16, fontWeight: 800, color: "#F2C14E" }}>Open balance: {fmt(totalOpen)}</div>
      </div>

      {importResult ? (
        <div style={{ background: "#1E1710", border: "1px solid rgba(35,201,135,0.3)", borderRadius: 12, padding: "14px 16px", marginBottom: 16, fontSize: 13 }}>
          <div style={{ fontWeight: 800, color: "#23C987", marginBottom: 4 }}>
            Import finished: <b>{importResult.created}</b> created · <b>{importResult.skipped}</b> skipped · {importResult.parsedRows} valid rows
          </div>
          {importResult.validationErrors.length > 0 ? (
            <div style={{ color: "#E26D5C", marginTop: 6, maxHeight: 120, overflowY: "auto" }}>
              {importResult.validationErrors.slice(0, 10).map((e, i) => (
                <div key={i}>Row {e.row}: {e.message}</div>
              ))}
              {importResult.validationErrors.length > 10 ? <div>…and {importResult.validationErrors.length - 10} more</div> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}

      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Customer</th>
            <th style={thStyle}>Phone</th>
            <th style={thStyle}>Total</th>
            <th style={thStyle}>Paid</th>
            <th style={thStyle}>Balance</th>
            <th style={thStyle}>Due</th>
            <th style={thStyle}>Status</th>
          </tr>
        </thead>
        <tbody>
          {debtors.length === 0 ? (
            <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No debtors. Use “Download CSV template” to see the file format, then “Import CSV” to bulk-add.</td></tr>
          ) : (
            debtors.map((d) => (
              <tr key={d.id}>
                <td style={tdStyle}>{d.customer_name}</td>
                <td style={tdStyle}>{d.phone ?? "—"}</td>
                <td style={tdStyle}>{fmt(Number(d.total_amount))}</td>
                <td style={tdStyle}>{fmt(Number(d.amount_paid))}</td>
                <td style={{ ...tdStyle, fontWeight: 800, color: Number(d.balance) > 0 ? "#E26D5C" : "#23C987" }}>{fmt(Number(d.balance))}</td>
                <td style={tdStyle}>{d.due_date ?? "—"}</td>
                <td style={tdStyle}>{d.status}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div style={{ color: "#C9BCA2", fontSize: 12, marginTop: 12 }}>
        CSV columns: <code>customer_name</code> (required), <code>phone</code>, <code>total_amount</code> (required), <code>amount_paid</code>, <code>due_date</code> (YYYY-MM-DD or DD/MM/YYYY), <code>notes</code>.
        Each imported debtor is recorded as a credit sale in your ledger.
      </div>
    </div>
  );
}
