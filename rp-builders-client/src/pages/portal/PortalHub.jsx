import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, ExternalLink, LogOut, ShieldCheck, Globe, Calculator,
  CheckCircle2, MessageSquare, Building2, Database
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCompany } from '../../contexts/CompanyContext';
import { cmsAPI, dashboardAPI } from '../../services/api';

export default function PortalHub() {
  const { user, logout, hasRole } = useAuth();
  const { company } = useCompany();
  const navigate = useNavigate();
  const [cmsCounts, setCmsCounts] = useState({ unread_inquiries: 0, published_projects: 0 });
  const [erpStats, setErpStats] = useState({ active_projects: 0, pending_approvals: 0 });

  const canAccessCms = hasRole('super_admin', 'manager');

  useEffect(() => {
    dashboardAPI.getStats().then((r) => {
      if (r.data?.success) setErpStats(r.data.data || {});
    }).catch(() => {});

    if (canAccessCms) {
      cmsAPI.getOverview().then((r) => {
        if (r.data?.success && r.data.data?.counts) setCmsCounts(r.data.data.counts);
      }).catch(() => {});
    }
  }, [canAccessCms]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] flex flex-col">
      {/* Top Bar */}
      <header className="h-[72px] bg-[#0B0F17] text-white px-4 sm:px-10 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={company?.company_logo_data || '/logo.png'}
            alt="R.P. Builders Logo"
            onError={(e) => { e.currentTarget.src = '/logo.png'; }}
            className="w-10 h-10 rounded-xl object-cover bg-[#08090A] border border-amber-400/40 shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight truncate">
              {company?.company_name || 'R.P. BUILDERS'} PORTAL
            </div>
            <div className="text-[10.5px] font-semibold text-[#E4B05A] truncate">
              All-in-One ERP + Website CMS · आ.व. २०८३/८४
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#E4B05A]" />
            <span className="hidden sm:inline">View Live Website</span>
          </Link>

          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 text-xs font-semibold">
            <Database className="w-3.5 h-3.5" />
            <span>System Online</span>
          </div>

          <div className="flex items-center gap-2.5 pl-3 border-l border-white/10">
            <div className="w-9 h-9 rounded-full bg-[#C88A2E] text-white font-extrabold text-xs flex items-center justify-center">
              {(user?.name || 'U').slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-xs font-bold leading-none">{user?.name || 'User'}</div>
              <div className="text-[10px] text-slate-400 mt-0.5 capitalize">
                {user?.role_label || user?.role || 'Staff'}
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-white/10 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-14 flex flex-col justify-between gap-8">
        <div>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-9">
            <div>
              <div className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-[#C88A2E]">
                Unified Control Center
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0B0F17] tracking-tight mt-1.5">
                Choose Your Workspace
              </h1>
              <p className="text-sm text-slate-500 mt-2">
                One database and one login power both your public construction website and internal accounting ERP.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white border border-[#E5E1D8] rounded-2xl px-4 py-3.5 min-w-[120px]">
                <div className="text-2xl font-extrabold text-[#C88A2E]">{cmsCounts.unread_inquiries || 0}</div>
                <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 mt-0.5">
                  <MessageSquare className="w-3 h-3" /> Inquiries
                </div>
              </div>
              <div className="bg-white border border-[#E5E1D8] rounded-2xl px-4 py-3.5 min-w-[120px]">
                <div className="text-2xl font-extrabold text-[#1D4ED8]">{erpStats.active_projects || 0}</div>
                <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3 h-3" /> Active Sites
                </div>
              </div>
              <div className="bg-white border border-[#E5E1D8] rounded-2xl px-4 py-3.5 min-w-[120px]">
                <div className="text-2xl font-extrabold text-[#0F766E]">Live</div>
                <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3 h-3" /> Website
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
            {/* ERP Card */}
            <div className="bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl transition flex flex-col">
              <div className="relative h-48 p-7 flex flex-col justify-between overflow-hidden">
                <img
                  src="/images/project-highway.jpg"
                  alt="ERP Workspace"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{ background: 'linear-gradient(135deg, rgba(15,23,42,0.92), rgba(29,78,216,0.78))' }}
                />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full text-[10px] font-extrabold tracking-widest uppercase bg-white/15 text-white">
                    Accounting &amp; Site Operations
                  </span>
                  <Calculator className="w-5 h-5 text-blue-200" />
                </div>
                <div className="relative z-10">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    R.P. Builders ERP
                  </h2>
                  <p className="text-xs text-blue-100 mt-1">
                    निर्माण लेखा तथा साइट व्यवस्थापन प्रणाली
                  </p>
                </div>
              </div>

              <div className="p-7 flex-1 flex flex-col justify-between gap-6">
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs font-semibold text-slate-700">
                  {[
                    'Daily Entry & Past FY Import',
                    'Day Book & General Journal',
                    'Solo & JV Construction Sites',
                    'Thekedar & Subcontracts',
                    'Party Ledgers & Sahu Loans',
                    'Materials, Labour & Fleet',
                    'Project P&L & Trial Balance',
                    'Formal A4 Letterhead Print',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  to="/erp"
                  className="h-12 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 transition"
                >
                  <span>Open Accounting ERP Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* CMS Card */}
            <div className="bg-white rounded-3xl overflow-hidden border border-[#E2C692] shadow-sm hover:shadow-xl transition flex flex-col">
              <div className="relative h-48 p-7 flex flex-col justify-between overflow-hidden">
                <img
                  src="/images/project-building.jpg"
                  alt="Website CMS Studio"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{ background: 'linear-gradient(135deg, rgba(11,15,23,0.92), rgba(154,103,25,0.82))' }}
                />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full text-[10px] font-extrabold tracking-widest uppercase bg-white/15 text-white">
                    Public Website Builder
                  </span>
                  <Globe className="w-5 h-5 text-amber-200" />
                </div>
                <div className="relative z-10">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    Website CMS Studio
                  </h2>
                  <p className="text-xs text-amber-100 mt-1">
                    वेबसाइट सामग्री, प्रोजेक्ट तथा डिजाइन सम्पादन
                  </p>
                </div>
              </div>

              <div className="p-7 flex-1 flex flex-col justify-between gap-6">
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs font-semibold text-slate-700">
                  {[
                    'Logo, PAN, Phone & Brand',
                    'Hero Banners & Headlines',
                    'Services & Capabilities',
                    'Projects & Photo Uploads',
                    'Heavy Fleet Showcase',
                    'Team, Partners & Quotes',
                    'Contact Inquiries Inbox',
                    'Notices, Tenders & SEO',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C88A2E] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {canAccessCms ? (
                  <Link
                    to="/cms"
                    className="h-12 rounded-xl bg-[#C88A2E] hover:bg-[#b27823] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-amber-600/20 transition"
                  >
                    <span>Open Website CMS Studio</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <div className="h-12 rounded-xl bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center gap-2">
                    <ShieldCheck className="w-4 h-4" />
                    <span>CMS editing requires Manager or Super Admin role</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {user?.role === 'super_admin' && !user?.totp_enabled && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
              <span>
                <strong>Security Recommended:</strong> Protect your Super Admin account with <strong>Two-Factor Authenticator (2FA)</strong> (Google / Microsoft Authenticator).
              </span>
              <Link to="/erp/settings?tab=security" className="px-3.5 py-1.5 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-lg whitespace-nowrap self-start sm:self-auto">
                Enable 2FA Now
              </Link>
            </div>
          )}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              <strong className="text-[#0B0F17]">Shared Brand Sync:</strong> Updating Logo, Name, Address, Phone or PAN in Website CMS automatically updates ERP A4 print letterheads.
            </span>
            <span className="text-emerald-700 font-bold shrink-0">● Single Database Active</span>
          </div>
        </div>
      </main>
    </div>
  );
}
