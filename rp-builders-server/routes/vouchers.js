const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const {
  calculateFiscalYear,
  toSqlDate,
  generateNextVoucherNo,
  safeRollback,
} = require('../utils/voucherHelper');

// GET /api/vouchers - list with rich filters & pagination
router.get('/', authenticate, async (req, res) => {
  try {
    const {
      project_id, party_id, type, status, category_id,
      from_date_bs, to_date_bs, fiscal_year, payment_mode, search,
      page = 1, limit = 50
    } = req.query;

    let query = `SELECT * FROM v_voucher_summary WHERE 1=1`;
    let countQuery = `SELECT COUNT(*) as total FROM vouchers v WHERE 1=1`;
    const params = [];
    const countParams = [];

    if (fiscal_year) {
      query += ` AND fiscal_year = ?`;
      countQuery += ` AND v.fiscal_year = ?`;
      params.push(fiscal_year);
      countParams.push(fiscal_year);
    }
    if (project_id) {
      query += ` AND project_id = ?`;
      countQuery += ` AND v.project_id = ?`;
      params.push(project_id);
      countParams.push(project_id);
    }
    if (party_id) {
      query += ` AND party_id = ?`;
      countQuery += ` AND v.party_id = ?`;
      params.push(party_id);
      countParams.push(party_id);
    }
    if (type) {
      query += ` AND voucher_type = ?`;
      countQuery += ` AND v.voucher_type = ?`;
      params.push(type);
      countParams.push(type);
    }
    if (status) {
      query += ` AND status = ?`;
      countQuery += ` AND v.status = ?`;
      params.push(status);
      countParams.push(status);
    }
    if (payment_mode) {
      query += ` AND payment_mode = ?`;
      countQuery += ` AND v.payment_mode = ?`;
      params.push(payment_mode);
      countParams.push(payment_mode);
    }
    if (category_id) {
      query += ` AND category_id = ?`;
      countQuery += ` AND v.category_id = ?`;
      params.push(category_id);
      countParams.push(category_id);
    }
    if (from_date_bs) {
      query += ` AND voucher_date_bs >= ?`;
      countQuery += ` AND v.voucher_date_bs >= ?`;
      params.push(from_date_bs);
      countParams.push(from_date_bs);
    }
    if (to_date_bs) {
      query += ` AND voucher_date_bs <= ?`;
      countQuery += ` AND v.voucher_date_bs <= ?`;
      params.push(to_date_bs);
      countParams.push(to_date_bs);
    }
    if (search) {
      query += ` AND (voucher_no LIKE ? OR narration LIKE ? OR party_name LIKE ? OR cheque_no LIKE ? OR cash_receiver_name LIKE ?)`;
      countQuery += ` AND (v.voucher_no LIKE ? OR v.narration LIKE ? OR v.cheque_no LIKE ? OR v.cash_receiver_name LIKE ?)`;
      const s = `%${search}%`;
      params.push(s, s, s, s, s);
      countParams.push(s, s, s, s);
    }

    // Get total count
    const [countResult] = await pool.query(countQuery, countParams);
    const total = countResult[0].total;

    query += ` ORDER BY id DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const [rows] = await pool.query(query, params);

    res.json({
      success: true,
      data: {
        vouchers: rows,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/vouchers/daybook - day book for a specific date or date range
router.get('/daybook', authenticate, async (req, res) => {
  try {
    let { date_bs, project_id, type, fiscal_year } = req.query;
    if (!date_bs && !fiscal_year) {
      fiscal_year = calculateFiscalYear();
    }

    let query = `SELECT * FROM v_voucher_summary WHERE 1=1`;
    const params = [];

    if (date_bs) {
      query += ` AND voucher_date_bs = ?`;
      params.push(date_bs);
    }
    if (fiscal_year) {
      query += ` AND fiscal_year = ?`;
      params.push(fiscal_year);
    }
    if (project_id) {
      query += ` AND project_id = ?`;
      params.push(project_id);
    }
    if (type) {
      query += ` AND voucher_type = ?`;
      params.push(type);
    }

    query += ` ORDER BY id ASC`;
    const [rows] = await pool.query(query, params);

    // Calculate totals
    let totalDebit = 0;
    let totalCredit = 0;
    rows.forEach(r => {
      if (r.voucher_type === 'payment') totalDebit += parseFloat(r.net_amount || 0);
      if (r.voucher_type === 'receipt') totalCredit += parseFloat(r.net_amount || 0);
    });

    res.json({
      success: true,
      data: {
        date_bs,
        vouchers: rows,
        summary: {
          totalDebit,
          totalCredit,
          netFlow: totalCredit - totalDebit,
          count: rows.length
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/vouchers - create voucher
router.post('/', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const {
      voucher_type = 'payment',
      voucher_date_bs,
      voucher_date_ad,
      fiscal_year,
      project_id,
      party_id,
      account_id,
      fund_source_id,
      payment_mode = 'cash',
      cheque_no,
      cheque_date_bs,
      bank_name,
      bank_voucher_no,
      cash_receiver_name,
      cash_receiver_phone,
      cash_handed_by,
      reference_no,
      category_id,
      narration,
      gross_amount = 0,
      taxable_amount,
      vat_percent = 0,
      tds_percent = 0,
      retention_amount = 0,
      tds_category,
      bill_no,
      bill_image_path,
      remarks,
      auto_approve = true // Default auto-approve for streamlined builder daily entry
    } = req.body;

    if (!voucher_date_bs || !account_id || !narration || (!gross_amount && !taxable_amount)) {
      await safeRollback(connection);
      return res.status(400).json({
        success: false,
        message: 'Date, account, narration, and amount are required'
      });
    }

    // Real Nepal Tax Calculation (Finance Act 2082/83/84):
    //   TDS MUST be computed strictly on Pre-VAT taxable_amount, NEVER on 13% VAT!
    const vatPct = Math.max(0, parseFloat(vat_percent || 0) || 0);
    const hasTaxable = taxable_amount !== undefined && taxable_amount !== '' && taxable_amount !== null;
    const taxableBase = hasTaxable
      ? Math.round((parseFloat(taxable_amount) || 0) * 100) / 100
      : (vatPct > 0
        ? Math.round(((parseFloat(gross_amount) || 0) / (1 + vatPct / 100)) * 100) / 100
        : Math.round((parseFloat(gross_amount) || 0) * 100) / 100);

    if (!Number.isFinite(taxableBase) || taxableBase <= 0) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Amount must be a positive number' });
    }

    const vatAmount = Math.round((taxableBase * vatPct / 100) * 100) / 100;
    const gross = Math.round((taxableBase + vatAmount) * 100) / 100;
    const tdsPct = Math.max(0, parseFloat(tds_percent || 0) || 0);
    const tdsAmount = Math.round((taxableBase * tdsPct / 100) * 100) / 100;
    const retAmount = Math.max(0, Math.round((parseFloat(retention_amount || 0) || 0) * 100) / 100);
    const netAmount = Math.round((gross - tdsAmount - retAmount) * 100) / 100;

    if (netAmount < 0) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'TDS + Retention cannot exceed total invoice amount' });
    }

    const computedFiscalYear = fiscal_year || calculateFiscalYear(voucher_date_bs);
    const voucher_no = await generateNextVoucherNo(connection, voucher_type, voucher_date_bs);

    // Status
    const initialStatus = auto_approve ? 'approved' : 'draft';
    const approvedBy = auto_approve ? req.user.id : null;
    const dateAd = toSqlDate(voucher_date_ad);

    const [insertResult] = await connection.query(
      `INSERT INTO vouchers (
        voucher_no, voucher_type, voucher_date_bs, voucher_date_ad, fiscal_year,
        project_id, party_id, account_id, fund_source_id,
        payment_mode, cheque_no, cheque_date_bs, bank_name, bank_voucher_no,
        cash_receiver_name, cash_receiver_phone, cash_handed_by, reference_no,
        category_id, narration,
        taxable_amount, vat_percent, vat_amount, retention_amount, tds_category,
        gross_amount, tds_percent, tds_amount, net_amount,
        status, approved_by, approved_at,
        bill_image_path, bill_no, remarks, entered_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${auto_approve ? 'NOW()' : 'NULL'}, ?, ?, ?, ?)`,
      [
        voucher_no, voucher_type, voucher_date_bs, dateAd, computedFiscalYear,
        project_id || null, party_id || null, account_id, fund_source_id || null,
        payment_mode, cheque_no || null, cheque_date_bs || null, bank_name || null, bank_voucher_no || null,
        cash_receiver_name || null, cash_receiver_phone || null, cash_handed_by || null, reference_no || null,
        category_id || null, narration,
        taxableBase, vatPct, vatAmount, retAmount, tds_category || null,
        gross, tdsPct, tdsAmount, netAmount,
        initialStatus, approvedBy,
        bill_image_path || null, bill_no || null, remarks || null, req.user.id
      ]
    );

    const voucherId = insertResult.insertId;

    // Update account balance
    if (initialStatus === 'approved') {
      if (voucher_type === 'payment') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?',
          [netAmount, account_id]
        );
      } else if (voucher_type === 'receipt') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance + ? WHERE id = ?',
          [netAmount, account_id]
        );
      }
    }

    await connection.commit();

    res.status(201).json({
      success: true,
      message: `Voucher ${voucher_no} created successfully`,
      data: {
        id: voucherId,
        voucher_no,
        fiscal_year: computedFiscalYear,
        net_amount: netAmount
      }
    });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

// POST /api/vouchers/bulk - Batch import past fiscal year expenses and income
router.post('/bulk', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const list = Array.isArray(req.body) ? req.body : req.body.vouchers;
    if (!Array.isArray(list) || list.length === 0) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'No voucher items provided for bulk import' });
    }

    const insertedVouchers = [];

    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const {
        voucher_type = 'payment',
        voucher_date_bs,
        voucher_date_ad,
        fiscal_year,
        project_id,
        party_id,
        account_id,
        category_id,
        narration,
        gross_amount = 0,
        taxable_amount,
        vat_percent = 0,
        tds_percent = 0,
        retention_amount = 0,
        tds_category,
        payment_mode = 'cash',
        bill_no,
        remarks,
        cheque_no,
        cheque_date_bs,
        bank_name,
        bank_voucher_no,
        cash_receiver_name,
        cash_receiver_phone,
        cash_handed_by,
        reference_no,
      } = item;

      if (!voucher_date_bs || !account_id || !narration || (!gross_amount && !taxable_amount)) {
        throw new Error(`Row ${i + 1}: Date (BS), Account, Narration, and Amount are mandatory`);
      }

      const vatPct = Math.max(0, parseFloat(vat_percent || 0) || 0);
      const hasTaxable = taxable_amount !== undefined && taxable_amount !== '' && taxable_amount !== null;
      const taxableBase = hasTaxable
        ? Math.round((parseFloat(taxable_amount) || 0) * 100) / 100
        : (vatPct > 0
          ? Math.round(((parseFloat(gross_amount) || 0) / (1 + vatPct / 100)) * 100) / 100
          : Math.round((parseFloat(gross_amount) || 0) * 100) / 100);
      if (!Number.isFinite(taxableBase) || taxableBase <= 0) {
        throw new Error(`Row ${i + 1}: Amount must be a positive number`);
      }

      const vatAmount = Math.round((taxableBase * vatPct / 100) * 100) / 100;
      const gross = Math.round((taxableBase + vatAmount) * 100) / 100;
      const computedFiscalYear = fiscal_year || calculateFiscalYear(voucher_date_bs);
      const voucher_no = await generateNextVoucherNo(connection, voucher_type, voucher_date_bs);

      const tdsPct = Math.max(0, parseFloat(tds_percent || 0) || 0);
      const tdsAmount = Math.round((taxableBase * tdsPct / 100) * 100) / 100;
      const retAmount = Math.max(0, Math.round((parseFloat(retention_amount || 0) || 0) * 100) / 100);
      const netAmount = Math.round((gross - tdsAmount - retAmount) * 100) / 100;
      const dateAd = toSqlDate(voucher_date_ad);

      const [insertResult] = await connection.query(
        `INSERT INTO vouchers (
          voucher_no, voucher_type, voucher_date_bs, voucher_date_ad, fiscal_year,
          project_id, party_id, account_id,
          payment_mode, cheque_no, cheque_date_bs, bank_name, bank_voucher_no,
          cash_receiver_name, cash_receiver_phone, cash_handed_by, reference_no,
          category_id, narration,
          taxable_amount, vat_percent, vat_amount, retention_amount, tds_category,
          gross_amount, tds_percent, tds_amount, net_amount,
          status, approved_by, approved_at,
          bill_no, remarks, entered_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, NOW(), ?, ?, ?)`,
        [
          voucher_no, voucher_type, voucher_date_bs, dateAd, computedFiscalYear,
          project_id || null, party_id || null, account_id,
          payment_mode, cheque_no || null, cheque_date_bs || null, bank_name || null, bank_voucher_no || null,
          cash_receiver_name || null, cash_receiver_phone || null, cash_handed_by || null, reference_no || null,
          category_id || null, narration,
          taxableBase, vatPct, vatAmount, retAmount, tds_category || null,
          gross, tdsPct, tdsAmount, netAmount,
          req.user.id,
          bill_no || null, remarks || null, req.user.id
        ]
      );

      // Update account balance
      if (voucher_type === 'payment') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?',
          [netAmount, account_id]
        );
      } else if (voucher_type === 'receipt') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance + ? WHERE id = ?',
          [netAmount, account_id]
        );
      }

      insertedVouchers.push({
        id: insertResult.insertId,
        voucher_no,
        fiscal_year: computedFiscalYear,
        net_amount: netAmount,
      });
    }

    await connection.commit();
    res.status(201).json({
      success: true,
      message: `Successfully imported ${insertedVouchers.length} vouchers into Fiscal Year records`,
      data: insertedVouchers
    });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

// GET /api/vouchers/:id - single voucher
router.get('/:id', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query(`SELECT * FROM v_voucher_summary WHERE id = ?`, [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Voucher not found' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/vouchers/:id/approve - approve voucher
router.put('/:id/approve', authenticate, authorize('manager', 'super_admin'), async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [vouchers] = await connection.query('SELECT * FROM vouchers WHERE id = ?', [req.params.id]);
    if (!vouchers.length) {
      await safeRollback(connection);
      return res.status(404).json({ success: false, message: 'Voucher not found' });
    }
    const voucher = vouchers[0];
    if (voucher.status === 'approved') {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Voucher is already approved' });
    }

    await connection.query(
      'UPDATE vouchers SET status = ?, approved_by = ?, approved_at = NOW() WHERE id = ?',
      ['approved', req.user.id, req.params.id]
    );

    if (voucher.voucher_type === 'payment') {
      await connection.query(
        'UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?',
        [voucher.net_amount, voucher.account_id]
      );
    } else if (voucher.voucher_type === 'receipt') {
      await connection.query(
        'UPDATE company_accounts SET current_balance = current_balance + ? WHERE id = ?',
        [voucher.net_amount, voucher.account_id]
      );
    }

    await connection.commit();
    res.json({ success: true, message: 'Voucher approved successfully' });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

// PUT /api/vouchers/:id/cancel - cancel voucher
router.put('/:id/cancel', authenticate, authorize('manager', 'super_admin'), async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [vouchers] = await connection.query('SELECT * FROM vouchers WHERE id = ?', [req.params.id]);
    if (!vouchers.length) {
      await safeRollback(connection);
      return res.status(404).json({ success: false, message: 'Voucher not found' });
    }
    const voucher = vouchers[0];
    if (voucher.status === 'cancelled') {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Voucher is already cancelled' });
    }

    await connection.query('UPDATE vouchers SET status = ? WHERE id = ?', ['cancelled', req.params.id]);

    if (voucher.status === 'approved') {
      if (voucher.voucher_type === 'payment') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance + ? WHERE id = ?',
          [voucher.net_amount, voucher.account_id]
        );
      } else if (voucher.voucher_type === 'receipt') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?',
          [voucher.net_amount, voucher.account_id]
        );
      }
    }

    await connection.commit();
    res.json({ success: true, message: 'Voucher cancelled successfully' });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

// PUT /api/vouchers/:id - edit voucher entry with automatic account balance re-balancing
router.put('/:id', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [vouchers] = await connection.query('SELECT * FROM vouchers WHERE id = ?', [req.params.id]);
    if (!vouchers.length) {
      await safeRollback(connection);
      return res.status(404).json({ success: false, message: 'Voucher not found' });
    }
    const oldVoucher = vouchers[0];

    const {
      voucher_type,
      voucher_date_bs,
      voucher_date_ad,
      fiscal_year,
      project_id,
      party_id,
      account_id,
      payment_mode,
      cheque_no,
      cheque_date_bs,
      bank_name,
      bank_voucher_no,
      cash_receiver_name,
      cash_receiver_phone,
      cash_handed_by,
      reference_no,
      category_id,
      narration,
      gross_amount,
      taxable_amount,
      vat_percent,
      tds_percent,
      retention_amount,
      tds_category,
      bill_no,
      bill_image_path,
      remarks,
      status
    } = req.body;

    const vType = voucher_type || oldVoucher.voucher_type;
    const vatPct = vat_percent !== undefined ? Math.max(0, parseFloat(vat_percent) || 0) : (parseFloat(oldVoucher.vat_percent) || 0);
    let taxableBase;
    if (taxable_amount !== undefined && taxable_amount !== '' && taxable_amount !== null) {
      taxableBase = Math.round((parseFloat(taxable_amount) || 0) * 100) / 100;
    } else if (gross_amount !== undefined) {
      const gIn = parseFloat(gross_amount) || 0;
      taxableBase = vatPct > 0 ? Math.round((gIn / (1 + vatPct / 100)) * 100) / 100 : Math.round(gIn * 100) / 100;
    } else {
      taxableBase = parseFloat(oldVoucher.taxable_amount || oldVoucher.gross_amount) || 0;
    }
    if (!Number.isFinite(taxableBase) || taxableBase <= 0) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Amount must be a positive number' });
    }
    const vatAmount = Math.round((taxableBase * vatPct / 100) * 100) / 100;
    const gross = Math.round((taxableBase + vatAmount) * 100) / 100;
    const tdsPct = tds_percent !== undefined ? Math.max(0, parseFloat(tds_percent) || 0) : (parseFloat(oldVoucher.tds_percent) || 0);
    const tdsAmount = Math.round((taxableBase * tdsPct / 100) * 100) / 100;
    const retAmount = retention_amount !== undefined ? Math.max(0, Math.round((parseFloat(retention_amount) || 0) * 100) / 100) : (parseFloat(oldVoucher.retention_amount) || 0);
    const netAmount = Math.round((gross - tdsAmount - retAmount) * 100) / 100;
    const vDateBs = voucher_date_bs || oldVoucher.voucher_date_bs;
    const computedFY = fiscal_year || calculateFiscalYear(vDateBs);
    const vDateAd = voucher_date_ad ? toSqlDate(voucher_date_ad) : toSqlDate(oldVoucher.voucher_date_ad);
    const targetAccountId = account_id || oldVoucher.account_id;
    const targetStatus = status || oldVoucher.status;

    // 1. If old voucher was approved, reverse old balance impact
    if (oldVoucher.status === 'approved') {
      if (oldVoucher.voucher_type === 'payment') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance + ? WHERE id = ?',
          [oldVoucher.net_amount, oldVoucher.account_id]
        );
      } else if (oldVoucher.voucher_type === 'receipt') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?',
          [oldVoucher.net_amount, oldVoucher.account_id]
        );
      }
    }

    // 2. Update the voucher row
    await connection.query(
      `UPDATE vouchers SET
        voucher_type = ?, voucher_date_bs = ?, voucher_date_ad = ?, fiscal_year = ?,
        project_id = ?, party_id = ?, account_id = ?, payment_mode = ?,
        cheque_no = ?, cheque_date_bs = ?, bank_name = ?, bank_voucher_no = ?,
        cash_receiver_name = ?, cash_receiver_phone = ?, cash_handed_by = ?, reference_no = ?,
        category_id = ?, narration = ?,
        taxable_amount = ?, vat_percent = ?, vat_amount = ?, retention_amount = ?, tds_category = ?,
        gross_amount = ?, tds_percent = ?, tds_amount = ?, net_amount = ?,
        bill_no = ?, bill_image_path = ?, remarks = ?, status = ?
      WHERE id = ?`,
      [
        vType, vDateBs, vDateAd, computedFY,
        project_id !== undefined ? (project_id || null) : oldVoucher.project_id,
        party_id !== undefined ? (party_id || null) : oldVoucher.party_id,
        targetAccountId,
        payment_mode || oldVoucher.payment_mode,
        cheque_no !== undefined ? cheque_no : oldVoucher.cheque_no,
        cheque_date_bs !== undefined ? cheque_date_bs : oldVoucher.cheque_date_bs,
        bank_name !== undefined ? bank_name : oldVoucher.bank_name,
        bank_voucher_no !== undefined ? bank_voucher_no : oldVoucher.bank_voucher_no,
        cash_receiver_name !== undefined ? cash_receiver_name : oldVoucher.cash_receiver_name,
        cash_receiver_phone !== undefined ? cash_receiver_phone : oldVoucher.cash_receiver_phone,
        cash_handed_by !== undefined ? cash_handed_by : oldVoucher.cash_handed_by,
        reference_no !== undefined ? reference_no : oldVoucher.reference_no,
        category_id !== undefined ? (category_id || null) : oldVoucher.category_id,
        narration !== undefined ? narration : oldVoucher.narration,
        taxableBase, vatPct, vatAmount, retAmount, tds_category !== undefined ? tds_category : oldVoucher.tds_category,
        gross, tdsPct, tdsAmount, netAmount,
        bill_no !== undefined ? bill_no : oldVoucher.bill_no,
        bill_image_path !== undefined ? bill_image_path : oldVoucher.bill_image_path,
        remarks !== undefined ? remarks : oldVoucher.remarks,
        targetStatus,
        req.params.id
      ]
    );

    // 3. If voucher remains or is set to approved, apply new balance impact
    if (targetStatus === 'approved') {
      if (vType === 'payment') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?',
          [netAmount, targetAccountId]
        );
      } else if (vType === 'receipt') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance + ? WHERE id = ?',
          [netAmount, targetAccountId]
        );
      }
    }

    await connection.commit();
    res.json({
      success: true,
      message: 'Voucher updated successfully',
      data: { id: req.params.id, net_amount: netAmount }
    });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

// DELETE /api/vouchers/:id - delete voucher entry with account balance reversal
router.delete('/:id', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [vouchers] = await connection.query('SELECT * FROM vouchers WHERE id = ?', [req.params.id]);
    if (!vouchers.length) {
      await safeRollback(connection);
      return res.status(404).json({ success: false, message: 'Voucher not found' });
    }
    const voucher = vouchers[0];

    // If approved, reverse impact on account balance
    if (voucher.status === 'approved') {
      if (voucher.voucher_type === 'payment') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance + ? WHERE id = ?',
          [voucher.net_amount, voucher.account_id]
        );
      } else if (voucher.voucher_type === 'receipt') {
        await connection.query(
          'UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?',
          [voucher.net_amount, voucher.account_id]
        );
      }
    }

    await connection.query('DELETE FROM vouchers WHERE id = ?', [req.params.id]);
    await connection.commit();

    res.json({ success: true, message: 'Voucher deleted successfully' });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

module.exports = router;
