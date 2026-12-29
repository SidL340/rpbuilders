import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { CompanyProvider } from './contexts/CompanyContext';

// Layouts & New Flagship Surfaces
import AppLayout      from './components/layout/AppLayout';
import PublicWebsite  from './pages/website/PublicWebsite';
import LoginPage      from './pages/auth/LoginPage';
import PortalHub      from './pages/portal/PortalHub';
import CmsStudio      from './pages/cms/CmsStudio';

// ERP Pages
import Dashboard      from './pages/Dashboard';
import Projects       from './pages/projects/Projects';
import ProjectDetail  from './pages/projects/ProjectDetail';
import Parties        from './pages/parties/Parties';
import PartyLedger    from './pages/parties/PartyLedger';
import VoucherEntry   from './pages/vouchers/VoucherEntry';
import VoucherList    from './pages/vouchers/VoucherList';
import DayBook        from './pages/vouchers/DayBook';
import Thekedar       from './pages/thekedar/Thekedar';
import ThekedarDetail from './pages/thekedar/ThekedarDetail';
import RunningBills   from './pages/billing/RunningBills';
import FundManagement from './pages/funds/FundManagement';
import Materials      from './pages/materials/Materials';
import MaterialStock  from './pages/materials/MaterialStock';
import Employees      from './pages/employees/Employees';
import LabourEntry    from './pages/employees/LabourEntry';
import Equipment      from './pages/equipment/Equipment';
import Reports        from './pages/reports/Reports';
import ExpenseSummary from './pages/reports/ExpenseSummary';
import ProfitLoss     from './pages/reports/ProfitLoss';
import TrialBalance   from './pages/reports/TrialBalance';
import JournalReport  from './pages/reports/JournalReport';
import TaxRegister    from './pages/reports/TaxRegister';
import Settings       from './pages/settings/Settings';
import Users          from './pages/settings/Users';
import NotFound       from './pages/NotFound';

function PrivateRoute({ children }) {
  const { user } = useAuth();
  const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('rp_token'));
  return (user || hasToken) ? children : <Navigate to="/login" replace />;
}

function CmsRoute({ children }) {
  const { user, hasRole } = useAuth();
  const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('rp_token'));
  if (!user && !hasToken) return <Navigate to="/login" replace />;
  if (user && !hasRole('super_admin', 'manager')) return <Navigate to="/portal" replace />;
  return children;
}

function PublicAuthRoute({ children }) {
  const { user } = useAuth();
  const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('rp_token'));
  return (!user && !hasToken) ? children : <Navigate to="/portal" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <CompanyProvider>
        <BrowserRouter>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3000,
              style: { borderRadius: '12px', background: '#0B0F17', color: '#fff', fontSize: '13px' },
              success: { iconTheme: { primary: '#10b981', secondary: '#fff' } },
              error:   { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
            }}
          />
          <Routes>
            {/* ── Public Construction Company Website (100% CMS-Driven) ── */}
            <Route path="/" element={<PublicWebsite />} />

            {/* ── Unified Staff Login & Workspace Switcher ── */}
            <Route path="/login" element={<PublicAuthRoute><LoginPage /></PublicAuthRoute>} />
            <Route path="/portal" element={<PrivateRoute><PortalHub /></PrivateRoute>} />

            {/* ── Website CMS Admin Studio ── */}
            <Route path="/cms/*" element={<CmsRoute><CmsStudio /></CmsRoute>} />

            {/* ── Construction Accounting ERP (/erp/*) ── */}
            <Route path="/erp" element={<PrivateRoute><AppLayout /></PrivateRoute>}>
              <Route index element={<Dashboard />} />
              <Route path="projects"             element={<Projects />} />
              <Route path="projects/:id"         element={<ProjectDetail />} />

              <Route path="vouchers/entry"       element={<VoucherEntry />} />
              <Route path="vouchers/new"         element={<VoucherEntry />} />
              <Route path="vouchers/daybook"     element={<DayBook />} />
              <Route path="daybook"              element={<DayBook />} />
              <Route path="vouchers/list"        element={<VoucherList />} />
              <Route path="vouchers"             element={<VoucherList />} />

              <Route path="parties"              element={<Parties />} />
              <Route path="parties/:id/ledger"   element={<PartyLedger />} />

              <Route path="thekedar"             element={<Thekedar />} />
              <Route path="thekedar/:id"         element={<ThekedarDetail />} />

              <Route path="billing"              element={<RunningBills />} />
              <Route path="ipc"                  element={<RunningBills />} />

              <Route path="funds"                element={<FundManagement />} />

              <Route path="materials"            element={<Materials />} />
              <Route path="materials/stock"      element={<MaterialStock />} />

              <Route path="employees"            element={<Employees />} />
              <Route path="employees/labour"     element={<LabourEntry />} />
              <Route path="labour"               element={<LabourEntry />} />

              <Route path="equipment"            element={<Equipment />} />

              <Route path="reports"              element={<Reports />} />
              <Route path="reports/journal"      element={<JournalReport />} />
              <Route path="journal"              element={<JournalReport />} />
              <Route path="reports/expenses"     element={<ExpenseSummary />} />
              <Route path="reports/expense"      element={<ExpenseSummary />} />
              <Route path="reports/profit-loss"  element={<ProfitLoss />} />
              <Route path="reports/pnl"          element={<ProfitLoss />} />
              <Route path="reports/trial-balance" element={<TrialBalance />} />
              <Route path="reports/trial"        element={<TrialBalance />} />
              <Route path="reports/tax"          element={<TaxRegister />} />

              <Route path="settings"             element={<Settings />} />
              <Route path="settings/users"       element={<Users />} />
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* ── Backwards-Compatible ERP Route Redirects ── */}
            <Route path="/dashboard" element={<Navigate to="/erp" replace />} />
            <Route path="/projects/*" element={<Navigate to="/erp/projects" replace />} />
            <Route path="/vouchers/*" element={<Navigate to="/erp/vouchers/entry" replace />} />
            <Route path="/daybook" element={<Navigate to="/erp/vouchers/daybook" replace />} />
            <Route path="/parties/*" element={<Navigate to="/erp/parties" replace />} />
            <Route path="/thekedar/*" element={<Navigate to="/erp/thekedar" replace />} />
            <Route path="/funds" element={<Navigate to="/erp/funds" replace />} />
            <Route path="/materials/*" element={<Navigate to="/erp/materials" replace />} />
            <Route path="/employees/*" element={<Navigate to="/erp/employees/labour" replace />} />
            <Route path="/labour" element={<Navigate to="/erp/employees/labour" replace />} />
            <Route path="/equipment" element={<Navigate to="/erp/equipment" replace />} />
            <Route path="/reports/*" element={<Navigate to="/erp/reports" replace />} />
            <Route path="/journal" element={<Navigate to="/erp/reports/journal" replace />} />
            <Route path="/settings/*" element={<Navigate to="/erp/settings" replace />} />
            <Route path="*" element={<PublicWebsite />} />
          </Routes>
        </BrowserRouter>
      </CompanyProvider>
    </AuthProvider>
  );
}
