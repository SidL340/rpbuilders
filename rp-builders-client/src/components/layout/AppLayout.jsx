import React, { useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import Topbar from './Topbar';
import { useCompany } from '../../contexts/CompanyContext';
import {
  LayoutDashboard,
  Building2,
  Handshake,
  PlusCircle,
  BookOpen,
  Users,
  HardHat,
  Package,
  UserCheck,
  Truck,
  Landmark,
  Wallet,
  BarChart3,
  Settings,
  Shield,
  X,
  Scale,
  Globe,
  ArrowLeftRight,
  FileSpreadsheet,
  FileCheck2
} from 'lucide-react';

const NAV_GROUPS = [
  {
    title: 'Main',
    items: [
      { to: '/erp', label: 'Dashboard (ड्यासबोर्ड)', icon: LayoutDashboard, exact: true },
    ]
  },
  {
    title: 'Sites & Projects',
    items: [
      { to: '/erp/projects?type=solo', label: 'RP एकल आयोजना (Solo Sites)', icon: Building2 },
      { to: '/erp/projects?type=joint_venture', label: 'साझेदारी आयोजना (JV Sites)', icon: Handshake },
    ]
  },
  {
    title: 'Daily Accounting (दैनिक हिसाब)',
    items: [
      { to: '/erp/vouchers/entry', label: 'दैनिक इन्ट्री (New Entry)', icon: PlusCircle, badge: 'Quick' },
      { to: '/erp/vouchers/daybook', label: 'दैनिक रोजनामचा (Day Book)', icon: BookOpen },
      { to: '/erp/reports/journal', label: 'जर्नल भौचर (General Journal)', icon: Scale },
      { to: '/erp/parties', label: 'पार्टी खाता (Party Ledgers)', icon: Users },
    ]
  },
  {
    title: 'Subcontract & Operations',
    items: [
      { to: '/erp/thekedar', label: 'Thekedar / Thekka (ठेकेदार)', icon: HardHat },
      { to: '/erp/billing', label: 'Client Running Bills / IPC', icon: FileSpreadsheet, badge: 'PPA' },
      { to: '/erp/materials', label: 'Materials & Stock (सामग्री)', icon: Package },
      { to: '/erp/employees/labour', label: 'Daily Labour Wage (मजदुर)', icon: UserCheck },
      { to: '/erp/equipment', label: 'Machinery & Fuel (उपकरण)', icon: Truck },
    ]
  },
  {
    title: 'Funds & Loans (ऋण/कोष)',
    items: [
      { to: '/erp/funds', label: 'Sahu Loans & Funds (साहु ऋण)', icon: Landmark },
      { to: '/erp/parties?type=supplier', label: 'Supplier Accounts (सप्लायर्स)', icon: Wallet },
    ]
  },
  {
    title: 'Financial Reports',
    items: [
      { to: '/erp/reports/journal', label: 'General Journal (जर्नल खाता)', icon: Scale },
      { to: '/erp/reports/profit-loss', label: 'Project P&L (नाफा/नोक्सान)', icon: BarChart3 },
      { to: '/erp/reports/expenses', label: 'Expense Summary (खर्च विवरण)', icon: BarChart3 },
      { to: '/erp/reports/trial-balance', label: 'Trial Balance (सन्तुलन)', icon: BarChart3 },
      { to: '/erp/reports/tax', label: 'TDS & VAT Register (कर विवरण)', icon: FileCheck2 },
      { to: '/erp/reports', label: 'All Reports Hub (सबै रिपोर्ट)', icon: BarChart3 },
    ]
  },
  {
    title: 'System Settings',
    items: [
      { to: '/erp/settings', label: 'Company Profile (कम्पनी)', icon: Settings },
      { to: '/erp/settings/users', label: 'User Roles (प्रयोगकर्ता)', icon: Shield },
    ]
  }
];

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { company } = useCompany();

  return (
    <div className="flex h-screen bg-slate-100 font-sans overflow-hidden text-slate-850">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#0B0F17] text-slate-300 flex flex-col transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0 flex' : '-translate-x-full lg:translate-x-0 hidden lg:flex'
        }`}
      >
        {/* Company Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={company?.company_logo_data || '/logo.png'}
              alt="Logo"
              onError={(e) => { e.currentTarget.src = '/logo.png'; }}
              className="w-10 h-10 rounded-xl object-contain bg-white p-1 shadow-md shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-black text-white text-sm tracking-tight leading-none truncate">
                {company?.company_name || 'R.P. BUILDERS'}
              </h1>
              <p className="text-[10px] text-blue-400 font-bold mt-1 truncate">
                {company?.company_name_np || 'Pvt. Ltd. • Nepal'}
              </p>
            </div>
          </div>

          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6 custom-scrollbar text-xs">
          {NAV_GROUPS.map((group, idx) => (
            <div key={idx}>
              <div className="px-3 mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item, itemIdx) => {
                  const Icon = item.icon;
                  const isActive = item.exact
                    ? location.pathname === item.to
                    : location.pathname + location.search === item.to ||
                      (location.pathname === item.to && !item.to.includes('?'));

                  return (
                    <NavLink
                      key={itemIdx}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl font-medium transition duration-150 ${
                        isActive
                          ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-600/30'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-md bg-emerald-500 text-white uppercase tracking-tight">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar Bottom: Workspace Switcher & Version */}
        <div className="p-3 border-t border-slate-800 bg-[#080B11] space-y-2">
          <NavLink
            to="/cms"
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#C88A2E] hover:bg-[#b27823] text-white text-xs font-extrabold transition shadow-sm"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Switch to Website CMS</span>
          </NavLink>
          <div className="flex items-center justify-between text-[11px] px-1">
            <NavLink to="/portal" className="flex items-center gap-1.5 text-slate-400 hover:text-white font-semibold transition">
              <ArrowLeftRight className="w-3 h-3" />
              <span>Portal Hub</span>
            </NavLink>
            <NavLink
              to="/erp/settings?tab=updates"
              className="text-[10px] font-bold text-blue-400 hover:text-blue-300 transition"
            >
              v2.0 · Updates
            </NavLink>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <Topbar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />

        {/* Dynamic Page Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-slate-100/90 custom-scrollbar">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>

          {/* Bottom Footer Attribution */}
          <div className="max-w-7xl mx-auto mt-12 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 font-medium no-print">
            <p>
              © २०८३ R.P. Builders Pvt. Ltd. All rights reserved.
            </p>
            <p className="text-[11px] text-slate-400">
              Developed by <span className="text-slate-600 font-semibold">Nirmala Tech Innovations</span>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
