import React, { useEffect, useState } from "react";
import { api } from "../lib/api";

interface Plan {
  id: string;
  label: string;
  period: string;
  durationDays: number;
  currency: string;
  amountSubunits: number;
  tier: string;
}

export function PricingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ plans: Plan[] }>("/api/checkout/plans", "public")
      .then((r) => setPlans(r.plans))
      .catch((err) => setError((err as Error).message));
  }, []);

  const entNgn = plans.filter((p) => p.tier === "enterprise" && p.currency === "NGN");
  const bizNgn = plans.filter((p) => p.tier === "business" && p.currency === "NGN");

  const fmt = (subunits: number) => `₦${(subunits / 100).toLocaleString("en-NG")}`;

  const renderPlanRow = (p: Plan) => (
    <div key={p.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid rgba(242,193,78,0.08)" }}>
      <span style={{ fontSize: 14, color: "#FFF7E6" }}>{p.label}</span>
      <span style={{ fontSize: 14, fontWeight: 800, color: "#F2C14E" }}>{fmt(p.amountSubunits)}<span style={{ fontSize: 11, color: "#C9BCA2", fontWeight: 500 }}> / {p.period}</span></span>
    </div>
  );

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: 24, color: "#FFF7E6" }}>Plans & Upgrade</h1>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        <div style={{ background: "rgba(242,193,78,0.08)", border: "1px solid rgba(242,193,78,0.34)", borderRadius: 16, padding: 20 }}>
          <div style={{ fontSize: 18, fontWeight: 900, color: "#F2C14E" }}>FINPA Enterprise</div>
          <div style={{ fontSize: 13, color: "#C9BCA2", margin: "6px 0 14px" }}>
            Everything in Business + inventory, multi-branch, purchase orders, invoices & the web portal.
          </div>
          {entNgn.map(renderPlanRow)}
          <div style={{ marginTop: 16, fontSize: 12, color: "#C9BCA2" }}>
            Upgrade by purchasing an Enterprise plan — you'll receive an ENT-XXXX-XXXX activation PIN by email.
          </div>
        </div>

        <div style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.16)", borderRadius: 16, padding: 20 }}>
          <div style={{ fontSize: 18, fontWeight: 900, color: "#FFF7E6" }}>FINPA Business</div>
          <div style={{ fontSize: 13, color: "#C9BCA2", margin: "6px 0 14px" }}>
            Sales, expenses, debtors, staff roles & profit reports — chat-first.
          </div>
          {bizNgn.map(renderPlanRow)}
        </div>
      </div>

      <div style={{ marginTop: 24, background: "#1E1710", border: "1px solid rgba(242,193,78,0.16)", borderRadius: 16, padding: 20, fontSize: 13, color: "#C9BCA2", lineHeight: 1.8 }}>
        <b style={{ color: "#F2C14E" }}>Upgrade path:</b> Business → Enterprise is seamless — same account, same business data, no re-setup. Buy an Enterprise PIN, activate it in the mobile app (or Settings), and inventory, branches, purchase orders, invoices, and the web portal unlock immediately. Subscriptions stack (remaining Business days carry over).
      </div>
    </div>
  );
}
