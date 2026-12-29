import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, ArrowLeft, Printer, Building2 } from 'lucide-react';
import { reportsAPI, projectsAPI } from '../../services/api';
import { formatNPR } from '../../utils/helpers';
import { getFiscalYearList } from '../../utils/nepaliDate';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

export default function ProfitLoss() {
  const [data, setData] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [fiscalYear, setFiscalYear] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    projectsAPI.getAll().then(res => setProjects(res.data.data || [])).catch(() => {});
  }, []);

  const loadPnL = async () => {
    try {
      setLoading(true);
      const res = await reportsAPI.profitLoss({
        project_id: projectId || undefined,
        fiscal_year: fiscalYear || undefined,
      });
      if (res.data.success) {
        setData(res.data.data || []);
      }
    } catch (err) {
      toast.error('Failed to calculate Profit & Loss');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPnL();
  }, [projectId, fiscalYear]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <Link
            to="/erp/reports"
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h2 className="text-xl font-black text-slate-850 tracking-tight">Project-wise Profit & Loss (P&L)</h2>
            <p className="text-xs text-slate-500">Compare contract billing, actual site expenditures, and margin profitability</p>
          </div>
        </div>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold shadow-md transition"
        >
          <Printer className="w-4 h-4" />
          <span>Print P&L Statement</span>
        </button>
      </div>

      {/* Filter */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-3 no-print">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700">आर्थिक वर्ष (Fiscal Year):</span>
          <select
            value={fiscalYear}
            onChange={(e) => setFiscalYear(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none"
          >
            <option value="">सबै आर्थिक वर्ष (All Fiscal Years)</option>
            {getFiscalYearList().map((fy) => (
              <option key={fy.value} value={fy.value}>{fy.label}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700">Filter Site:</span>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="">All Construction Sites</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.project_name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* P&L Cards / Breakdown per site */}
      <div className="space-y-6">
        {loading ? (
          <Loader text="Auditing project revenue & cost ledgers..." />
        ) : (
          data.map((p) => {
            const earnedProfit = Number(p.earned_gross_profit ?? p.gross_profit ?? 0);
            const isProfit = earnedProfit >= 0;
            const isJV = p.project_type === 'joint_venture';
            return (
              <div key={p.project_id} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5 print:border-none print:shadow-none">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-4 gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {p.project_code}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 uppercase">
                        NFRS 15 · {p.cost_completion_percent || 0}% Cost Complete
                      </span>
                    </div>
                    <h3 className="text-base font-black text-slate-900 mt-1">{p.project_name}</h3>
                    <span className="text-[11px] text-slate-400 capitalize">
                      Type: {isJV ? `Joint Venture (${p.rp_share_percent}% RP : ${p.partner_share_percent}% Partner)` : 'Solo (100% RP)'}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[11px] text-slate-500 font-bold uppercase block">Earned Gross Profit (NFRS 15)</span>
                    <div className={`text-xl font-black font-mono ${isProfit ? 'text-emerald-600' : 'text-red-600'}`}>
                      {formatNPR(earnedProfit)}
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">
                      Margin: {p.margin_percent}% · Projected Final: {formatNPR(p.projected_final_profit || 0)}
                    </span>
                  </div>
                </div>

                {/* Cost-to-Cost progress bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold text-slate-600">
                    <span>Budget Progress (Pre-VAT Cost vs Approved Budget)</span>
                    <span className="font-mono">{p.cost_completion_percent || 0}% ({formatNPR(p.total_expense)} / {formatNPR(p.budget_total || 0)})</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.min(100, Number(p.cost_completion_percent || 0))}%` }} />
                  </div>
                </div>

                {/* Grid comparing NFRS 15 Revenue / Assets vs Expenses */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                    <h4 className="font-bold text-slate-800 uppercase tracking-wide text-[11px] mb-2">1. Contract Revenue &amp; Balances (Pre-VAT)</h4>
                    <div className="flex justify-between"><span className="text-slate-600">Contract Value:</span><span className="font-mono font-bold text-slate-900">{formatNPR(p.contract_value)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-600">Earned Revenue (Cost-to-Cost):</span><span className="font-mono font-bold text-indigo-700">{formatNPR(p.earned_revenue_nfrs15)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-600">IPC Billed Revenue:</span><span className="font-mono font-bold text-blue-700">{formatNPR(p.billed_revenue_ipc)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-600">Contract Asset (Unbilled) / Liability:</span><span className="font-mono font-bold">{formatNPR(p.unbilled_contract_asset)}</span></div>
                    <div className="flex justify-between border-t border-slate-200 pt-2"><span className="text-slate-600">Retention Receivable (Client Holdback):</span><span className="font-mono font-bold text-amber-700">{formatNPR(p.retention_receivable)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-600">Mobilization Advance Unrecovered:</span><span className="font-mono font-bold text-purple-700">{formatNPR(p.mobilization_advance_balance)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-600">Cash Received (Net Bank Inflow):</span><span className="font-mono font-bold text-emerald-700">{formatNPR(p.total_received)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-600">Advance Tax / TDS Receivable:</span><span className="font-mono font-bold text-slate-700">{formatNPR(p.tds_receivable)}</span></div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                    <div className="flex justify-between items-center">
                      <h4 className="font-bold text-slate-800 uppercase tracking-wide text-[11px]">2. Direct Site Costs (Excl. Input VAT)</h4>
                      <span className="font-mono font-black text-red-600">{formatNPR(p.total_expense)}</span>
                    </div>
                    {Number(p.input_vat_on_site || 0) > 0 && (
                      <div className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded">
                        Recoverable Input VAT (asset, excluded from cost): {formatNPR(p.input_vat_on_site)}
                      </div>
                    )}
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {p.expenses?.map((e, idx) => (
                        <div key={idx} className="flex justify-between text-[11px] py-1 border-b border-slate-200/50">
                          <span className="text-slate-600">{e.category_name}</span>
                          <span className="font-mono font-bold text-slate-800">{formatNPR(e.amount)}</span>
                        </div>
                      ))}
                      {(!p.expenses || p.expenses.length === 0) && (
                        <p className="text-slate-400 text-center py-2">No expenditures recorded.</p>
                      )}
                    </div>
                    <div className="border-t border-slate-200 pt-2 flex justify-between text-[11px] font-bold">
                      <span>Cash Flow Margin (Collected − Cost):</span>
                      <span className={`font-mono ${Number(p.cash_margin) >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>{formatNPR(p.cash_margin)}</span>
                    </div>
                  </div>
                </div>

                {/* NFRS 11 Joint Venture Split */}
                {isJV && (
                  <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-purple-700 block">NFRS 11 JV Split — RP Share ({p.rp_share_percent}%)</span>
                      <strong className="font-mono text-base text-purple-950">{formatNPR(p.rp_earned_profit)}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-purple-700 block">Partner Share ({p.partner_share_percent}%) · {p.partner_company_name || 'Partner'}</span>
                      <strong className="font-mono text-base text-purple-900">{formatNPR(p.partner_earned_profit)}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-purple-700 block">RP Billed / RP Cost Share</span>
                      <strong className="font-mono text-xs text-slate-800">{formatNPR(p.rp_billed_revenue)} / {formatNPR(p.rp_cost_share)}</strong>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {data.length === 0 && !loading && (
          <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-400 text-xs">
            No projects available for P&L computation.
          </div>
        )}
      </div>
    </div>
  );
}
