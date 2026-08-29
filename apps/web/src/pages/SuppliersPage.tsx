import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Supplier } from "../types";
import { tableStyle, tdStyle, thStyle } from "./SalesPage";

export function SuppliersPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api<{ suppliers: Supplier[] }>("/api/business/purchase-orders/suppliers?include_inactive=true", token);
      setSuppliers(res.suppliers);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: 24, color: "#FFF7E6" }}>Suppliers</h1>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Name</th>
            <th style={thStyle}>Phone</th>
            <th style={thStyle}>Email</th>
            <th style={thStyle}>Address</th>
            <th style={thStyle}>Payment terms</th>
            <th style={thStyle}>Status</th>
          </tr>
        </thead>
        <tbody>
          {suppliers.length === 0 ? (
            <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No suppliers yet. Say "Order 50 bags of rice from Dangote" in the app chat to create one.</td></tr>
          ) : (
            suppliers.map((s) => (
              <tr key={s.id}>
                <td style={{ ...tdStyle, fontWeight: 700 }}>{s.name}</td>
                <td style={tdStyle}>{s.phone ?? "—"}</td>
                <td style={tdStyle}>{s.email ?? "—"}</td>
                <td style={tdStyle}>{s.address ?? "—"}</td>
                <td style={tdStyle}>{s.payment_terms ?? "—"}</td>
                <td style={{ ...tdStyle, color: s.is_active ? "#23C987" : "#C9BCA2" }}>{s.is_active ? "Active" : "Inactive"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
