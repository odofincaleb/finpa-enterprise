import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Branch } from "../types";
import { fmt } from "../lib/format";
import { tableStyle, tdStyle, thStyle } from "./SalesPage";

export function BranchesPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [branches, setBranches] = useState<Branch[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api<{ branches: Branch[] }>("/api/business/branches?include_inactive=true", token);
      setBranches(res.branches);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: 24, color: "#FFF7E6" }}>Branches</h1>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Name</th>
            <th style={thStyle}>Location</th>
            <th style={thStyle}>Phone</th>
            <th style={thStyle}>Status</th>
          </tr>
        </thead>
        <tbody>
          {branches.length === 0 ? (
            <tr><td colSpan={4} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No branches yet.</td></tr>
          ) : (
            branches.map((b) => (
              <tr key={b.id}>
                <td style={{ ...tdStyle, fontWeight: 700 }}>{b.name}</td>
                <td style={tdStyle}>{b.location ?? "—"}</td>
                <td style={tdStyle}>{b.phone ?? "—"}</td>
                <td style={{ ...tdStyle, color: b.is_active ? "#23C987" : "#C9BCA2" }}>{b.is_active ? "● Active" : "○ Inactive"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div style={{ color: "#C9BCA2", fontSize: 12, marginTop: 12 }}>
        Manage branches in the mobile app — add, rename, toggle active, and transfer stock between branches.
      </div>
    </div>
  );
}

// Keep fmt import used (branch count summary could be added later)
void fmt;
