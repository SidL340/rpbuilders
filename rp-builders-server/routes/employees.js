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

// GET /api/employees
router.get('/', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM employees ORDER BY is_active DESC, name ASC');
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/employees
router.post('/', authenticate, async (req, res) => {
  try {
    const { name, name_np, designation, department, phone, address, join_date_bs, join_date_ad, monthly_salary, daily_rate, bank_name, bank_account, pan_no } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Name is required' });

    const [cnt] = await pool.query('SELECT COUNT(*) as count FROM employees');
    const emp_code = `EMP-${String(cnt[0].count + 1).padStart(3, '0')}`;

    const [result] = await pool.query(
      `INSERT INTO employees (emp_code, name, name_np, designation, department, phone, address, join_date_bs, join_date_ad, monthly_salary, daily_rate, bank_name, bank_account, pan_no)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [emp_code, name, name_np || null, designation || null, department || null, phone || null, address || null, join_date_bs || null, join_date_ad || null, monthly_salary || 0, daily_rate || 0, bank_name || null, bank_account || null, pan_no || null]
    );

    res.status(201).json({ success: true, message: 'Employee added', data: { id: result.insertId, emp_code } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/employees/labour-attendance - record daily muster roll
router.post('/labour-attendance', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const { project_id, attendance_date_bs, attendance_date_ad, records = [], account_id, payment_mode = 'cash' } = req.body;
    if (!project_id || !attendance_date_bs || records.length === 0) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Project, date, and attendance records are required' });
    }

    const dateAd = toSqlDate(attendance_date_ad);
    const fiscalYear = calculateFiscalYear(attendance_date_bs);
    let totalLabourCost = 0;
    const insertedIds = [];

    for (const rec of records) {
      const lineTotal = Math.round((parseFloat(rec.quantity || 1) * parseFloat(rec.days_fraction || 1) * parseFloat(rec.daily_rate || 0)) * 100) / 100;
      totalLabourCost += lineTotal;

      const [dlaRes] = await connection.query(
        `INSERT INTO daily_labour_attendance (
          project_id, attendance_date_bs, attendance_date_ad,
          worker_name, worker_type, quantity, days_fraction,
          daily_rate, total_amount, remarks, entered_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          project_id, attendance_date_bs, dateAd,
          rec.worker_name || 'Labour Group', rec.worker_type || 'unskilled',
          rec.quantity || 1, rec.days_fraction || 1, rec.daily_rate || 0,
          lineTotal, rec.remarks || null, req.user.id
        ]
      );
      insertedIds.push(dlaRes.insertId);
    }

    // Optionally auto-create payment voucher if account selected
    if (account_id && totalLabourCost > 0) {
      const voucher_no = await generateNextVoucherNo(connection, 'payment', attendance_date_bs);
      const [cat] = await connection.query("SELECT id FROM expense_categories WHERE code = 'SLW'");

      const [vRes] = await connection.query(
        `INSERT INTO vouchers (
          voucher_no, voucher_type, voucher_date_bs, voucher_date_ad, fiscal_year,
          project_id, account_id, payment_mode,
          category_id, narration, gross_amount, tds_percent, tds_amount, net_amount,
          status, approved_by, approved_at, entered_by
        ) VALUES (?, 'payment', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 'approved', ?, NOW(), ?)`,
        [
          voucher_no, attendance_date_bs, dateAd, fiscalYear,
          project_id, account_id, payment_mode,
          cat[0]?.id || null,
          `Daily Labour Wage Payment (${records.length} items) - Date ${attendance_date_bs}`,
          totalLabourCost, totalLabourCost, req.user.id, req.user.id
        ]
      );

      for (const dlaId of insertedIds) {
        await connection.query('UPDATE daily_labour_attendance SET voucher_id = ? WHERE id = ?', [vRes.insertId, dlaId]);
      }

      await connection.query('UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?', [totalLabourCost, account_id]);
    }

    await connection.commit();
    res.status(201).json({ success: true, message: `Labour attendance logged (${records.length} records, Total: NPR ${totalLabourCost})` });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

// GET /api/employees/labour-attendance
router.get('/labour-attendance', authenticate, async (req, res) => {
  try {
    const { project_id, date_bs, from_date_bs, to_date_bs } = req.query;
    let query = `
      SELECT dla.*, p.project_name
      FROM daily_labour_attendance dla
      JOIN projects p ON dla.project_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (project_id) { query += ` AND dla.project_id = ?`; params.push(project_id); }
    if (date_bs) { query += ` AND dla.attendance_date_bs = ?`; params.push(date_bs); }
    if (from_date_bs) { query += ` AND dla.attendance_date_bs >= ?`; params.push(from_date_bs); }
    if (to_date_bs) { query += ` AND dla.attendance_date_bs <= ?`; params.push(to_date_bs); }

    query += ` ORDER BY dla.id DESC`;
    const [rows] = await pool.query(query, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/employees/salary-payments
router.post('/salary-payments', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const { employee_id, payment_month_bs, gross_salary, deductions = 0, payment_date_bs, payment_date_ad, account_id, payment_mode = 'cash', remarks } = req.body;
    if (!employee_id || !payment_month_bs || !gross_salary || !account_id) {
      await safeRollback(connection);
      return res.status(400).json({ success: false, message: 'Missing required salary payment details' });
    }

    const gross = parseFloat(gross_salary);
    const ded = parseFloat(deductions || 0) || 0;
    const netSalary = Math.round((gross - ded) * 100) / 100;
    const vDateBs = payment_date_bs || (payment_month_bs.length === 7 ? `${payment_month_bs}-01` : payment_month_bs);
    const fiscalYear = calculateFiscalYear(vDateBs);
    const dateAd = toSqlDate(payment_date_ad);

    const [emp] = await connection.query('SELECT * FROM employees WHERE id = ?', [employee_id]);
    const voucher_no = await generateNextVoucherNo(connection, 'payment', vDateBs);
    const [cat] = await connection.query("SELECT id FROM expense_categories WHERE code = 'OSL'");

    const [vRes] = await connection.query(
      `INSERT INTO vouchers (
        voucher_no, voucher_type, voucher_date_bs, voucher_date_ad, fiscal_year,
        account_id, payment_mode, category_id, narration,
        gross_amount, tds_percent, tds_amount, net_amount,
        status, approved_by, approved_at, entered_by, remarks
      ) VALUES (?, 'payment', ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 'approved', ?, NOW(), ?, ?)`,
      [
        voucher_no, vDateBs, dateAd, fiscalYear,
        account_id, payment_mode, cat[0]?.id || null,
        `Staff Salary: ${emp[0]?.name || 'Employee'} for ${payment_month_bs}`,
        gross, netSalary, req.user.id, req.user.id, remarks || null
      ]
    );

    const [spRes] = await connection.query(
      `INSERT INTO salary_payments (
        employee_id, payment_month_bs, gross_salary, deductions, net_salary,
        payment_date_bs, payment_date_ad, voucher_id, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        employee_id, payment_month_bs, gross, ded, netSalary,
        vDateBs, dateAd, vRes.insertId, remarks || null
      ]
    );

    await connection.query('UPDATE company_accounts SET current_balance = current_balance - ? WHERE id = ?', [netSalary, account_id]);

    await connection.commit();
    res.status(201).json({ success: true, message: `Salary payment of NPR ${netSalary} recorded`, data: { id: spRes.insertId } });
  } catch (error) {
    await safeRollback(connection);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    connection.release();
  }
});

// GET /api/employees/salary-payments
router.get('/salary-payments', authenticate, async (req, res) => {
  try {
    const { employee_id, month_bs } = req.query;
    let query = `
      SELECT sp.*, e.name as employee_name, e.emp_code, e.designation, v.voucher_no
      FROM salary_payments sp
      JOIN employees e ON sp.employee_id = e.id
      LEFT JOIN vouchers v ON sp.voucher_id = v.id
      WHERE 1=1
    `;
    const params = [];

    if (employee_id) { query += ` AND sp.employee_id = ?`; params.push(employee_id); }
    if (month_bs) { query += ` AND sp.payment_month_bs = ?`; params.push(month_bs); }

    query += ` ORDER BY sp.id DESC`;
    const [rows] = await pool.query(query, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/employees/:id (placed after static /labour-attendance and /salary-payments for Express 5)
router.get('/:id', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Employee not found' });
    res.json({ success: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/employees/:id
router.put('/:id', authenticate, async (req, res) => {
  try {
    const { name, name_np, designation, department, phone, address, join_date_bs, join_date_ad, monthly_salary, daily_rate, bank_name, bank_account, pan_no, is_active } = req.body;
    await pool.query(
      `UPDATE employees SET name = ?, name_np = ?, designation = ?, department = ?, phone = ?, address = ?, join_date_bs = ?, join_date_ad = ?, monthly_salary = ?, daily_rate = ?, bank_name = ?, bank_account = ?, pan_no = ?, is_active = ? WHERE id = ?`,
      [name, name_np || null, designation || null, department || null, phone || null, address || null, join_date_bs || null, join_date_ad ? toSqlDate(join_date_ad) : null, monthly_salary || 0, daily_rate || 0, bank_name || null, bank_account || null, pan_no || null, is_active ?? 1, req.params.id]
    );
    res.json({ success: true, message: 'Employee updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
