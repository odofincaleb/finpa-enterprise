import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { BranchComparisonRow, DailyReport, MonthlyReport, WeeklyReport } from "../types";
import { fmt } from "../lib/format";
import { tableStyle, tdStyle, thStyle } from "./SalesPage";

type Range = "daily" | "weekly" | "monthly";

export function ReportsPage() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const [range, setRange] = useState<Range>("daily");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [daily, setDaily] = useState<DailyReport | null>(null);
  const [weekly, setWeekly] = useState<WeeklyReport | null>(null);
  const [monthly, setMonthly] = useState<MonthlyReport | null>(null);
  const [branchComparison, setBranchComparison] = useState<BranchComparisonRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      api<{ branches: BranchComparisonRow[] }>("/api/business/invoices/branches", token)
        .then((r) => setBranchComparison(r.branches))
        .catch(() => setBranchComparison([]));
      if (range === "daily") {
        const r = await api<DailyReport>(`/api/business/reports/daily?date=${date}`, token);
        setDaily(r);
      } else if (range === "weekly") {
        const r = await api<WeeklyReport>(`/api/business/reports/weekly?end=${date}`, token);
        setWeekly(r);
      } else {
        const [y, m] = date.split("-").map(Number);
        const r = await api<MonthlyReport>(`/api/business/reports/monthly?year=${y}&month=${m}`, token);
        setMonthly(r);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token, range, date]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = () => {
    if (!token) return;
    const type = range;
    const extra = range === "daily" ? `&date=${date}` : range === "weekly" ? `&end=${date}` : `&year=${date.split("-")[0]}&month=${date.split("-")[1]}`;
    window.open(`https://finpa-business.fideantech.com/api/business/export/csv?type=${type}${extra}`, "_blank", "noopener");
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: 24, color: "#FFF7E6" }}>Reports</h1>
        {(["daily", "weekly", "monthly"] as Range[]).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            style={{
              background: range === r ? "#F2C14E" : "rgba(242,193,78,0.12)",
              border: "none",
              color: range === r ? "#130F0A" : "#F2C14E",
              padding: "8px 14px",
              borderRadius: 10,
              fontWeight: 800,
              fontSize: 13,
              cursor: "pointer",
              textTransform: "capitalize",
            }}
          >
            {r}
          </button>
        ))}
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.24)", color: "#FFF7E6", borderRadius: 10, padding: "8px 12px", fontSize: 13 }} />
        <button onClick={exportCsv} style={{ background: "#0F8F65", border: "none", color: "#fff", padding: "8px 14px", borderRadius: 10, fontWeight: 800, fontSize: 13, cursor: "pointer" }}>
          ⬇ Export CSV
        </button>
      </div>
      {error ? <div style={{ color: "#E26D5C", marginBottom: 12 }}>{error}</div> : null}

      {range === "daily" && daily ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
          <ReportCard label="Sales" value={fmt(daily.sales.total)} sub={`${daily.sales.count} sales`} color="#23C987" />
          <ReportCard label="Expenses" value={fmt(daily.expenses.total)} sub={`${daily.expenses.count} expenses`} color="#E26D5C" />
          <ReportCard label="Profit" value={fmt(daily.profit)} sub={`Date: ${daily.date}`} color="#F2C14E" />
          <ReportCard label="Open debtors" value={String(daily.debtors.open)} color="#18A979" />
        </div>
      ) : null}

      {range === "weekly" && weekly ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginBottom: 16 }}>
          <ReportCard label="Total sales" value={fmt(weekly.totalSales)} sub={`${weekly.startDate} → ${weekly.endDate}`} color="#23C987" />
          <ReportCard label="Total expenses" value={fmt(weekly.totalExpenses)} color="#E26D5C" />
          <ReportCard label="Total profit" value={fmt(weekly.totalProfit)} color="#F2C14E" />
        </div>
      ) : null}

      {range === "weekly" && weekly ? (
        <table style={tableStyle}>
          <thead>
            <tr><th style={thStyle}>Day</th><th style={thStyle} align="right">Sales</th><th style={thStyle} align="right">Expenses</th><th style={thStyle} align="right">Profit</th></tr>
          </thead>
          <tbody>
            {weekly.dailyBreakdown.map((d) => (
              <tr key={d.date}>
                <td style={tdStyle}>{d.date}</td>
                <td style={{ ...tdStyle, textAlign: "right", color: "#23C987" }}>{fmt(d.sales)}</td>
                <td style={{ ...tdStyle, textAlign: "right", color: "#E26D5C" }}>{fmt(d.expenses)}</td>
                <td style={{ ...tdStyle, textAlign: "right", fontWeight: 800 }}>{fmt(d.profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {range === "monthly" && monthly ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginBottom: 16 }}>
            <ReportCard label={`Sales — ${monthly.monthName}`} value={fmt(monthly.totalSales)} color="#23C987" />
            <ReportCard label="Expenses" value={fmt(monthly.totalExpenses)} color="#E26D5C" />
            <ReportCard label="Profit" value={fmt(monthly.totalProfit)} sub={`Margin ${(monthly.profitMargin * 100).toFixed(1)}%`} color="#F2C14E" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <div style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.16)", borderRadius: 14, padding: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#F2C14E", marginBottom: 8 }}>Top selling items</div>
              {monthly.topSellingItems.length === 0 ? <div style={{ color: "#C9BCA2", fontSize: 13 }}>No data.</div> : monthly.topSellingItems.map((t, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid rgba(242,193,78,0.08)" }}>
                  <span style={{ fontSize: 13, color: "#FFF7E6" }}>{t.item}</span>
                  <span style={{ fontSize: 13, color: "#C9BCA2" }}>{t.quantity} sold · {fmt(t.revenue)}</span>
                </div>
              ))}
            </div>
            <div style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.16)", borderRadius: 14, padding: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#F2C14E", marginBottom: 8 }}>Expense breakdown</div>
              {monthly.topExpenseCategories.length === 0 ? <div style={{ color: "#C9BCA2", fontSize: 13 }}>No data.</div> : monthly.topExpenseCategories.map((c, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid rgba(242,193,78,0.08)" }}>
                  <span style={{ fontSize: 13, color: "#FFF7E6" }}>{c.category}</span>
                  <span style={{ fontSize: 13, color: "#C9BCA2" }}>{fmt(c.total)} · {c.pct.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}

      {!daily && !weekly && !monthly && !error ? <div style={{ color: "#C9BCA2" }}>Loading…</div> : null}

      {branchComparison.length > 0 ? (
        <div style={{ marginTop: 24 }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: "#F2C14E", marginBottom: 10 }}>Branch comparison</div>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Branch</th>
                <th style={thStyle} align="right">Sales</th>
                <th style={thStyle} align="right">Expenses</th>
                <th style={thStyle} align="right">Profit</th>
                <th style={thStyle} align="right">Sales count</th>
              </tr>
            </thead>
            <tbody>
              {branchComparison.map((b) => (
                <tr key={b.branch_id}>
                  <td style={{ ...tdStyle, fontWeight: 700 }}>{b.branch_name}</td>
                  <td style={{ ...tdStyle, textAlign: "right", color: "#23C987" }}>{fmt(b.sales)}</td>
                  <td style={{ ...tdStyle, textAlign: "right", color: "#E26D5C" }}>{fmt(b.expenses)}</td>
                  <td style={{ ...tdStyle, textAlign: "right", fontWeight: 800, color: b.profit >= 0 ? "#F2C14E" : "#E26D5C" }}>{fmt(b.profit)}</td>
                  <td style={{ ...tdStyle, textAlign: "right" }}>{b.sales_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

function ReportCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <div style={{ background: "#1E1710", border: "1px solid rgba(242,193,78,0.16)", borderRadius: 14, padding: "18px 20px" }}>
      <div style={{ fontSize: 12, color: "#C9BCA2", fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 900, color, marginTop: 6 }}>{value}</div>
      {sub ? <div style={{ fontSize: 12, color: "#C9BCA2", marginTop: 4 }}>{sub}</div> : null}
    </div>
  );
}
