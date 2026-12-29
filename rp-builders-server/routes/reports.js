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

// GET /api/reports/profit-loss - project-wise P&L
router.get('/profit-loss', authenticate, async (req, res) => {
  try {
    const { project_id, fiscal_year } = req.query;
    let query = `SELECT * FROM projects WHERE 1=1`;
    const params = [];
    if (project_id) { query += ` AND id = ?`; params.push(project_id); }

    const [projects] = await pool.query(query, params);

    const results = [];
    for (const p of projects) {
      // Total revenue (contract value or receipts)
      let recQuery = `SELECT COALESCE(SUM(net_amount), 0) as total_received 
                      FROM vouchers WHERE project_id = ? AND voucher_type = 'receipt' AND status = 'approved'`;
      const recParams = [p.id];
      if (fiscal_year) {
        recQuery += ` AND fiscal_year = ?`;
        recParams.push(fiscal_year);
      }
      const [income] = await pool.query(recQuery, recParams);

      // Expenses by category
      let expQuery = `SELECT ec.name as category_name, SUM(v.net_amount) as amount
                      FROM vouchers v
                      JOIN expense_categories ec ON v.category_id = ec.id
                      WHERE v.project_id = ? AND v.voucher_type = 'payment' AND v.status = 'approved'`;
      const expParams = [p.id];
      if (fiscal_year) {
        expQuery += ` AND v.fiscal_year = ?`;
        expParams.push(fiscal_year);
      }
      expQuery += ` GROUP BY ec.name ORDER BY amount DESC`;
      const [expenses] = await pool.query(expQuery, expParams);

      const totalExpense = expenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);
      const contractVal = parseFloat(p.contract_value || 0);
      const totalRec = parseFloat(income[0].total_received || 0);

      results.push({
        project_id: p.id,
        project_name: p.project_name,
        project_code: p.project_code,
        project_type: p.project_type,
        contract_value: contractVal,
        total_received: totalRec,
        expenses,
        total_expense: totalExpense,
        gross_profit: contractVal - totalExpense,
        cash_margin: totalRec - totalExpense,
        margin_percent: contractVal > 0 ? (((contractVal - totalExpense) / contractVal) * 100).toFixed(2) : 0
      });
    }

    res.json({ success: true, data: results });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/reports/trial-balance
router.get('/trial-balance', authenticate, async (req, res) => {
  try {
    const { fiscal_year } = req.query;
    const [accounts] = await pool.query('SELECT * FROM chart_of_accounts WHERE is_active = 1 ORDER BY account_code ASC');

    let vQuery = `
      SELECT voucher_type,
             COALESCE(SUM(gross_amount), 0) AS gross_total,
             COALESCE(SUM(tds_amount), 0) AS tds_total,
             COALESCE(SUM(net_amount), 0) AS net_total
      FROM vouchers WHERE status = 'approved'
    `;
    const vParams = [];
    if (fiscal_year) {
      vQuery += ` AND fiscal_year = ?`;
      vParams.push(fiscal_year);
    }
    vQuery += ` GROUP BY voucher_type`;

    const [voucherTotals] = await pool.query(vQuery, vParams);

    const [accountBalances] = await pool.query(`
      SELECT account_type, opening_balance, current_balance
      FROM company_accounts
      WHERE is_active = 1
    `);

    const cashOpening = accountBalances.reduce((s, a) => s + (parseFloat(a.opening_balance) || 0), 0);
    const cashInHand = accountBalances
      .filter(a => a.account_type === 'cash')
      .reduce((s, a) => s + (parseFloat(a.current_balance) || 0), 0);
    const bankTotal = accountBalances
      .filter(a => a.account_type === 'bank' || a.account_type === 'mobile_banking')
      .reduce((s, a) => s + (parseFloat(a.current_balance) || 0), 0);

    const paymentTot = voucherTotals.find(v => v.voucher_type === 'payment');
    const receiptTot = voucherTotals.find(v => v.voucher_type === 'receipt');
    const totalPaymentGross = paymentTot ? parseFloat(paymentTot.gross_total || 0) : 0;
    const totalPaymentTds = paymentTot ? parseFloat(paymentTot.tds_total || 0) : 0;
    const totalReceiptNet = receiptTot ? parseFloat(receiptTot.net_total || 0) : 0;

    let totalDebit = 0;
    let totalCredit = 0;

    const list = accounts.map(a => {
      let debit = 0;
      let credit = 0;

      if (a.account_code === '1010') {
        debit = Math.max(0, cashInHand);
        credit = cashInHand < 0 ? Math.abs(cashInHand) : 0;
      } else if (a.account_code === '1020') {
        debit = Math.max(0, bankTotal);
        credit = bankTotal < 0 ? Math.abs(bankTotal) : 0;
      } else if (a.account_code === '2020') {
        credit = totalPaymentTds;
      } else if (a.account_code === '3010') {
        credit = Math.max(0, cashOpening);
      } else if (a.account_code === '4000') {
        credit = totalReceiptNet;
      } else if (a.account_code === '5000') {
        debit = totalPaymentGross;
      }

      totalDebit += debit;
      totalCredit += credit;

      return {
        ...a,
        debit: Math.round(debit * 100) / 100,
        credit: Math.round(credit * 100) / 100,
      };
    });

    totalDebit = Math.round(totalDebit * 100) / 100;
    totalCredit = Math.round(totalCredit * 100) / 100;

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
      const tds = parseFloat(v.tds_amount) || 0;
      const net = parseFloat(v.net_amount) || (gross - tds);

      const lines = [];

      if (v.voucher_type === 'payment') {
        // Debit Expense/Party
        const debitTitle = v.category_name 
          ? `Dr. ${v.category_name} A/c`
          : v.party_name 
          ? `Dr. ${v.party_name} A/c`
          : 'Dr. Construction Site Expense A/c';

        lines.push({
          particulars: debitTitle,
          sub_text: v.party_name && v.category_name ? `Party: ${v.party_name}` : null,
          lf: v.project_code || 'RP-HO',
          debit: gross,
          credit: 0
        });

        // If TDS
        if (tds > 0) {
          lines.push({
            particulars: `  To TDS Withholding Tax Payable (${v.tds_percent}%)`,
            sub_text: 'Tax Deduction at Source',
            lf: 'TDS-2083',
            debit: 0,
            credit: tds
          });
        }

        // Credit Cash / Bank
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

        grandDebit += gross;
        grandCredit += (tds + net);
      } else {
        // Receipt Voucher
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

        const creditTitle = v.party_name 
          ? `  To ${v.party_name} (Client / Party) A/c`
          : v.category_name 
          ? `  To ${v.category_name} A/c`
          : '  To Project Revenue A/c';

        lines.push({
          particulars: creditTitle,
          sub_text: v.project_name ? `Site: ${v.project_name}` : null,
          lf: v.project_code || 'RP-HO',
          debit: 0,
          credit: net
        });

        grandDebit += net;
        grandCredit += net;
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

module.exports = router;
