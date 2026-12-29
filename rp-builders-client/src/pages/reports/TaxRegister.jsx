import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Printer, Download, ShieldAlert, FileCheck2 } from 'lucide-react';
import { reportsAPI } from '../../services/api';
import { formatNPR } from '../../utils/helpers';
import { BS_MONTHS, BS_MONTHS_EN, getFiscalYearList } from '../../utils/nepaliDate';
import { getIrdDepositDeadline } from '../../utils/nepalTax';
import { useCompany } from '../../contexts/CompanyContext';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

export default function TaxRegister() {
  const { company } = useCompany();
  const [fiscalYear, setFiscalYear] = useState('2083/84');
  const [monthBs, setMonthBs] = useState('');
  const [data, setData] = useState({ summary: {}, tds_payable_entries: [], tds_receivable_entries: [], vat_sales_entries: [], vat_purchase_entries: [] });
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await reportsAPI.taxSummary({
        fiscal_year: fiscalYear || undefined,
        month_bs: monthBs || undefined,
      });
      if (res.data?.success) setData(res.data.data);
    } catch {
      toast.error('Failed to load IRD tax compliance register');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [fiscalYear, monthBs]);

  const fyStartYear = parseInt((fiscalYear || '2083/84').split('/')[0], 10) || 2083;
  const monthOptions = [
    ...Array.from({ length: 9 }, (_, i) => {
      const m = i + 4;
      return { value: `${fyStartYear}-${String(m).padStart(2, '0')}`, label: `${BS_MONTHS_EN[m - 1]} (${BS_MONTHS[m - 1]}) ${fyStartYear}` };
    }),
    ...Array.from({ length: 3 }, (_, i) => {
      const m = i + 1;
      return { value: `${fyStartYear + 1}-${String(m).padStart(2, '0')}`, label: `${BS_MONTHS_EN[m - 1]} (${BS_MONTHS[m - 1]}) ${fyStartYear + 1}` };
    }),
  ];

  const exportCsv = () => {
    const rows = [
      ['Register', 'Date_BS', 'Voucher_No', 'Party', 'PAN', 'Bill_No', 'Pre_VAT_Base', 'VAT_13', 'TDS_Rate', 'TDS_Amount'],
      ...data.tds_payable_entries.map(r => ['TDS_PAYABLE', r.voucher_date_bs, r.voucher_no, r.party_name || '', r.party_pan || '', r.bill_no || '', r.taxable_amount, r.vat_amount, r.tds_percent, r.tds_amount]),
      ...data.tds_receivable_entries.map(r => ['TDS_RECEIVABLE', r.voucher_date_bs, r.voucher_no, r.party_name || '', r.party_pan || '', r.bill_no || '', r.taxable_amount, r.vat_amount, r.tds_percent, r.tds_amount]),
    ];
    const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = `rp_builders_ird_tax_register_${monthBs || fiscalYear.replace('/', '-')}.csv`;
    a.click();
  };

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <Link to="/erp/reports" className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
              IRD Nepal · Finance Act 2082/83/84
            </span>
            <h2 className="text-xl font-black text-slate-900 tracking-tight mt-0.5">
              e-TDS &amp; VAT Compliance Register (कर तथा भ्याट विवरण)
            </h2>
            <p className="text-xs text-slate-500">Monthly withholding tax (pre-VAT base) &amp; 13% Output vs Input VAT summary for IRD filing.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer">
            <Download className="w-4 h-4" />
            <span>CSV for CA / IRD</span>
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold cursor-pointer">
            <Printer className="w-4 h-4" />
            <span>Print Register</span>
          </button>
        </div>
      </div>

      {/* Filters & Deadline */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <select value={fiscalYear} onChange={(e) => { setFiscalYear(e.target.value); setMonthBs(''); }} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold">
            <option value="">All Fiscal Years</option>
            {getFiscalYearList().map(fy => <option key={fy.value} value={fy.value}>{fy.label}</option>)}
          </select>
          <select value={monthBs} onChange={(e) => setMonthBs(e.target.value)} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold">
            <option value="">Full Fiscal Year (All Months)</option>
            {monthOptions.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span>IRD e-TDS / VAT Deposit Deadline: <strong>{monthBs ? getIrdDepositDeadline(monthBs) : '25th of following BS month'}</strong></span>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-red-200">
          <span className="text-[10px] font-bold uppercase text-red-700">TDS Payable to IRD</span>
          <div className="text-lg font-black font-mono text-red-700 mt-1">{formatNPR(s.total_tds_payable || 0)}</div>
          <span className="text-[10px] text-slate-500">Withheld from vendors</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-indigo-200">
          <span className="text-[10px] font-bold uppercase text-indigo-700">TDS Receivable (Credit)</span>
          <div className="text-lg font-black font-mono text-indigo-700 mt-1">{formatNPR(s.total_tds_receivable || 0)}</div>
          <span className="text-[10px] text-slate-500">Withheld by clients</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase text-slate-500">Output VAT (Sales 13%)</span>
          <div className="text-lg font-black font-mono text-slate-900 mt-1">{formatNPR(s.output_vat || 0)}</div>
          <span className="text-[10px] text-slate-500">Input VAT: {formatNPR(s.input_vat || 0)}</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-emerald-200">
          <span className="text-[10px] font-bold uppercase text-emerald-700">
            {(s.net_vat_payable || 0) >= 0 ? 'Net VAT Payable' : 'VAT Credit Forward'}
          </span>
          <div className={`text-lg font-black font-mono mt-1 ${(s.net_vat_payable || 0) >= 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
            {formatNPR(Math.abs(s.net_vat_payable || 0))}
          </div>
          <span className="text-[10px] text-slate-500">Output − Input VAT</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-amber-200">
          <span className="text-[10px] font-bold uppercase text-amber-700">Retention Held / Rec.</span>
          <div className="text-sm font-black font-mono text-slate-900 mt-1">Pay: {formatNPR(s.retention_payable_net || 0)}</div>
          <span className="text-[10px] font-mono text-amber-700">Rec: {formatNPR(s.retention_receivable_net || 0)}</span>
        </div>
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
        <h3 className="text-base font-black underline uppercase">IRD e-TDS &amp; VAT COMPLIANCE REGISTER ({monthBs || fiscalYear || 'All'})</h3>
      </div>

      {loading ? <Loader text="Compiling IRD tax registers..." /> : (
        <div className="space-y-6">
          {/* TDS Payable Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-black text-xs uppercase text-slate-900">1. e-TDS Payable Register (Withheld on Supplier / Thekedar / Rent Bills)</h3>
              <span className="font-mono font-bold text-xs text-red-700">{formatNPR(s.total_tds_payable || 0)}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b">
                    <th className="py-2.5 px-3">Date (BS)</th>
                    <th className="py-2.5 px-3">Voucher</th>
                    <th className="py-2.5 px-3">Party / Payee</th>
                    <th className="py-2.5 px-3">PAN No.</th>
                    <th className="py-2.5 px-3">Bill No.</th>
                    <th className="py-2.5 px-3 text-right">Pre-VAT Base</th>
                    <th className="py-2.5 px-3 text-right">Rate</th>
                    <th className="py-2.5 px-3 text-right">TDS Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.tds_payable_entries.map(r => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-3 font-mono">{r.voucher_date_bs}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{r.voucher_no}</td>
                      <td className="py-2.5 px-3 font-semibold">{r.party_name || '—'}</td>
                      <td className="py-2.5 px-3 font-mono">{r.party_pan || 'Missing PAN'}</td>
                      <td className="py-2.5 px-3 font-mono">{r.bill_no || '—'}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatNPR(r.taxable_amount)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{r.tds_percent}%</td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-red-700">{formatNPR(r.tds_amount)}</td>
                    </tr>
                  ))}
                  {data.tds_payable_entries.length === 0 && (
                    <tr><td colSpan={8} className="py-6 text-center text-slate-400">No TDS deductions recorded in this period.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* TDS Receivable Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-black text-xs uppercase text-slate-900">2. Advance Income Tax / TDS Receivable (Withheld by Clients)</h3>
              <span className="font-mono font-bold text-xs text-indigo-700">{formatNPR(s.total_tds_receivable || 0)}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b">
                    <th className="py-2.5 px-3">Date (BS)</th>
                    <th className="py-2.5 px-3">Voucher</th>
                    <th className="py-2.5 px-3">Site / Client</th>
                    <th className="py-2.5 px-3">IPC / Bill</th>
                    <th className="py-2.5 px-3 text-right">Pre-VAT Base</th>
                    <th className="py-2.5 px-3 text-right">Rate</th>
                    <th className="py-2.5 px-3 text-right">TDS Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.tds_receivable_entries.map(r => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-3 font-mono">{r.voucher_date_bs}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{r.voucher_no}</td>
                      <td className="py-2.5 px-3 font-semibold">{r.project_name || r.party_name || '—'}</td>
                      <td className="py-2.5 px-3 font-mono">{r.bill_no || '—'}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatNPR(r.taxable_amount)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{r.tds_percent}%</td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-indigo-700">{formatNPR(r.tds_amount)}</td>
                    </tr>
                  ))}
                  {data.tds_receivable_entries.length === 0 && (
                    <tr><td colSpan={7} className="py-6 text-center text-slate-400">No client-withheld TDS recorded in this period.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* VAT Summary Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-black text-xs uppercase text-slate-900">3. Output VAT (Sales / Client Bills)</h3>
                <span className="font-mono font-bold text-xs text-slate-900">{formatNPR(s.output_vat || 0)}</span>
              </div>
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-slate-100">
                  {data.vat_sales_entries.map(r => (
                    <tr key={r.id}>
                      <td className="py-2 px-3 font-mono">{r.voucher_date_bs}</td>
                      <td className="py-2 px-3">{r.bill_no || r.voucher_no}</td>
                      <td className="py-2 px-3 text-right font-mono">{formatNPR(r.taxable_amount)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">{formatNPR(r.vat_amount)}</td>
                    </tr>
                  ))}
                  {data.vat_sales_entries.length === 0 && <tr><td colSpan={4} className="py-5 text-center text-slate-400">No Output VAT invoices yet.</td></tr>}
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-black text-xs uppercase text-slate-900">4. Input VAT (VAT-Registered Purchases)</h3>
                <span className="font-mono font-bold text-xs text-emerald-700">{formatNPR(s.input_vat || 0)}</span>
              </div>
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-slate-100">
                  {data.vat_purchase_entries.map(r => (
                    <tr key={r.id}>
                      <td className="py-2 px-3 font-mono">{r.voucher_date_bs}</td>
                      <td className="py-2 px-3">{r.bill_no || r.voucher_no}</td>
                      <td className="py-2 px-3 text-right font-mono">{formatNPR(r.taxable_amount)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">{formatNPR(r.vat_amount)}</td>
                    </tr>
                  ))}
                  {data.vat_purchase_entries.length === 0 && <tr><td colSpan={4} className="py-5 text-center text-slate-400">No Input VAT invoices yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
