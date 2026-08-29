import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Branch, Sale } from "../types";
import { fmt } from "../lib/format";

export function SalesPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [sales, setSales] = useState<Sale[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const qs = branchId ? `?branch_id=${encodeURIComponent(branchId)}` : "";
      const [s, br] = await Promise.all([
        api<{ sales: Sale[] }>(`/api/business/sales${qs}`, token),
        api<{ branches: Branch[] }>("/api/business/branches", token).catch(() => ({ branches: [] })),
      ]);
      setSales(s.sales);
      setBranches(br.branches);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token, branchId]);

  useEffect(() => {
    void load();
  }, [load]);

  const total = sales.reduce((sum, s) => sum + Number(s.amount), 0);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: 24, color: "#FFF7E6" }}>Sales</h1>
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} style={selectStyle}>
          <option value="">All branches (consolidated)</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <div style={{ marginLeft: "auto", fontSize: 16, fontWeight: 800, color: "#23C987" }}>Total: {fmt(total)}</div>
      </div>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}

      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Date</th>
            <th style={thStyle}>Item</th>
            <th style={thStyle}>Qty</th>
            <th style={thStyle}>Method</th>
            <th style={thStyle}>Customer</th>
            <th style={thStyle} align="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {sales.length === 0 ? (
            <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No sales recorded.</td></tr>
          ) : (
            sales.map((s) => (
              <tr key={s.id}>
                <td style={tdStyle}>{new Date(s.sold_at).toLocaleString()}</td>
                <td style={tdStyle}>{s.item_or_service || "—"}</td>
                <td style={tdStyle}>{s.quantity}</td>
                <td style={tdStyle}>{s.payment_method}</td>
                <td style={tdStyle}>{s.customer_name ?? "—"}</td>
                <td style={{ ...tdStyle, textAlign: "right", fontWeight: 800, color: "#23C987" }}>{fmt(Number(s.amount))}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  background: "#1E1710",
  borderRadius: 14,
  overflow: "hidden",
  border: "1px solid rgba(242,193,78,0.16)",
};
export const thStyle: React.CSSProperties = { textAlign: "left", padding: "10px 14px", color: "#F2C14E", fontSize: 12, fontWeight: 800, borderBottom: "1px solid rgba(242,193,78,0.24)" };
export const tdStyle: React.CSSProperties = { padding: "10px 14px", fontSize: 13, color: "#FFF7E6", borderBottom: "1px solid rgba(242,193,78,0.08)" };
export const selectStyle: React.CSSProperties = {
  background: "#1E1710", border: "1px solid rgba(242,193,78,0.24)", color: "#FFF7E6",
  borderRadius: 10, padding: "8px 12px", fontSize: 13, outline: "none",
};
