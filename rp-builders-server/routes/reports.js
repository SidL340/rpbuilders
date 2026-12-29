const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authenticate } = require('../middleware/auth');

// GET /api/reports/daybook - day book report
router.get('/daybook', authenticate, async (req, res) => {
  try {
    const { from_date_bs, to_date_bs, fiscal_year, project_id, type } = req.query;
    let query = `SELECT * FROM v_voucher_summary WHERE 1=1`;
    const params = [];

    if (fiscal_year) { query += ` AND fiscal_year = ?`; params.push(fiscal_year); }
    if (from_date_bs) { query += ` AND voucher_date_bs >= ?`; params.push(from_date_bs); }
    if (to_date_bs) { query += ` AND voucher_date_bs <= ?`; params.push(to_date_bs); }
    if (project_id) { query += ` AND project_id = ?`; params.push(project_id); }
    if (type) { query += ` AND voucher_type = ?`; params.push(type); }

    query += ` ORDER BY voucher_date_bs ASC, id ASC`;
    const [rows] = await pool.query(query, params);

    // Group by date
    const byDate = {};
    let grandDebit = 0;
    let grandCredit = 0;

    rows.forEach(r => {
      if (!byDate[r.voucher_date_bs]) {
        byDate[r.voucher_date_bs] = { date_bs: r.voucher_date_bs, vouchers: [], totalDebit: 0, totalCredit: 0 };
      }
      const debit = r.voucher_type === 'payment' ? parseFloat(r.net_amount) : 0;
      const credit = r.voucher_type === 'receipt' ? parseFloat(r.net_amount) : 0;
      byDate[r.voucher_date_bs].vouchers.push(r);
      byDate[r.voucher_date_bs].totalDebit += debit;
      byDate[r.voucher_date_bs].totalCredit += credit;
      grandDebit += debit;
      grandCredit += credit;
    });

    res.json({
      success: true,
      data: {
        days: Object.values(byDate),
        grandTotals: { totalDebit: grandDebit, totalCredit: grandCredit, netFlow: grandCredit - grandDebit }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/reports/expense-summary - by category
router.get('/expense-summary', authenticate, async (req, res) => {
  try {
    const { project_id, fiscal_year, from_date_bs, to_date_bs } = req.query;
    let query = `
      SELECT 
        ec.id as category_id,
        COALESCE(parent.name, ec.name) as main_category,
        ec.name as category_name,
        ec.code,
        COUNT(v.id) as transaction_count,
        COALESCE(SUM(v.net_amount), 0) as total_amount
      FROM expense_categories ec
      LEFT JOIN expense_categories parent ON ec.parent_id = parent.id
      JOIN vouchers v ON v.category_id = ec.id
      WHERE v.voucher_type = 'payment' AND v.status = 'approved'
    `;
    const params = [];

    if (fiscal_year) { query += ` AND v.fiscal_year = ?`; params.push(fiscal_year); }
    if (project_id) { query += ` AND v.project_id = ?`; params.push(project_id); }
    if (from_date_bs) { query += ` AND v.voucher_date_bs >= ?`; params.push(from_date_bs); }
    if (to_date_bs) { query += ` AND v.voucher_date_bs <= ?`; params.push(to_date_bs); }

    query += ` GROUP BY ec.id, parent.name, ec.name, ec.code ORDER BY total_amount DESC`;

    const [rows] = await pool.query(query, params);
    const grandTotal = rows.reduce((sum, r) => sum + parseFloat(r.total_amount), 0);

    const withPercent = rows.map(r => ({
      ...r,
      percent: grandTotal > 0 ? ((parseFloat(r.total_amount) / grandTotal) * 100).toFixed(2) : 0
    }));

    res.json({ success: true, data: { items: withPercent, grandTotal } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/reports/profit-loss - real NFRS 15 (Cost-to-Cost) & NFRS 11 (JV Share) P&L
router.get('/profit-loss', authenticate, async (req, res) => {
  try {
    await pool.dbReady;
    const { project_id, fiscal_year } = req.query;
    let query = `SELECT * FROM projects WHERE 1=1`;
    const params = [];
    if (project_id) { query += ` AND id = ?`; params.push(project_id); }

    const [projects] = await pool.query(query, params);
    const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

    const results = [];
    for (const p of projects) {
      // Cash receipts (actual cash collected) & pre-VAT revenue on receipt vouchers
      let recQuery = `SELECT COALESCE(SUM(net_amount), 0) AS total_received,
                             COALESCE(SUM(COALESCE(taxable_amount, gross_amount)), 0) AS voucher_rev_pre_vat,
                             COALESCE(SUM(COALESCE(vat_amount, 0)), 0) AS output_vat,
                             COALESCE(SUM(COALESCE(tds_amount, 0)), 0) AS tds_receivable
                      FROM vouchers WHERE project_id = ? AND voucher_type = 'receipt' AND status = 'approved'`;
      const recParams = [p.id];
      if (fiscal_year) { recQuery += ` AND fiscal_year = ?`; recParams.push(fiscal_year); }
      const [income] = await pool.query(recQuery, recParams);

      // Client IPC Running Bills (NFRS 15 certified billing, retention & mobilization advance)
      let ipcQuery = `SELECT * FROM client_running_bills WHERE project_id = ? AND status != 'cancelled'`;
      const ipcParams = [p.id];
      if (fiscal_year) { ipcQuery += ` AND fiscal_year = ?`; ipcParams.push(fiscal_year); }
      const [ipcs] = await pool.query(ipcQuery, ipcParams);

      let billedPreVat = 0;
      let retentionWithheld = 0;
      let retentionReleased = 0;
      let advReceived = 0;
      let advRecovered = 0;
      for (const b of ipcs) {
        if (b.bill_type === 'running_bill' || b.bill_type === 'final_bill') {
          billedPreVat += Number(b.subtotal_pre_vat || 0);
          retentionWithheld += Number(b.retention_amount || 0);
          advRecovered += Number(b.advance_recovery || 0);
        } else if (b.bill_type === 'mobilization_advance') {
          advReceived += Number(b.subtotal_pre_vat || 0);
        } else if (b.bill_type === 'retention_release_1' || b.bill_type === 'retention_release_2') {
          retentionReleased += Number(b.gross_work_done || 0);
        }
      }
      const retentionReceivable = r2(Math.max(0, retentionWithheld - retentionReleased));
      const mobilizationBalance = r2(Math.max(0, advReceived - advRecovered));

      // Expenses by category (excluding retention_release payments so liability settlement is NEVER double-counted as expense!)
      let expQuery = `SELECT ec.name AS category_name,
                             SUM(COALESCE(v.taxable_amount, v.gross_amount)) AS amount,
                             SUM(COALESCE(v.vat_amount, 0)) AS vat_amount
                      FROM vouchers v
                      JOIN expense_categories ec ON v.category_id = ec.id
                      WHERE v.project_id = ? AND v.voucher_type = 'payment' AND v.status = 'approved'
                        AND COALESCE(v.tds_category, '') != 'retention_release'`;
      const expParams = [p.id];
      if (fiscal_year) { expQuery += ` AND v.fiscal_year = ?`; expParams.push(fiscal_year); }
      expQuery += ` GROUP BY ec.name ORDER BY amount DESC`;
      const [expenses] = await pool.query(expQuery, expParams);

      const totalExpensePreVat = r2(expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0));
      const inputVatOnSite = r2(expenses.reduce((sum, e) => sum + Number(e.vat_amount || 0), 0));
      const contractVal = r2(p.contract_value || 0);
      const budgetTotal = r2(p.budget_total || 0);
      const totalRec = r2(income[0]?.total_received || 0);
      const tdsRec = r2(income[0]?.tds_receivable || 0);

      // NFRS 15 Cost-to-Cost % Complete & Earned Revenue
      const effectiveCostBase = budgetTotal > 0 ? budgetTotal : 0;
      const costPct = effectiveCostBase > 0 ? Math.min(100, r2((totalExpensePreVat / effectiveCostBase) * 100)) : 0;
      const earnedRevenueNfrs15 = effectiveCostBase > 0 ? r2((costPct / 100) * contractVal) : r2(billedPreVat || income[0]?.voucher_rev_pre_vat || 0);
      const effectiveBilled = r2(ipcs.length > 0 ? billedPreVat : (income[0]?.voucher_rev_pre_vat || 0));
      const unbilledContractAsset = r2(earnedRevenueNfrs15 - effectiveBilled);
      const earnedGrossProfit = r2(earnedRevenueNfrs15 - totalExpensePreVat);
      const billedGrossProfit = r2(effectiveBilled - totalExpensePreVat);
      const projectedFinalProfit = r2(contractVal - (budgetTotal > 0 ? budgetTotal : totalExpensePreVat));

      // NFRS 11 Joint Operations share
      const rpPct = p.project_type === 'joint_venture' ? Number(p.rp_share_percent || 50) : 100;
      const partnerPct = p.project_type === 'joint_venture' ? Number(p.partner_share_percent || (100 - rpPct)) : 0;

      results.push({
        project_id: p.id,
        project_name: p.project_name,
        project_code: p.project_code,
        project_type: p.project_type,
        partner_company_name: p.partner_company_name,
        rp_share_percent: rpPct,
        partner_share_percent: partnerPct,
        contract_value: contractVal,
        budget_total: budgetTotal,
        cost_completion_percent: costPct,
        earned_revenue_nfrs15: earnedRevenueNfrs15,
        billed_revenue_ipc: effectiveBilled,
        unbilled_contract_asset: unbilledContractAsset,
        retention_receivable: retentionReceivable,
        mobilization_advance_balance: mobilizationBalance,
        tds_receivable: tdsRec,
        input_vat_on_site: inputVatOnSite,
        total_received: totalRec,
        expenses,
        total_expense: totalExpensePreVat,
        earned_gross_profit: earnedGrossProfit,
        billed_gross_profit: billedGrossProfit,
        projected_final_profit: projectedFinalProfit,
        gross_profit: earnedGrossProfit,
        cash_margin: r2(totalRec - totalExpensePreVat),
        margin_percent: earnedRevenueNfrs15 > 0 ? ((earnedGrossProfit / earnedRevenueNfrs15) * 100).toFixed(2) : (contractVal > 0 ? ((projectedFinalProfit / contractVal) * 100).toFixed(2) : 0),
        rp_earned_profit: r2(earnedGrossProfit * rpPct / 100),
        partner_earned_profit: r2(earnedGrossProfit * partnerPct / 100),
        rp_billed_revenue: r2(effectiveBilled * rpPct / 100),
        rp_cost_share: r2(totalExpensePreVat * rpPct / 100),
      });
    }

    res.json({ success: true, data: results });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/reports/trial-balance (True Double-Entry Construction Chart of Accounts)
router.get('/trial-balance', authenticate, async (req, res) => {
  try {
    await pool.dbReady;
    const { fiscal_year } = req.query;
    const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    const [accounts] = await pool.query('SELECT * FROM chart_of_accounts WHERE is_active = 1 ORDER BY account_code ASC');

    let vQuery = `
      SELECT voucher_type,
             COALESCE(SUM(CASE WHEN COALESCE(tds_category, '') NOT IN ('retention_release','retention_release_client','mobilization_advance_client') THEN COALESCE(taxable_amount, gross_amount) ELSE 0 END), 0) AS taxable_total,
             COALESCE(SUM(CASE WHEN COALESCE(tds_category, '') IN ('retention_release','retention_release_client') THEN COALESCE(taxable_amount, gross_amount) ELSE 0 END), 0) AS ret_release_total,
             COALESCE(SUM(CASE WHEN COALESCE(tds_category, '') = 'mobilization_advance_client' THEN COALESCE(taxable_amount, gross_amount) ELSE 0 END), 0) AS mob_adv_total,
             COALESCE(SUM(COALESCE(vat_amount, 0)), 0) AS vat_total,
             COALESCE(SUM(COALESCE(retention_amount, 0)), 0) AS ret_total,
             COALESCE(SUM(gross_amount), 0) AS gross_total,
             COALESCE(SUM(tds_amount), 0) AS tds_total,
             COALESCE(SUM(net_amount), 0) AS net_total
      FROM vouchers WHERE status = 'approved'
    `;
    const vParams = [];
    if (fiscal_year) { vQuery += ' AND fiscal_year = ?'; vParams.push(fiscal_year); }
    vQuery += ' GROUP BY voucher_type';

    const [voucherTotals] = await pool.query(vQuery, vParams);
    const [accountBalances] = await pool.query('SELECT account_type, opening_balance, current_balance FROM company_accounts WHERE is_active = 1');

    const cashOpening = r2(accountBalances.reduce((s, a) => s + (parseFloat(a.opening_balance) || 0), 0));
    const cashInHand = r2(accountBalances.filter(a => a.account_type === 'cash').reduce((s, a) => s + (parseFloat(a.current_balance) || 0), 0));
    const bankTotal = r2(accountBalances.filter(a => a.account_type === 'bank' || a.account_type === 'mobile_banking').reduce((s, a) => s + (parseFloat(a.current_balance) || 0), 0));

    const pay = voucherTotals.find(v => v.voucher_type === 'payment') || {};
    const rec = voucherTotals.find(v => v.voucher_type === 'receipt') || {};

    const expPreVat = r2(pay.taxable_total || 0);
    const retPayableReleased = r2(pay.ret_release_total || 0);
    const inputVat = r2(pay.vat_total || 0);
    const tdsPayable = r2(pay.tds_total || 0);
    const retPayable = r2(Math.max(0, Number(pay.ret_total || 0) - retPayableReleased));

    const revPreVat = r2(rec.taxable_total || 0);
    const mobAdvanceLiability = r2(rec.mob_adv_total || 0);
    const outputVat = r2(rec.vat_total || 0);
    const tdsReceivable = r2(rec.tds_total || 0);
    const retReceivable = r2(Math.max(0, Number(rec.ret_total || 0) - Number(rec.ret_release_total || 0)));

    let totalDebit = 0;
    let totalCredit = 0;

    const list = accounts.map(a => {
      let debit = 0;
      let credit = 0;

      if (a.account_code === '1010') { debit = Math.max(0, cashInHand); credit = cashInHand < 0 ? Math.abs(cashInHand) : 0; }
      else if (a.account_code === '1020') { debit = Math.max(0, bankTotal); credit = bankTotal < 0 ? Math.abs(bankTotal) : 0; }
      else if (a.account_code === '1070') { debit = retReceivable; }
      else if (a.account_code === '1075') { debit = tdsReceivable; }
      else if (a.account_code === '1080') { debit = inputVat; }
      else if (a.account_code === '2020') { credit = tdsPayable; }
      else if (a.account_code === '2030') { credit = outputVat; }
      else if (a.account_code === '2040') { credit = retPayable; }
      else if (a.account_code === '2050') { credit = mobAdvanceLiability; }
      else if (a.account_code === '3010') { credit = Math.max(0, cashOpening); }
      else if (a.account_code === '4000') { credit = revPreVat; }
      else if (a.account_code === '5000') { debit = expPreVat; }

      totalDebit += debit;
      totalCredit += credit;
      return { ...a, debit: r2(debit), credit: r2(credit) };
    });

    totalDebit = r2(totalDebit);
    totalCredit = r2(totalCredit);

    res.json({
      success: true,
      data: {
        accounts: list,
        totalDebit,
        totalCredit,
        isBalanced: Math.abs(totalDebit - totalCredit) < 0.05
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/reports/journal - General Journal (जर्नल भौचर किताब / रोजनामचा खाता)
router.get('/journal', authenticate, async (req, res) => {
  try {
    const { from_date_bs, to_date_bs, fiscal_year, project_id, type } = req.query;
    let query = `SELECT * FROM v_voucher_summary WHERE 1=1`;
    const params = [];

    if (fiscal_year) { query += ` AND fiscal_year = ?`; params.push(fiscal_year); }
    if (from_date_bs) { query += ` AND voucher_date_bs >= ?`; params.push(from_date_bs); }
    if (to_date_bs) { query += ` AND voucher_date_bs <= ?`; params.push(to_date_bs); }
    if (project_id) { query += ` AND project_id = ?`; params.push(project_id); }
    if (type) { query += ` AND voucher_type = ?`; params.push(type); }

    query += ` ORDER BY voucher_date_bs ASC, id ASC`;
    const [rows] = await pool.query(query, params);

    let grandDebit = 0;
    let grandCredit = 0;

    const journalEntries = rows.map((v) => {
      const gross = parseFloat(v.gross_amount) || parseFloat(v.net_amount) || 0;
      const vat = parseFloat(v.vat_amount) || 0;
      const taxable = parseFloat(v.taxable_amount) || (gross - vat);
      const tds = parseFloat(v.tds_amount) || 0;
      const ret = parseFloat(v.retention_amount) || 0;
      const net = parseFloat(v.net_amount) || Math.round((gross - tds - ret) * 100) / 100;

      const lines = [];

      if (v.voucher_type === 'payment') {
        const isRetRelease = v.tds_category === 'retention_release';
        const debitTitle = isRetRelease
          ? 'Dr. Retention Payable (Liability Settlement) A/c'
          : v.category_name
            ? `Dr. ${v.category_name} A/c`
            : v.party_name
              ? `Dr. ${v.party_name} A/c`
              : 'Dr. Construction Site Expense A/c';

        lines.push({
          particulars: debitTitle,
          sub_text: v.party_name && v.category_name ? `Party: ${v.party_name}` : null,
          lf: v.project_code || 'RP-HO',
          debit: taxable,
          credit: 0
        });

        if (vat > 0) {
          lines.push({
            particulars: `Dr. Input VAT Receivable (${v.vat_percent || 13}%)`,
            sub_text: 'Recoverable VAT under VAT Act 2052',
            lf: 'VAT-IN',
            debit: vat,
            credit: 0
          });
        }

        if (tds > 0) {
          lines.push({
            particulars: `  To TDS Payable to IRD (${v.tds_percent}% on Pre-VAT)`,
            sub_text: 'Deposit within 25th of next BS month',
            lf: 'TDS-PAY',
            debit: 0,
            credit: tds
          });
        }

        if (ret > 0) {
          lines.push({
            particulars: `  To Retention Payable (Withheld)`,
            sub_text: 'Held as defect liability security',
            lf: 'RET-PAY',
            debit: 0,
            credit: ret
          });
        }

        const creditAccount = v.paid_from
          ? `  To ${v.paid_from}`
          : v.payment_mode === 'cash'
            ? '  To Cash In Hand A/c'
            : `  To ${v.bank_name || 'Bank'} A/c`;

        lines.push({
          particulars: creditAccount,
          sub_text: v.payment_mode === 'cash' && v.cash_receiver_name
            ? `Paid to: ${v.cash_receiver_name}`
            : v.payment_mode !== 'cash' && v.cheque_no
              ? `Cheque No: ${v.cheque_no}`
              : null,
          lf: 'ACC-01',
          debit: 0,
          credit: net
        });

        grandDebit += (taxable + vat);
        grandCredit += (tds + ret + net);
      } else {
        const debitAccount = v.paid_from
          ? `Dr. ${v.paid_from}`
          : v.payment_mode === 'cash'
            ? 'Dr. Cash In Hand A/c'
            : `Dr. ${v.bank_name || 'Bank'} A/c`;

        lines.push({
          particulars: debitAccount,
          sub_text: v.payment_mode === 'cash' ? 'Cash Received' : `Bank Deposit: ${v.bank_voucher_no || 'Direct'}`,
          lf: 'ACC-01',
          debit: net,
          credit: 0
        });

        if (tds > 0) {
          lines.push({
            particulars: `Dr. TDS Receivable / Advance Tax (${v.tds_percent}%)`,
            sub_text: 'Withheld by client — claimable in income tax',
            lf: 'TDS-REC',
            debit: tds,
            credit: 0
          });
        }

        if (ret > 0) {
          lines.push({
            particulars: `Dr. Retention Receivable (Client Holdback)`,
            sub_text: 'Receivable after DLP & tax clearance',
            lf: 'RET-REC',
            debit: ret,
            credit: 0
          });
        }

        const creditTitle = v.tds_category === 'retention_release_client'
          ? '  To Retention Receivable (Client Release) A/c'
          : v.tds_category === 'mobilization_advance_client'
            ? '  To Client Mobilization Advance (Liability) A/c'
            : v.party_name
              ? `  To ${v.party_name} (Client / Party) A/c`
              : v.category_name
                ? `  To ${v.category_name} A/c`
                : '  To Contract Revenue A/c';

        lines.push({
          particulars: creditTitle,
          sub_text: v.project_name ? `Site: ${v.project_name}` : null,
          lf: v.project_code || 'RP-HO',
          debit: 0,
          credit: taxable
        });

        if (vat > 0) {
          lines.push({
            particulars: `  To Output VAT Payable (${v.vat_percent || 13}%)`,
            sub_text: 'VAT collected on client invoice',
            lf: 'VAT-OUT',
            debit: 0,
            credit: vat
          });
        }

        grandDebit += (net + tds + ret);
        grandCredit += (taxable + vat);
      }

      return {
        id: v.id,
        voucher_no: v.voucher_no,
        voucher_type: v.voucher_type,
        voucher_date_bs: v.voucher_date_bs,
        voucher_date_ad: v.voucher_date_ad,
        fiscal_year: v.fiscal_year,
        project_name: v.project_name,
        project_code: v.project_code,
        party_name: v.party_name,
        narration: v.narration,
        bill_no: v.bill_no,
        payment_mode: v.payment_mode,
        lines,
        total_voucher_amount: gross
      };
    });

    res.json({
      success: true,
      data: {
        entries: journalEntries,
        summary: {
          totalDebit: Math.round(grandDebit * 100) / 100,
          totalCredit: Math.round(grandCredit * 100) / 100,
          count: journalEntries.length,
          isBalanced: Math.abs(grandDebit - grandCredit) < 0.05
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/reports/ledger/party/:id - proxy report alias
router.get('/ledger/party/:id', authenticate, async (req, res) => {
  try {
    const { from_bs, to_bs, fiscal_year } = req.query;
    const partyId = req.params.id;
    const [party] = await pool.query('SELECT * FROM parties WHERE id = ?', [partyId]);
    if (!party.length) return res.status(404).json({ success: false, message: 'Party not found' });

    let query = `
      SELECT v.*, p.project_name, ec.name AS category_name, ca.account_name
      FROM vouchers v
      LEFT JOIN projects p ON v.project_id = p.id
      LEFT JOIN expense_categories ec ON v.category_id = ec.id
      LEFT JOIN company_accounts ca ON v.account_id = ca.id
      WHERE v.party_id = ? AND v.status = 'approved'
    `;
    const params = [partyId];
    if (fiscal_year) { query += ' AND v.fiscal_year = ?'; params.push(fiscal_year); }
    if (from_bs) { query += ' AND v.voucher_date_bs >= ?'; params.push(from_bs); }
    if (to_bs) { query += ' AND v.voucher_date_bs <= ?'; params.push(to_bs); }
    query += ' ORDER BY v.voucher_date_ad ASC, v.id ASC';

    const [tx] = await pool.query(query, params);
    let runningBalance = parseFloat(party[0].opening_balance || 0);
    const transactions = tx.map(t => {
      const debit = t.voucher_type === 'payment' ? parseFloat(t.net_amount || 0) : 0;
      const credit = t.voucher_type !== 'payment' ? parseFloat(t.net_amount || 0) : 0;
      runningBalance += debit - credit;
      return { ...t, debit, credit, running_balance: runningBalance };
    });
    res.json({ success: true, data: { party: party[0], opening_balance: party[0].opening_balance, closing_balance: runningBalance, transactions } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/reports/ledger/project/:id
router.get('/ledger/project/:id', authenticate, async (req, res) => {
  try {
    const [projects] = await pool.query('SELECT * FROM projects WHERE id = ?', [req.params.id]);
    if (!projects.length) return res.status(404).json({ success: false, message: 'Project not found' });
    const [transactions] = await pool.query(
      'SELECT * FROM v_voucher_summary WHERE project_id = ? ORDER BY voucher_date_bs ASC, id ASC',
      [req.params.id]
    );
    res.json({ success: true, data: { project: projects[0], transactions } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/reports/fund-flow
router.get('/fund-flow', authenticate, async (req, res) => {
  try {
    const { fiscal_year } = req.query;
    let inflowQuery = `SELECT COALESCE(SUM(net_amount), 0) AS total FROM vouchers WHERE voucher_type = 'receipt' AND status = 'approved'`;
    let outflowQuery = `SELECT COALESCE(SUM(net_amount), 0) AS total FROM vouchers WHERE voucher_type = 'payment' AND status = 'approved'`;
    const params = [];
    if (fiscal_year) {
      inflowQuery += ' AND fiscal_year = ?';
      outflowQuery += ' AND fiscal_year = ?';
      params.push(fiscal_year);
    }
    const [[inflow], [outflow], [accounts]] = await Promise.all([
      pool.query(inflowQuery, params),
      pool.query(outflowQuery, params),
      pool.query('SELECT id, account_name, account_type, current_balance FROM company_accounts WHERE is_active = 1'),
    ]);
    const totalInflow = Number(inflow[0]?.total || 0);
    const totalOutflow = Number(outflow[0]?.total || 0);
    res.json({
      success: true,
      data: { totalInflow, totalOutflow, netFlow: totalInflow - totalOutflow, accounts },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/reports/tax-summary - IRD Nepal e-TDS & VAT Compliance Register
router.get('/tax-summary', authenticate, async (req, res) => {
  try {
    await pool.dbReady;
    const { fiscal_year, month_bs } = req.query;
    const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

    let query = "SELECT * FROM v_voucher_summary WHERE status = 'approved'";
    const params = [];
    if (fiscal_year) { query += ' AND fiscal_year = ?'; params.push(fiscal_year); }
    if (month_bs) { query += ' AND LEFT(voucher_date_bs, 7) = ?'; params.push(month_bs); }
    query += ' ORDER BY voucher_date_bs ASC, id ASC';

    const [rows] = await pool.query(query, params);

    const tdsPayable = rows.filter(r => r.voucher_type === 'payment' && Number(r.tds_amount || 0) > 0);
    const tdsReceivable = rows.filter(r => r.voucher_type === 'receipt' && Number(r.tds_amount || 0) > 0);
    const vatPurchases = rows.filter(r => r.voucher_type === 'payment' && Number(r.vat_amount || 0) > 0);
    const vatSales = rows.filter(r => r.voucher_type === 'receipt' && Number(r.vat_amount || 0) > 0);

    const totalTdsPayable = r2(tdsPayable.reduce((s, r) => s + Number(r.tds_amount || 0), 0));
    const totalTdsReceivable = r2(tdsReceivable.reduce((s, r) => s + Number(r.tds_amount || 0), 0));
    const outputVat = r2(vatSales.reduce((s, r) => s + Number(r.vat_amount || 0), 0));
    const inputVat = r2(vatPurchases.reduce((s, r) => s + Number(r.vat_amount || 0), 0));
    const netVatPayable = r2(outputVat - inputVat);

    // Retention summary from live vouchers & client IPCs
    const totalRetPayable = r2(
      rows.filter(r => r.voucher_type === 'payment' && r.tds_category !== 'retention_release')
          .reduce((s, r) => s + Number(r.retention_amount || 0), 0) -
      rows.filter(r => r.voucher_type === 'payment' && r.tds_category === 'retention_release')
          .reduce((s, r) => s + Number(r.taxable_amount || r.gross_amount || 0), 0)
    );
    const totalRetReceivable = r2(
      rows.filter(r => r.voucher_type === 'receipt' && r.tds_category !== 'retention_release_client')
          .reduce((s, r) => s + Number(r.retention_amount || 0), 0) -
      rows.filter(r => r.voucher_type === 'receipt' && r.tds_category === 'retention_release_client')
          .reduce((s, r) => s + Number(r.taxable_amount || r.gross_amount || 0), 0)
    );
    const totalRetReceivableNet = Math.max(0, totalRetReceivable);

    res.json({
      success: true,
      data: {
        summary: {
          total_tds_payable: totalTdsPayable,
          total_tds_receivable: totalTdsReceivable,
          output_vat: outputVat,
          input_vat: inputVat,
          net_vat_payable: netVatPayable,
          retention_payable_net: Math.max(0, totalRetPayable),
          retention_receivable_net: totalRetReceivableNet,
        },
        tds_payable_entries: tdsPayable,
        tds_receivable_entries: tdsReceivable,
        vat_sales_entries: vatSales,
        vat_purchase_entries: vatPurchases,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
