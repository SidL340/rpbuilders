const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authenticate } = require('../middleware/auth');
const {
  calculateFiscalYear,
  toSqlDate,
  generateNextVoucherNo,
  safeRollback,
} = require('../utils/voucherHelper');

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function addMonthsBS(bsDate, months = 12) {
  if (!bsDate || !/^\d{4}-\d{2}-\d{2}$/.test(bsDate)) return null;
  let [y, m, d] = bsDate.split('-').map(Number);
  m += Number(months || 12);
  while (m > 12) { m -= 12; y += 1; }
  while (m < 1) { m += 12; y -= 1; }
  return `${y}-${String(m).padStart(2, '0')}-${String(Math.min(d, 29)).padStart(2, '0')}`;
}

/**
 * Exact Nepal PPA 2063 / PPR 2064 Running Bill (IPC) Calculation:
 *   Subtotal (Pre-VAT) = Gross Work Done + Price Adjustment
 *   VAT (13%)          = Subtotal × VAT% / 100
 *   TDS (1.5%)         = Subtotal × TDS% / 100  (strictly on Pre-VAT base!)
 *   Retention (5%)     = Subtotal × Retention% / 100 (strictly on Pre-VAT base!)
 *   Net Payable        = (Subtotal + VAT) − (TDS + Retention + Advance Recovery + LD)
 *
 * Special bill types:
 *   - mobilization_advance: Pre-VAT advance received (no retention/TDS unless entered; VAT default 0)
 *   - retention_release_1 / retention_release_2: Releases previously withheld Retention Receivable (no new revenue/VAT/TDS)
 */
function computeIpc(body) {
  const billType = body.bill_type || 'running_bill';
  const grossWork = r2(body.gross_work_done);
  const priceAdj = r2(body.price_adjustment);
  const ld = r2(body.liquidated_damages);

  if (billType === 'retention_release_1' || billType === 'retention_release_2') {
    const releaseAmt = r2(grossWork);
    return {
      bill_type: billType,
      gross_work_done: releaseAmt,
      price_adjustment: 0,
      subtotal_pre_vat: releaseAmt,
      vat_percent: 0,
      vat_amount: 0,
      tds_percent: 0,
      tds_amount: 0,
      retention_percent: 0,
      retention_amount: 0,
      advance_recovery: 0,
      liquidated_damages: 0,
      net_receivable: r2(releaseAmt - ld),
    };
  }

  if (billType === 'mobilization_advance') {
    const advAmt = r2(grossWork);
    const vatPct = body.vat_percent !== undefined ? Number(body.vat_percent) : 0;
    const vatAmt = r2(advAmt * vatPct / 100);
    const tdsPct = body.tds_percent !== undefined ? Number(body.tds_percent) : 0;
    const tdsAmt = r2(advAmt * tdsPct / 100);
    return {
      bill_type: billType,
      gross_work_done: advAmt,
      price_adjustment: 0,
      subtotal_pre_vat: advAmt,
      vat_percent: vatPct,
      vat_amount: vatAmt,
      tds_percent: tdsPct,
      tds_amount: tdsAmt,
      retention_percent: 0,
      retention_amount: 0,
      advance_recovery: 0,
      liquidated_damages: 0,
      net_receivable: r2((advAmt + vatAmt) - tdsAmt),
    };
  }

  const subtotal = r2(grossWork + priceAdj);
  const vatPct = body.vat_percent !== undefined ? Number(body.vat_percent) : 13;
  const tdsPct = body.tds_percent !== undefined ? Number(body.tds_percent) : 1.5;
  const retPct = body.retention_percent !== undefined ? Number(body.retention_percent) : 5;
  const advRec = r2(body.advance_recovery);

  const vatAmt = r2(subtotal * vatPct / 100);
  const tdsAmt = r2(subtotal * tdsPct / 100);
  const retAmt = r2(subtotal * retPct / 100);
  const netReceivable = r2((subtotal + vatAmt) - (tdsAmt + retAmt + advRec + ld));

  return {
    bill_type: billType,
    gross_work_done: grossWork,
    price_adjustment: priceAdj,
    subtotal_pre_vat: subtotal,
    vat_percent: vatPct,
    vat_amount: vatAmt,
    tds_percent: tdsPct,
    tds_amount: tdsAmt,
    retention_percent: retPct,
    retention_amount: retAmt,
    advance_recovery: advRec,
    liquidated_damages: ld,
    net_receivable: netReceivable,
  };
}

// GET /api/billing/ipcs - list client IPCs with PPA 2063 summary totals
router.get('/ipcs', authenticate, async (req, res) => {
  try {
    await pool.dbReady;
    const { project_id, fiscal_year, status } = req.query;
    let query = `
      SELECT cb.*, p.project_name, p.project_code, p.main_client_name, p.contract_value,
             p.project_type, p.rp_share_percent, p.dlp_months,
             ca.account_name AS deposit_account_name, v.voucher_no
      FROM client_running_bills cb
      JOIN projects p ON cb.project_id = p.id
      LEFT JOIN company_accounts ca ON cb.receipt_account_id = ca.id
      LEFT JOIN vouchers v ON cb.voucher_id = v.id
      WHERE 1=1
    `;
    const params = [];
    if (project_id) { query += ' AND cb.project_id = ?'; params.push(project_id); }
    if (fiscal_year) { query += ' AND cb.fiscal_year = ?'; params.push(fiscal_year); }
    if (status) { query += ' AND cb.status = ?'; params.push(status); }
    query += ' ORDER BY cb.bill_date_bs DESC, cb.id DESC';

    const [rows] = await pool.query(query, params);

    const summary = {
      total_certified_pre_vat: 0,
      total_output_vat: 0,
      total_tds_receivable: 0,
      total_retention_withheld: 0,
      total_retention_released: 0,
      retention_balance: 0,
      total_advance_received: 0,
      total_advance_recovered: 0,
      advance_balance: 0,
      total_ld: 0,
      total_net_receivable: 0,
      total_cash_received: 0,
      pending_receivable: 0,
    };

    for (const row of rows) {
      if (row.status === 'cancelled') continue;
      if (row.bill_type === 'running_bill' || row.bill_type === 'final_bill') {
        summary.total_certified_pre_vat += Number(row.subtotal_pre_vat || 0);
        summary.total_output_vat += Number(row.vat_amount || 0);
        summary.total_tds_receivable += Number(row.tds_amount || 0);
        summary.total_retention_withheld += Number(row.retention_amount || 0);
        summary.total_advance_recovered += Number(row.advance_recovery || 0);
        summary.total_ld += Number(row.liquidated_damages || 0);
      } else if (row.bill_type === 'mobilization_advance') {
        summary.total_advance_received += Number(row.subtotal_pre_vat || 0);
        summary.total_output_vat += Number(row.vat_amount || 0);
        summary.total_tds_receivable += Number(row.tds_amount || 0);
      } else if (row.bill_type === 'retention_release_1' || row.bill_type === 'retention_release_2') {
        summary.total_retention_released += Number(row.gross_work_done || 0);
        summary.total_ld += Number(row.liquidated_damages || 0);
      }
      summary.total_net_receivable += Number(row.net_receivable || 0);
      summary.total_cash_received += Number(row.amount_received || 0);
    }

    Object.keys(summary).forEach(k => { summary[k] = r2(summary[k]); });
    summary.retention_balance = r2(Math.max(0, summary.total_retention_withheld - summary.total_retention_released));
    summary.advance_balance = r2(Math.max(0, summary.total_advance_received - summary.total_advance_recovered));
    summary.pending_receivable = r2(Math.max(0, summary.total_net_receivable - summary.total_cash_received));

    res.json({ success: true, data: { bills: rows, summary } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/billing/ipcs - record client IPC (optionally mark received & post Receipt Voucher!)
router.post('/ipcs', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const {
      project_id, ipc_no, bill_date_bs, bill_date_ad, fiscal_year,
      measurement_book_ref, remarks, mark_received = false,
      receipt_account_id, payment_mode = 'bank_transfer',
      bank_name, cheque_no, bank_voucher_no, receipt_date_bs,
    } = req.body;

    if (!project_id || !ipc_no || !bill_date_bs || !req.body.gross_work_done) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Project, IPC No., Date (BS), and Amount are required' });
    }

    const [projRows] = await connection.query('SELECT * FROM projects WHERE id = ?', [project_id]);
    if (!projRows.length) {
      await safeRollback(connection);
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    const project = projRows[0];

    const calc = computeIpc(req.body);
    if (calc.gross_work_done <= 0) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Amount must be greater than zero' });
    }
    if (calc.net_receivable < 0) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Deductions exceed total billed amount' });
    }

    const dateAd = toSqlDate(bill_date_ad);
    const fy = fiscal_year || calculateFiscalYear(bill_date_bs);
    const dlpEnd = calc.bill_type === 'final_bill'
      ? addMonthsBS(bill_date_bs, Number(project.dlp_months || 12))
      : null;

    let voucherId = null;
    let amountReceived = 0;
    let status = 'certified';
    let finalReceiptDateBs = null;

    if (mark_received) {
      if (!receipt_account_id) {
        await safeRollback(connection);
        return res.status(400).json({ success: false, message: 'Please select deposit bank/cash account to mark received' });
      }
      finalReceiptDateBs = receipt_date_bs || bill_date_bs;
      const voucherNo = await generateNextVoucherNo(connection, 'receipt', finalReceiptDateBs);
      const catCodeMap = {
        mobilization_advance: 'INC-ADV',
        final_bill: 'INC-FIN',
        retention_release_1: 'INC-RET',
        retention_release_2: 'INC-RET',
        running_bill: 'INC-BIL',
      };
      const [catRows] = await connection.query('SELECT id FROM expense_categories WHERE code = ?', [catCodeMap[calc.bill_type] || 'INC-BIL']);
      const grossVoucher = r2(calc.subtotal_pre_vat + calc.vat_amount);
      const tdsCat = (calc.bill_type === 'retention_release_1' || calc.bill_type === 'retention_release_2')
        ? 'retention_release_client'
        : calc.bill_type === 'mobilization_advance'
          ? 'mobilization_advance_client'
          : 'client_ipc';

      const [vRes] = await connection.query(
        `INSERT INTO vouchers (
          voucher_no, voucher_type, voucher_date_bs, voucher_date_ad, fiscal_year,
          project_id, account_id, payment_mode, bank_name, cheque_no, bank_voucher_no,
          category_id, narration,
          taxable_amount, vat_percent, vat_amount, retention_amount, tds_category,
          gross_amount, tds_percent, tds_amount, net_amount,
          bill_no, remarks, status, approved_by, approved_at, entered_by
        ) VALUES (?, 'receipt', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, NOW(), ?)`,
        [
          voucherNo, finalReceiptDateBs, toSqlDate(bill_date_ad), calculateFiscalYear(finalReceiptDateBs),
          project_id, receipt_account_id, payment_mode, bank_name || null, cheque_no || null, bank_voucher_no || null,
          catRows[0]?.id || null,
          `Client ${calc.bill_type.replace(/_/g, ' ').toUpperCase()} — ${ipc_no} (${project.project_name})${measurement_book_ref ? ` | MB: ${measurement_book_ref}` : ''}`,
          calc.subtotal_pre_vat, calc.vat_percent, calc.vat_amount, calc.retention_amount, tdsCat,
          grossVoucher, calc.tds_percent, calc.tds_amount, calc.net_receivable,
          ipc_no, remarks || null, req.user.id, req.user.id,
        ]
      );
      voucherId = vRes.insertId;
      amountReceived = calc.net_receivable;
      status = 'received';

      await connection.query(
        'UPDATE company_accounts SET current_balance = current_balance + ? WHERE id = ?',
        [calc.net_receivable, receipt_account_id]
      );
    }

    const [ins] = await connection.query(
      `INSERT INTO client_running_bills (
        project_id, ipc_no, bill_type, bill_date_bs, bill_date_ad, fiscal_year,
        measurement_book_ref, gross_work_done, price_adjustment, subtotal_pre_vat,
        vat_percent, vat_amount, tds_percent, tds_amount,
        retention_percent, retention_amount, advance_recovery, liquidated_damages,
        net_receivable, amount_received, receipt_date_bs, receipt_account_id,
        voucher_id, dlp_end_date_bs, status, remarks, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        project_id, ipc_no, calc.bill_type, bill_date_bs, dateAd, fy,
        measurement_book_ref || null, calc.gross_work_done, calc.price_adjustment, calc.subtotal_pre_vat,
        calc.vat_percent, calc.vat_amount, calc.tds_percent, calc.tds_amount,
        calc.retention_percent, calc.retention_amount, calc.advance_recovery, calc.liquidated_damages,
        calc.net_receivable, amountReceived, finalReceiptDateBs, mark_received ? receipt_account_id : null,
        voucherId, dlpEnd, status, remarks || null, req.user.id,
      ]
    );

    await connection.commit();
    res.status(201).json({
      success: true,
      message: `Client bill ${ipc_no} saved (${status}). Net Receivable: NPR ${calc.net_receivable}`,
      data: { id: ins.insertId, ...calc, dlp_end_date_bs: dlpEnd, status, voucher_id: voucherId },
    });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

// PUT /api/billing/ipcs/:id/receive - collect a certified IPC into bank/cash account
router.put('/ipcs/:id/receive', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const { receipt_account_id, receipt_date_bs, payment_mode = 'bank_transfer', bank_name, cheque_no, bank_voucher_no } = req.body;
    if (!receipt_account_id) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Deposit account is required' });
    }

    const [rows] = await connection.query('SELECT * FROM client_running_bills WHERE id = ?', [req.params.id]);
    if (!rows.length) {
      await safeRollback(connection);
      return res.status(404).json({ success: false, message: 'IPC bill not found' });
    }
    const bill = rows[0];
    if (bill.status === 'received') {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'This IPC bill is already collected' });
    }

    const [projRows] = await connection.query('SELECT project_name FROM projects WHERE id = ?', [bill.project_id]);
    const finalDateBs = receipt_date_bs || bill.bill_date_bs;
    const voucherNo = await generateNextVoucherNo(connection, 'receipt', finalDateBs);
    const catCodeMap = {
      mobilization_advance: 'INC-ADV',
      final_bill: 'INC-FIN',
      retention_release_1: 'INC-RET',
      retention_release_2: 'INC-RET',
      running_bill: 'INC-BIL',
    };
    const [catRows] = await connection.query('SELECT id FROM expense_categories WHERE code = ?', [catCodeMap[bill.bill_type] || 'INC-BIL']);
    const grossVoucher = r2(Number(bill.subtotal_pre_vat || 0) + Number(bill.vat_amount || 0));
    const tdsCat = (bill.bill_type === 'retention_release_1' || bill.bill_type === 'retention_release_2')
      ? 'retention_release_client'
      : bill.bill_type === 'mobilization_advance'
        ? 'mobilization_advance_client'
        : 'client_ipc';

    const [vRes] = await connection.query(
      `INSERT INTO vouchers (
        voucher_no, voucher_type, voucher_date_bs, voucher_date_ad, fiscal_year,
        project_id, account_id, payment_mode, bank_name, cheque_no, bank_voucher_no,
        category_id, narration,
        taxable_amount, vat_percent, vat_amount, retention_amount, tds_category,
        gross_amount, tds_percent, tds_amount, net_amount,
        bill_no, remarks, status, approved_by, approved_at, entered_by
      ) VALUES (?, 'receipt', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, NOW(), ?)`,
      [
        voucherNo, finalDateBs, toSqlDate(new Date()), calculateFiscalYear(finalDateBs),
        bill.project_id, receipt_account_id, payment_mode, bank_name || null, cheque_no || null, bank_voucher_no || null,
        catRows[0]?.id || null,
        `Client Payment Collected — ${bill.ipc_no} (${projRows[0]?.project_name || 'Site'})`,
        bill.subtotal_pre_vat, bill.vat_percent, bill.vat_amount, bill.retention_amount, tdsCat,
        grossVoucher, bill.tds_percent, bill.tds_amount, bill.net_receivable,
        bill.ipc_no, bill.remarks || null, req.user.id, req.user.id,
      ]
    );

    await connection.query(
      'UPDATE company_accounts SET current_balance = current_balance + ? WHERE id = ?',
      [bill.net_receivable, receipt_account_id]
    );

    await connection.query(
      "UPDATE client_running_bills SET status = 'received', amount_received = net_receivable, receipt_date_bs = ?, receipt_account_id = ?, voucher_id = ? WHERE id = ?",
      [finalDateBs, receipt_account_id, vRes.insertId, req.params.id]
    );

    await connection.commit();
    res.json({ success: true, message: `IPC ${bill.ipc_no} collected with Voucher ${voucherNo}` });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

// DELETE /api/billing/ipcs/:id - delete IPC and reverse linked voucher/bank balance atomically
router.delete('/ipcs/:id', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query('SELECT * FROM client_running_bills WHERE id = ?', [req.params.id]);
    if (!rows.length) {
      await safeRollback(connection);
      return res.status(404).json({ success: false, message: 'IPC bill not found' });
    }
    const bill = rows[0];
    if (bill.voucher_id) {
      const [vs] = await connection.query('SELECT * FROM vouchers WHERE id = ?', [bill.voucher_id]);
      if (vs.length && vs[0].status === 'approved') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?',
          [vs[0].net_amount, vs[0].account_id]
        );
      }
      await connection.query('DELETE FROM client_running_bills WHERE id = ?', [req.params.id]);
      await connection.query('DELETE FROM vouchers WHERE id = ?', [bill.voucher_id]);
    } else {
      await connection.query('DELETE FROM client_running_bills WHERE id = ?', [req.params.id]);
    }
    await connection.commit();
    res.json({ success: true, message: `IPC ${bill.ipc_no} deleted and balances reversed` });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

module.exports = router;
