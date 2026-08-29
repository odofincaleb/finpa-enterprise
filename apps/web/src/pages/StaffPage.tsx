import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { Branch, StaffMember } from "../types";
import { tableStyle, tdStyle, thStyle } from "./SalesPage";

export function StaffPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [s, br] = await Promise.all([
        api<{ staff: StaffMember[] }>("/api/business/staff", token).catch(() => ({ staff: [] })),
        api<{ branches: Branch[] }>("/api/business/branches", token).catch(() => ({ branches: [] })),
      ]);
      setStaff(s.staff);
      setBranches(br.branches);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const branchName = (id: string | null) => branches.find((b) => b.id === id)?.name ?? "—";

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: 24, color: "#FFF7E6" }}>Staff</h1>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Name</th>
            <th style={thStyle}>Email</th>
            <th style={thStyle}>Role</th>
            <th style={thStyle}>Branch</th>
            <th style={thStyle}>Status</th>
          </tr>
        </thead>
        <tbody>
          {staff.length === 0 ? (
            <tr><td colSpan={5} style={{ ...tdStyle, textAlign: "center", color: "#C9BCA2" }}>No staff yet — invite them from the mobile app.</td></tr>
          ) : (
            staff.map((m) => (
              <tr key={m.id}>
                <td style={{ ...tdStyle, fontWeight: 700 }}>{m.display_name ?? "—"}</td>
                <td style={tdStyle}>{m.email}</td>
                <td style={tdStyle}>{m.role}</td>
                <td style={tdStyle}>{branchName(m.branch_id)}</td>
                <td style={{ ...tdStyle, color: m.status === "active" ? "#23C987" : m.status === "invited" ? "#F2C14E" : "#C9BCA2" }}>{m.status}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div style={{ color: "#C9BCA2", fontSize: 12, marginTop: 12 }}>
        Invite and manage staff in the mobile app — assign roles (manager/cashier/viewer) and branch access.
      </div>
    </div>
  );
}
