import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { LoginPage } from "./pages/LoginPage";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { SalesPage } from "./pages/SalesPage";
import { ExpensesPage } from "./pages/ExpensesPage";
import { DebtorsPage } from "./pages/DebtorsPage";
import { InventoryPage } from "./pages/InventoryPage";
import { BranchesPage } from "./pages/BranchesPage";
import { StaffPage } from "./pages/StaffPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SuppliersPage } from "./pages/SuppliersPage";
import { PurchaseOrdersPage } from "./pages/PurchaseOrdersPage";
import { InvoicesPage } from "./pages/InvoicesPage";
import { PricingPage } from "./pages/PricingPage";

function Protected() {
  const { session, loading } = useAuth();
  if (loading) return <div style={{ color: "#C9BCA2", padding: 40, textAlign: "center" }}>Loading…</div>;
  if (!session) return <Navigate to="/login" replace />;
  return <Layout />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<Protected />}>
        <Route index element={<DashboardPage />} />
        <Route path="sales" element={<SalesPage />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="debtors" element={<DebtorsPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="branches" element={<BranchesPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="suppliers" element={<SuppliersPage />} />
        <Route path="purchase-orders" element={<PurchaseOrdersPage />} />
        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="plans" element={<PricingPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
