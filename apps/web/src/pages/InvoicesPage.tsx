import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Invoice } from "../types";
import { fmt } from "../lib/format";
import { tableStyle, tdStyle, thStyle } from "./SalesPage";

const STATUS_COLORS: Record<string, string> = {
  draft: "#C9BCA2",
  sent: "#F2C14E",
  partial: "#18A979",
  paid: "#23C987",
};

export function InvoicesPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [status, setStatus] = useState("all");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const qs = status !== "all" ? `?status=${status}` : "";
      const res = await api<{ invoices: Invoice[] }>(`/api/business/invoices${qs}`, token);
      setInvoices(res.invoices);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const outstanding = invoices.reduce((s, i) => s + Number(i.balance), 0);

  const openPrint = (id: string) => {
    window.open(`https://finpa-business.fideantech.com/api/business/invoices/${id}/print`, "_blank", "noopener");
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: 24, color: "#FFF7E6" }}>Invoices</h1>
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.24)", color: "#FFF7E6", borderRadius: 10, padding: "8px 12px", fontSize: 13 }}>
          <option value="all">All</option>
          <option value="sent">Sent</option>
          <option value="partial">Partial</option>
          <option value="paid">Paid</option>
          <option value="draft">Draft</option>
        </select>
        <div style={{ marginLeft: "auto", fontSize: 15, fontWeight: 800, color: "#F2C14E" }}>Outstanding: {fmt(outstanding)}</div>
      </div>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}

      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Invoice #</th>
            <th style={thStyle}>Customer</th>
            <th style={thStyle}>Items</th>
            <th style={thStyle}>Date</th>
            <th style={thStyle}>Due</th>
            <th style={thStyle} align="right">Total</th>
            <th style={thStyle} align="right">Balance</th>
            <th style={thStyle}>Status</th>
            <th style={thStyle}></th>
          </tr>
        </thead>
        <tbody>
          {invoices.length === 0 ? (
            <tr><td colSpan={9} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No invoices yet. Create one from a sale in the mobile app, or via the API.</td></tr>
          ) : (
            invoices.map((inv) => (
              <tr key={inv.id}>
                <td style={{ ...tdStyle, fontWeight: 700 }}>{inv.invoice_number}</td>
                <td style={tdStyle}>{inv.customer_name}</td>
                <td style={tdStyle}>{inv.items.map((i) => i.description).join(", ")}</td>
                <td style={tdStyle}>{inv.invoice_date}</td>
                <td style={tdStyle}>{inv.due_date ?? "—"}</td>
                <td style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>{fmt(Number(inv.total_amount))}</td>
                <td style={{ ...tdStyle, textAlign: "right", color: Number(inv.balance) > 0 ? "#E26D5C" : "#23C987", fontWeight: 700 }}>{fmt(Number(inv.balance))}</td>
                <td style={{ ...tdStyle, color: STATUS_COLORS[inv.status] ?? "#FFF7E6", fontWeight: 700, textTransform: "capitalize" }}>{inv.status}</td>
                <td style={tdStyle}>
                  <button onClick={() => openPrint(inv.id)} style={{ background: "rgba(242,193,78,0.12)", border: "none", color: "#F2C14E", padding: "6px 10px", borderRadius: 8, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
                    🖨 Print
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div style={{ color: "#C9BCA2", fontSize: 12, marginTop: 12 }}>
        Print opens a printable invoice (browser print → save as PDF). Create invoices from sales in the mobile app.
      </div>
    </div>
  );
}
