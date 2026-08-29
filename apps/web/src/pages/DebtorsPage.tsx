import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Debtor } from "../types";
import { fmt } from "../lib/format";
import { tableStyle, tdStyle, thStyle } from "./SalesPage";

export function DebtorsPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [debtors, setDebtors] = useState<Debtor[]>([]);
  const [status, setStatus] = useState("all");
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: 24, color: "#FFF7E6" }}>Debtors</h1>
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.24)", color: "#FFF7E6", borderRadius: 10, padding: "8px 12px", fontSize: 13 }}>
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="paid">Paid</option>
        </select>
        <div style={{ marginLeft: "auto", fontSize: 16, fontWeight: 800, color: "#F2C14E" }}>Open balance: {fmt(totalOpen)}</div>
      </div>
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
            <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No debtors.</td></tr>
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
    </div>
  );
}
