import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const NAV = [
  { to: "/", label: "Dashboard", icon: "📊", end: true },
  { to: "/sales", label: "Sales", icon: "💰" },
  { to: "/expenses", label: "Expenses", icon: "🧾" },
  { to: "/debtors", label: "Debtors", icon: "👥" },
  { to: "/inventory", label: "Inventory", icon: "📦" },
  { to: "/branches", label: "Branches", icon: "🏢" },
  { to: "/staff", label: "Staff", icon: "🧑‍🤝‍🧑" },
  { to: "/reports", label: "Reports", icon: "📈" },
  { to: "/suppliers", label: "Suppliers", icon: "🏭" },
  { to: "/purchase-orders", label: "Purchase Orders", icon: "📋" },
  { to: "/invoices", label: "Invoices", icon: "🧾" },
  { to: "/plans", label: "Plans & Upgrade", icon: "⬆️" },
];

export function Layout() {
  const { profile, business, signOut } = useAuth();
  const navigate = useNavigate();
  const tier = (profile as { tier?: string } | null)?.tier ?? "business";
  const isEnterprise = tier === "enterprise";

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#130F0A", color: "#FFF7E6" }}>
      <aside style={{ width: 220, background: "#1E1710", borderRight: "1px solid rgba(242,193,78,0.16)", padding: "20px 12px", position: "sticky", top: 0, height: "100vh", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "4px 8px 18px", borderBottom: "1px solid rgba(242,193,78,0.16)", marginBottom: 14 }}>
          <img src="/portal/logo.jpg" alt="FINPA Enterprise" style={{ width: 44, height: 44, borderRadius: 12, display: "block", marginBottom: 8 }} />
          <div style={{ fontWeight: 900, fontSize: 18, color: "#F2C14E" }}>FINPA <span style={{ color: "#FFF7E6" }}>Enterprise</span></div>
          <div style={{ fontSize: 12, color: "#C9BCA2", marginTop: 2 }}>Admin Portal</div>
          {business ? <div style={{ fontSize: 12, color: "#F2C14E", marginTop: 8, fontWeight: 700 }}>{business.business_name}</div> : null}
          <div style={{ marginTop: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 800, padding: "3px 10px", borderRadius: 999, background: isEnterprise ? "rgba(35,201,135,0.15)" : "rgba(242,193,78,0.12)", color: isEnterprise ? "#23C987" : "#F2C14E" }}>
              {isEnterprise ? "ENTERPRISE PLAN" : "BUSINESS PLAN"}
            </span>
          </div>
        </div>
        <nav style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1 }}>
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              style={({ isActive }) => ({
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 10,
                textDecoration: "none",
                color: isActive ? "#130F0A" : "#FFF7E6",
                background: isActive ? "#F2C14E" : "transparent",
                fontWeight: isActive ? 800 : 500,
                fontSize: 14,
              })}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div style={{ borderTop: "1px solid rgba(242,193,78,0.16)", paddingTop: 14, fontSize: 12, color: "#C9BCA2" }}>
          <div style={{ marginBottom: 4, wordBreak: "break-all" }}>{profile?.email}</div>
          <button
            onClick={async () => {
              await signOut();
              navigate("/login");
            }}
            style={{ background: "rgba(242,193,78,0.12)", border: "none", color: "#F2C14E", padding: "8px 12px", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 13, width: "100%" }}
          >
            Sign out
          </button>
        </div>
      </aside>
      <main style={{ flex: 1, padding: "24px 28px", overflowX: "auto" }}>
        <Outlet />
      </main>
    </div>
  );
}
