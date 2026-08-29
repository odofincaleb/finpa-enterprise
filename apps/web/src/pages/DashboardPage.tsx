import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Branch, DashboardSummary, InventoryLowStockItem } from "../types";
import { fmt } from "../lib/format";

export function DashboardPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [dash, setDash] = useState<DashboardSummary | null>(null);
  const [lowStock, setLowStock] = useState<InventoryLowStockItem[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [d, low, br] = await Promise.all([
        api<DashboardSummary>("/api/business/dashboard", token),
        api<{ items: InventoryLowStockItem[] }>("/api/business/inventory/items/low-stock", token).catch(() => ({ items: [] })),
        api<{ branches: Branch[] }>("/api/business/branches", token).catch(() => ({ branches: [] })),
      ]);
      setDash(d);
      setLowStock(low.items);
      setBranches(br.branches);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: 24, color: "#FFF7E6" }}>Dashboard</h1>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 16 }}>{error}</div> : null}

      {dash ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
            <StatCard label="Today's sales" value={fmt(dash.todaySales)} accent="#23C987" />
            <StatCard label="Today's expenses" value={fmt(dash.todayExpenses)} accent="#E26D5C" />
            <StatCard label="Estimated profit" value={fmt(dash.estimatedProfit)} accent="#F2C14E" />
            <StatCard label="Open debtors" value={String(dash.openDebtors)} accent="#18A979" />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16, marginTop: 20 }}>
            <Card title="Recent transactions">
              {dash.recentTransactions.length === 0 ? (
                <Empty text="No transactions yet. Record sales via the app chat." />
              ) : (
                dash.recentTransactions.slice(0, 8).map((t) => (
                  <div key={t.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(242,193,78,0.1)" }}>
                    <div>
                      <div style={{ fontSize: 14, color: "#FFF7E6" }}>{t.title}</div>
                      <div style={{ fontSize: 11, color: "#C9BCA2" }}>{t.payment_method} · {new Date(t.occurred_at).toLocaleString()}</div>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: t.kind === "sale" ? "#23C987" : "#E26D5C" }}>
                      {t.kind === "sale" ? "+" : "−"}{fmt(t.amount)}
                    </div>
                  </div>
                ))
              )}
            </Card>

            <Card title={`Low stock (${lowStock.length})`}>
              {lowStock.length === 0 ? (
                <Empty text="✅ Nothing below reorder level." />
              ) : (
                lowStock.slice(0, 8).map((i) => (
                  <div key={i.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(242,193,78,0.1)" }}>
                    <span style={{ fontSize: 14, color: "#FFF7E6" }}>{i.name}</span>
                    <span style={{ fontSize: 13, color: "#E26D5C", fontWeight: 700 }}>{i.current_stock} / reorder {i.reorder_level}</span>
                  </div>
                ))
              )}
            </Card>

            <Card title={`Branches (${branches.length})`}>
              {branches.length === 0 ? (
                <Empty text="No branches yet." />
              ) : (
                branches.map((b) => (
                  <div key={b.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(242,193,78,0.1)" }}>
                    <span style={{ fontSize: 14, color: "#FFF7E6" }}>{b.name}</span>
                    <span style={{ fontSize: 12, color: b.is_active ? "#23C987" : "#C9BCA2" }}>{b.is_active ? "● Active" : "○ Inactive"}</span>
                  </div>
                ))
              )}
            </Card>
          </div>
        </>
      ) : (
        <div style={{ color: "#C9BCA2" }}>Loading dashboard…</div>
      )}
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.16)", borderRadius: 14, padding: "18px 20px" }}>
      <div style={{ fontSize: 12, color: "#C9BCA2", fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 900, color: accent, marginTop: 6 }}>{value}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.16)", borderRadius: 14, padding: 18 }}>
      <div style={{ fontSize: 14, fontWeight: 800, color: "#F2C14E", marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div style={{ color: "#C9BCA2", fontSize: 13, padding: "12px 0" }}>{text}</div>;
}
