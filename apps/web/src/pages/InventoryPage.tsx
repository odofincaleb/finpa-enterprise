import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Branch, InventoryItem, InventoryLowStockItem } from "../types";
import { fmt, fmtQty } from "../lib/format";
import { tableStyle, tdStyle, thStyle } from "./SalesPage";

export function InventoryPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [low, setLow] = useState<InventoryLowStockItem[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [inv, l, br] = await Promise.all([
        api<{ items: InventoryItem[] }>("/api/business/inventory/items?include_inactive=true", token),
        api<{ items: InventoryLowStockItem[] }>("/api/business/inventory/items/low-stock", token).catch(() => ({ items: [] })),
        api<{ branches: Branch[] }>("/api/business/branches", token).catch(() => ({ branches: [] })),
      ]);
      setItems(inv.items);
      setLow(l.items);
      setBranches(br.branches);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const lowIds = new Set(low.map((i) => i.id));
  const branchName = (id: string | null) => branches.find((b) => b.id === id)?.name ?? "—";

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: 24, color: "#FFF7E6" }}>Inventory</h1>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}
      {low.length > 0 ? (
        <div style={{ background: "rgba(226,109,92,0.12)", border: "1px solid rgba(226,109,92,0.35)", borderRadius: 12, padding: "12px 16px", marginBottom: 14 }}>
          <b style={{ color: "#E26D5C" }}>Low stock ({low.length}):</b>{" "}
          <span style={{ color: "#FFF7E6", fontSize: 13 }}>{low.map((i) => `${i.name} (${fmtQty(i.current_stock)}/${fmtQty(i.reorder_level)})`).join(" · ")}</span>
        </div>
      ) : null}

      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Item</th>
            <th style={thStyle}>Category</th>
            <th style={thStyle}>Branch</th>
            <th style={thStyle} align="right">Stock</th>
            <th style={thStyle} align="right">Reorder</th>
            <th style={thStyle} align="right">Cost</th>
            <th style={thStyle} align="right">Sell</th>
            <th style={thStyle}>Status</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr><td colSpan={8} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No inventory items yet.</td></tr>
          ) : (
            items.map((i) => (
              <tr key={i.id}>
                <td style={tdStyle}>{i.name}</td>
                <td style={tdStyle}>{i.category}</td>
                <td style={tdStyle}>{branchName(i.branch_id)}</td>
                <td style={{ ...tdStyle, textAlign: "right", fontWeight: 800, color: lowIds.has(i.id) ? "#E26D5C" : "#23C987" }}>{fmtQty(i.current_stock)}</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{fmtQty(i.reorder_level)}</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{fmt(Number(i.cost_price))}</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{fmt(Number(i.selling_price))}</td>
                <td style={tdStyle}>{lowIds.has(i.id) ? "⚠️ LOW" : i.is_active ? "OK" : "Inactive"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
