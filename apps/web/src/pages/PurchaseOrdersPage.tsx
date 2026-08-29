import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { PurchaseOrder } from "../types";
import { fmt } from "../lib/format";
import { tableStyle, tdStyle, thStyle } from "./SalesPage";

const STATUS_COLORS: Record<string, string> = {
  pending: "#F2C14E",
  partial: "#18A979",
  delivered: "#23C987",
};

export function PurchaseOrdersPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api<{ purchaseOrders: PurchaseOrder[] }>("/api/business/purchase-orders", token);
      setOrders(res.purchaseOrders);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: 24, color: "#FFF7E6" }}>Purchase Orders</h1>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}

      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>PO #</th>
            <th style={thStyle}>Supplier</th>
            <th style={thStyle}>Items</th>
            <th style={thStyle}>Ordered</th>
            <th style={thStyle}>Expected</th>
            <th style={thStyle} align="right">Total</th>
            <th style={thStyle}>Status</th>
          </tr>
        </thead>
        <tbody>
          {orders.length === 0 ? (
            <tr><td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No purchase orders yet. Create one via chat: "Order 50 bags of rice from Dangote".</td></tr>
          ) : (
            orders.map((po) => (
              <tr key={po.id}>
                <td style={{ ...tdStyle, fontWeight: 700 }}>{po.po_number}</td>
                <td style={tdStyle}>{po.supplier_name ?? "—"}</td>
                <td style={tdStyle}>
                  {po.items.map((i) => `${i.item_name} ×${i.quantity_received}/${i.quantity_ordered}`).join(", ")}
                </td>
                <td style={tdStyle}>{new Date(po.ordered_at).toLocaleDateString()}</td>
                <td style={tdStyle}>{po.expected_delivery ?? "—"}</td>
                <td style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>{fmt(Number(po.total_amount))}</td>
                <td style={{ ...tdStyle, color: STATUS_COLORS[po.status] ?? "#FFF7E6", fontWeight: 700, textTransform: "capitalize" }}>{po.status}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div style={{ color: "#C9BCA2", fontSize: 12, marginTop: 12 }}>
        Receive deliveries in the mobile app — recording stays chat-first. This view is for oversight.
      </div>
    </div>
  );
}
