import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Branch, Expense } from "../types";
import { fmt } from "../lib/format";
import { selectStyle, tableStyle, tdStyle, thStyle } from "./SalesPage";

export function ExpensesPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const qs = branchId ? `?branch_id=${encodeURIComponent(branchId)}` : "";
      const [e, br] = await Promise.all([
        api<{ expenses: Expense[] }>(`/api/business/expenses${qs}`, token),
        api<{ branches: Branch[] }>("/api/business/branches", token).catch(() => ({ branches: [] })),
      ]);
      setExpenses(e.expenses);
      setBranches(br.branches);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token, branchId]);

  useEffect(() => {
    void load();
  }, [load]);

  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: 24, color: "#FFF7E6" }}>Expenses</h1>
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} style={selectStyle}>
          <option value="">All branches (consolidated)</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <div style={{ marginLeft: "auto", fontSize: 16, fontWeight: 800, color: "#E26D5C" }}>Total: {fmt(total)}</div>
      </div>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}

      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Date</th>
            <th style={thStyle}>Category</th>
            <th style={thStyle}>Method</th>
            <th style={thStyle}>Notes</th>
            <th style={thStyle} align="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {expenses.length === 0 ? (
            <tr><td colSpan={5} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No expenses recorded.</td></tr>
          ) : (
            expenses.map((e) => (
              <tr key={e.id}>
                <td style={tdStyle}>{new Date(e.incurred_at).toLocaleString()}</td>
                <td style={tdStyle}>{e.category}</td>
                <td style={tdStyle}>{e.payment_method}</td>
                <td style={tdStyle}>{e.notes ?? "—"}</td>
                <td style={{ ...tdStyle, textAlign: "right", fontWeight: 800, color: "#E26D5C" }}>{fmt(Number(e.amount))}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
