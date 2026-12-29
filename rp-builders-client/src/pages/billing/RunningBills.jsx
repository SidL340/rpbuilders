import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet, Plus, Printer, CheckCircle2, Trash2, Landmark,
  ShieldCheck, Clock, ArrowRight, AlertCircle
} from 'lucide-react';
import { billingAPI, projectsAPI, accountsAPI } from '../../services/api';
import { formatNPR } from '../../utils/helpers';
import { todayBS, bsToAd, getFiscalYearList } from '../../utils/nepaliDate';
import { calculateIpcPreview } from '../../utils/nepalTax';
import { useCompany } from '../../contexts/CompanyContext';
import Modal from '../../components/ui/Modal';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

const BILL_TYPE_LABELS = {
  mobilization_advance: 'Mobilization Advance (पेश्की)',
  running_bill: 'Running Bill / IPC (रनिङ बिल)',
  final_bill: 'Final Bill (अन्तिम बिल)',
  retention_release_1: 'Retention Release 1st Half (धरौटी १)',
  retention_release_2: 'Retention Release 2nd Half (धरौटी २)',
};

export default function RunningBills() {
  const { company } = useCompany();
  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState({});
  const [projects, setProjects] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [projectFilter, setProjectFilter] = useState('');
  const [fyFilter, setFyFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [isNewOpen, setIsNewOpen] = useState(false);
  const [receiveTarget, setReceiveTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    project_id: '',
    ipc_no: 'IPC-01',
    bill_type: 'running_bill',
    bill_date_bs: todayBS(),
    measurement_book_ref: '',
    gross_work_done: '',
    price_adjustment: '0',
    vat_percent: '13',
    tds_percent: '1.5',
    retention_percent: '5',
    advance_recovery: '0',
    liquidated_damages: '0',
    mark_received: false,
    receipt_account_id: '',
    payment_mode: 'bank_transfer',
    cheque_no: '',
    remarks: '',
  });

  const [receiveForm, setReceiveForm] = useState({
    receipt_account_id: '',
    receipt_date_bs: todayBS(),
    payment_mode: 'bank_transfer',
    cheque_no: '',
    bank_voucher_no: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [bRes, pRes, aRes] = await Promise.all([
        billingAPI.getIpcs({ project_id: projectFilter || undefined, fiscal_year: fyFilter || undefined }),
        projectsAPI.getAll(),
        accountsAPI.getAll(),
      ]);
      if (bRes.data?.success) {
        setBills(bRes.data.data.bills || []);
        setSummary(bRes.data.data.summary || {});
      }
      if (pRes.data?.success) setProjects(pRes.data.data || []);
      if (aRes.data?.success) {
        const accs = aRes.data.data || [];
        setAccounts(accs);
        if (accs.length > 0) {
          setForm(prev => ({ ...prev, receipt_account_id: prev.receipt_account_id || accs[0].id }));
          setReceiveForm(prev => ({ ...prev, receipt_account_id: prev.receipt_account_id || accs[0].id }));
        }
      }
    } catch {
      toast.error('Failed to load client running bills');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [projectFilter, fyFilter]);

  const preview = calculateIpcPreview(form);

  const handleProjectChange = (pid) => {
    const proj = projects.find(p => String(p.id) === String(pid));
    setForm(prev => ({
      ...prev,
      project_id: pid,
      vat_percent: proj && proj.vat_applicable === 0 ? '0' : '13',
      retention_percent: proj?.retention_percent !== undefined ? String(proj.retention_percent) : '5',
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.project_id || !form.ipc_no || !form.gross_work_done) {
      return toast.error('Project, IPC No., and Gross Work Amount are required');
    }
    try {
      setSubmitting(true);
      const res = await billingAPI.createIpc({
        ...form,
        bill_date_ad: bsToAd(form.bill_date_bs),
        gross_work_done: parseFloat(form.gross_work_done) || 0,
        price_adjustment: parseFloat(form.price_adjustment) || 0,
        vat_percent: parseFloat(form.vat_percent) || 0,
        tds_percent: parseFloat(form.tds_percent) || 0,
        retention_percent: parseFloat(form.retention_percent) || 0,
        advance_recovery: parseFloat(form.advance_recovery) || 0,
        liquidated_damages: parseFloat(form.liquidated_damages) || 0,
      });
      if (res.data?.success) {
        toast.success(res.data.message);
        setIsNewOpen(false);
        setForm(prev => ({ ...prev, gross_work_done: '', price_adjustment: '0', advance_recovery: '0', liquidated_damages: '0', measurement_book_ref: '', remarks: '' }));
        loadData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save IPC bill');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReceive = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await billingAPI.receiveIpc(receiveTarget.id, receiveForm);
      if (res.data?.success) {
        toast.success(res.data.message);
        setReceiveTarget(null);
        loadData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to mark received');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (bill) => {
    if (!window.confirm(`Delete ${bill.ipc_no} (${formatNPR(bill.net_receivable)})? Any linked bank receipt voucher will also be reversed.`)) return;
    try {
      const res = await billingAPI.deleteIpc(bill.id);
      if (res.data?.success) {
        toast.success(res.data.message);
        loadData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete IPC');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black uppercase tracking-wider mb-1">
            PPA 2063 / PPR 2064 · NFRS 15
          </div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">
            Client Running Bills / IPC &amp; Retention Register
          </h2>
          <p className="text-xs text-slate-500">
            Track certified running bills (रनिङ बिल), 13% Output VAT, 1.5% TDS Receivable, 5% Retention Money, Mobilization Advance recovery &amp; DLP expiry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Register</span>
          </button>
          <button
            onClick={() => setIsNewOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Running Bill / IPC</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 no-print">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-slate-400">Certified Pre-VAT</span>
          <div className="text-lg font-black font-mono text-slate-900 mt-1">{formatNPR(summary.total_certified_pre_vat || 0)}</div>
          <span className="text-[10px] text-slate-500">Output VAT: {formatNPR(summary.total_output_vat || 0)}</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-emerald-700">Cash Collected</span>
          <div className="text-lg font-black font-mono text-emerald-700 mt-1">{formatNPR(summary.total_cash_received || 0)}</div>
          <span className="text-[10px] text-slate-500">Pending: {formatNPR(summary.pending_receivable || 0)}</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-amber-700">Retention Receivable</span>
          <div className="text-lg font-black font-mono text-amber-700 mt-1">{formatNPR(summary.retention_balance || 0)}</div>
          <span className="text-[10px] text-slate-500">Released: {formatNPR(summary.total_retention_released || 0)}</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-indigo-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-indigo-700">TDS Receivable (Tax)</span>
          <div className="text-lg font-black font-mono text-indigo-700 mt-1">{formatNPR(summary.total_tds_receivable || 0)}</div>
          <span className="text-[10px] text-slate-500">Advance Income Tax</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-purple-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-purple-700">Mob. Advance Held</span>
          <div className="text-lg font-black font-mono text-purple-700 mt-1">{formatNPR(summary.advance_balance || 0)}</div>
          <span className="text-[10px] text-slate-500">Recovered: {formatNPR(summary.total_advance_recovered || 0)}</span>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 flex flex-wrap items-center gap-3 no-print">
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
        >
          <option value="">All Construction Sites</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.project_name}</option>)}
        </select>

        <select
          value={fyFilter}
          onChange={(e) => setFyFilter(e.target.value)}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
        >
          <option value="">All Fiscal Years</option>
          {getFiscalYearList().map(fy => <option key={fy.value} value={fy.value}>{fy.label}</option>)}
        </select>
      </div>

      {/* Print Header */}
      <div className="hidden print:block text-center border-b-2 border-slate-900 pb-4 mb-4">
        <div className="flex items-center justify-center gap-4 mb-2">
          <img src={company?.company_logo_data || '/logo.png'} alt="Logo" onError={(e) => { e.currentTarget.src = '/logo.png'; }} className="w-14 h-14 object-contain" />
          <div className="text-left">
            <h2 className="text-2xl font-black uppercase text-slate-900">{company?.company_name || 'R.P. BUILDERS PVT. LTD.'}</h2>
            <p className="text-xs text-slate-700">{company?.company_address || 'Chandranigahapur, Rautahat, Madhesh Province, Nepal'}{company?.company_pan ? ` • PAN: ${company.company_pan}` : ''}</p>
          </div>
        </div>
        <h3 className="text-base font-black underline uppercase">CLIENT RUNNING BILLS (IPC) &amp; RETENTION REGISTER</h3>
      </div>

      {/* Bills Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? <Loader text="Loading client running bills..." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                  <th className="py-3 px-3">Date (BS)</th>
                  <th className="py-3 px-3">IPC / Type</th>
                  <th className="py-3 px-3">Project Site</th>
                  <th className="py-3 px-3 text-right">Pre-VAT Subtotal</th>
                  <th className="py-3 px-3 text-right">VAT (13%)</th>
                  <th className="py-3 px-3 text-right">TDS</th>
                  <th className="py-3 px-3 text-right">Retention</th>
                  <th className="py-3 px-3 text-right">Adv. Rec. / LD</th>
                  <th className="py-3 px-3 text-right">Net Receivable</th>
                  <th className="py-3 px-3 text-center">Status / DLP</th>
                  <th className="py-3 px-3 text-center no-print">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bills.map(b => (
                  <tr key={b.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3 font-mono whitespace-nowrap">{b.bill_date_bs}</td>
                    <td className="py-3 px-3">
                      <div className="font-mono font-bold text-blue-700">{b.ipc_no}</div>
                      <div className="text-[10px] text-slate-500">{BILL_TYPE_LABELS[b.bill_type] || b.bill_type}</div>
                      {b.measurement_book_ref && <div className="text-[9px] font-mono text-slate-400">MB: {b.measurement_book_ref}</div>}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{b.project_name}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold">{formatNPR(b.subtotal_pre_vat)}</td>
                    <td className="py-3 px-3 text-right font-mono text-emerald-700">{Number(b.vat_amount) > 0 ? `+${formatNPR(b.vat_amount)}` : '—'}</td>
                    <td className="py-3 px-3 text-right font-mono text-indigo-700">{Number(b.tds_amount) > 0 ? `-${formatNPR(b.tds_amount)}` : '—'}</td>
                    <td className="py-3 px-3 text-right font-mono text-amber-700">{Number(b.retention_amount) > 0 ? `-${formatNPR(b.retention_amount)}` : '—'}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600">
                      {(Number(b.advance_recovery) + Number(b.liquidated_damages)) > 0
                        ? `-${formatNPR(Number(b.advance_recovery) + Number(b.liquidated_damages))}`
                        : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-slate-900">{formatNPR(b.net_receivable)}</td>
                    <td className="py-3 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        b.status === 'received' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {b.status === 'received' ? 'Collected' : 'Certified'}
                      </span>
                      {b.dlp_end_date_bs && (
                        <div className="text-[9px] font-mono text-slate-500 mt-0.5">DLP: {b.dlp_end_date_bs}</div>
                      )}
                      {b.voucher_no && (
                        <div className="text-[9px] font-mono text-blue-600">{b.voucher_no}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center no-print">
                      <div className="flex items-center justify-center gap-1.5">
                        {b.status !== 'received' && (
                          <button
                            onClick={() => setReceiveTarget(b)}
                            className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                          >
                            Collect
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(b)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                          title="Delete & reverse"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {bills.length === 0 && (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-400">
                      No client running bills / IPCs recorded yet. Click <strong>New Running Bill / IPC</strong> to add your first certified bill or mobilization advance.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New IPC Modal */}
      <Modal isOpen={isNewOpen} onClose={() => setIsNewOpen(false)} title="Record Client Running Bill / IPC (PPA 2063)" size="lg">
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Project Site *</label>
              <select
                required
                value={form.project_id}
                onChange={(e) => handleProjectChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="">-- Select Construction Site --</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.project_name} ({p.project_code})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">IPC / Bill No. *</label>
              <input
                type="text"
                required
                value={form.ipc_no}
                onChange={(e) => setForm({ ...form, ipc_no: e.target.value })}
                placeholder="IPC-01 / FINAL"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Bill Type *</label>
              <select
                value={form.bill_type}
                onChange={(e) => setForm({ ...form, bill_type: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {Object.entries(BILL_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Bill Date (BS) *</label>
              <input
                type="text"
                required
                value={form.bill_date_bs}
                onChange={(e) => setForm({ ...form, bill_date_bs: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">MB Book Reference</label>
              <input
                type="text"
                value={form.measurement_book_ref}
                onChange={(e) => setForm({ ...form, measurement_book_ref: e.target.value })}
                placeholder="e.g. MB-04 Pg 12-18"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-900 mb-1">Gross Work Done (Pre-VAT NPR) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={form.gross_work_done}
                onChange={(e) => setForm({ ...form, gross_work_done: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
              />
            </div>

            {(form.bill_type === 'running_bill' || form.bill_type === 'final_bill') && (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Price Adjustment (+/-)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.price_adjustment}
                    onChange={(e) => setForm({ ...form, price_adjustment: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">VAT % (Standard 13%)</label>
                  <select value={form.vat_percent} onChange={(e) => setForm({ ...form, vat_percent: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                    <option value="13">13% VAT</option>
                    <option value="0">0% Exempt / Non-VAT</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">TDS % (On Pre-VAT)</label>
                  <input type="number" step="0.1" value={form.tds_percent} onChange={(e) => setForm({ ...form, tds_percent: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Retention % (PPA: 5%)</label>
                  <input type="number" step="0.1" value={form.retention_percent} onChange={(e) => setForm({ ...form, retention_percent: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mob. Advance Recovery</label>
                  <input type="number" step="0.01" value={form.advance_recovery} onChange={(e) => setForm({ ...form, advance_recovery: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Liquidated Damages (LD)</label>
                  <input type="number" step="0.01" value={form.liquidated_damages} onChange={(e) => setForm({ ...form, liquidated_damages: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono" />
                </div>
              </>
            )}
          </div>

          {/* Live PPA 2063 Calculation Breakdown */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5 font-mono text-xs">
            <div className="font-sans font-black text-slate-800 uppercase text-[10px] mb-2">
              Live PPA 2063 / IRD Pre-VAT Calculation Breakdown
            </div>
            <div className="flex justify-between"><span>Subtotal (Pre-VAT Work Value):</span><strong>{formatNPR(preview.subtotal)}</strong></div>
            <div className="flex justify-between text-emerald-700"><span>+ VAT ({form.vat_percent}% on Pre-VAT):</span><span>+{formatNPR(preview.vat)}</span></div>
            <div className="flex justify-between text-indigo-700"><span>− TDS ({form.tds_percent}% strictly on Pre-VAT):</span><span>−{formatNPR(preview.tds)}</span></div>
            <div className="flex justify-between text-amber-700"><span>− Retention Money ({form.retention_percent}% on Pre-VAT):</span><span>−{formatNPR(preview.retention)}</span></div>
            {(preview.advanceRecovery + preview.ld) > 0 && (
              <div className="flex justify-between text-red-700"><span>− Advance Recovery / LD:</span><span>−{formatNPR(preview.advanceRecovery + preview.ld)}</span></div>
            )}
            <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-black text-blue-900">
              <span className="font-sans">Net Receivable to Bank:</span>
              <span>{formatNPR(preview.net)}</span>
            </div>
          </div>

          {/* Optional immediate bank receipt posting */}
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-3">
            <label className="flex items-center gap-2 font-bold text-emerald-900 cursor-pointer">
              <input
                type="checkbox"
                checked={form.mark_received}
                onChange={(e) => setForm({ ...form, mark_received: e.target.checked })}
              />
              <span>Payment already received — auto-post Receipt Voucher &amp; update bank balance</span>
            </label>
            {form.mark_received && (
              <div className="grid grid-cols-2 gap-3">
                <select
                  required
                  value={form.receipt_account_id}
                  onChange={(e) => setForm({ ...form, receipt_account_id: e.target.value })}
                  className="px-3 py-2 border border-emerald-200 rounded-xl bg-white"
                >
                  {accounts.map(a => <option key={a.id} value={a.id}>{a.account_name} ({formatNPR(a.current_balance)})</option>)}
                </select>
                <input
                  type="text"
                  value={form.cheque_no}
                  onChange={(e) => setForm({ ...form, cheque_no: e.target.value })}
                  placeholder="Cheque / Bank Ref No."
                  className="px-3 py-2 border border-emerald-200 rounded-xl bg-white font-mono"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setIsNewOpen(false)} className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 cursor-pointer">Cancel</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">
              {submitting ? 'Saving...' : 'Save Running Bill / IPC'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Collect Payment Modal */}
      {receiveTarget && (
        <Modal isOpen={Boolean(receiveTarget)} onClose={() => setReceiveTarget(null)} title={`Collect Payment — ${receiveTarget.ipc_no}`} size="md">
          <form onSubmit={handleConfirmReceive} className="space-y-4 text-xs">
            <div className="p-3 bg-blue-50 rounded-xl border border-blue-200 flex justify-between font-bold">
              <span>Net Amount to Deposit:</span>
              <span className="font-mono text-blue-900 text-sm">{formatNPR(receiveTarget.net_receivable)}</span>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Deposit Bank / Cash Account *</label>
              <select
                required
                value={receiveForm.receipt_account_id}
                onChange={(e) => setReceiveForm({ ...receiveForm, receipt_account_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {accounts.map(a => <option key={a.id} value={a.id}>{a.account_name} ({formatNPR(a.current_balance)})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Receipt Date (BS)</label>
                <input type="text" value={receiveForm.receipt_date_bs} onChange={(e) => setReceiveForm({ ...receiveForm, receipt_date_bs: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cheque / Ref No.</label>
                <input type="text" value={receiveForm.cheque_no} onChange={(e) => setReceiveForm({ ...receiveForm, cheque_no: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setReceiveTarget(null)} className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" disabled={submitting} className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer">
                {submitting ? 'Posting...' : 'Confirm & Create Receipt Voucher'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
