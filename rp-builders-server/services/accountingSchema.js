/**
 * Real-World Nepal Construction Accounting Schema Upgrade (v2.1)
 * Standards: IRD Income Tax Act 2058 (Finance Act 2082/83/84), VAT Act 2052,
 *            Public Procurement Act 2063 (PPR 2064), NFRS 15 & NFRS 11.
 * Idempotent & zero-data-loss on BOTH Hostinger MySQL 8/MariaDB and SQLite WAL.
 */

async function ensureColumn(pool, isMySQL, table, colName, mysqlDef, sqliteDef) {
  if (isMySQL) {
    const [cols] = await pool.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [colName]);
    if (!cols || cols.length === 0) {
      console.log(`📐 [ACCOUNTING MIGRATION] Adding MySQL ${table}.${colName}...`);
      await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${colName}\` ${mysqlDef}`);
    }
  } else {
    const [cols] = await pool.query(`PRAGMA table_info(${table})`);
    const names = (cols || []).map(c => c.name);
    if (!names.includes(colName)) {
      console.log(`📐 [ACCOUNTING MIGRATION] Adding SQLite ${table}.${colName}...`);
      await pool.query(`ALTER TABLE ${table} ADD COLUMN ${colName} ${sqliteDef}`);
    }
  }
}

async function ensureRealAccountingSchema(pool, isMySQL) {
  const autoInc = isMySQL ? 'INT PRIMARY KEY AUTO_INCREMENT' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const num15 = isMySQL ? 'DECIMAL(15,2) DEFAULT 0' : 'NUMERIC DEFAULT 0';
  const num5 = isMySQL ? 'DECIMAL(5,2) DEFAULT 0' : 'NUMERIC DEFAULT 0';
  const textCol = isMySQL ? 'TEXT' : 'TEXT';
  const dtDefault = isMySQL ? 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP' : "TEXT DEFAULT (DATETIME('now', 'localtime'))";
  const dateCol = isMySQL ? 'DATE' : 'TEXT';

  // 1. Real tax & retention fields on vouchers (TDS MUST be computed strictly on pre-VAT taxable_amount)
  await ensureColumn(pool, isMySQL, 'vouchers', 'taxable_amount', 'DECIMAL(15,2) NULL', 'NUMERIC NULL');
  await ensureColumn(pool, isMySQL, 'vouchers', 'vat_percent', 'DECIMAL(5,2) DEFAULT 0', 'NUMERIC DEFAULT 0');
  await ensureColumn(pool, isMySQL, 'vouchers', 'vat_amount', 'DECIMAL(15,2) DEFAULT 0', 'NUMERIC DEFAULT 0');
  await ensureColumn(pool, isMySQL, 'vouchers', 'retention_amount', 'DECIMAL(15,2) DEFAULT 0', 'NUMERIC DEFAULT 0');
  await ensureColumn(pool, isMySQL, 'vouchers', 'tds_category', 'VARCHAR(80) NULL', 'TEXT NULL');

  // 2. Real Subcontractor (Thekedar) tracking — distinguish gross work certified vs cash paid vs retention payable
  await ensureColumn(pool, isMySQL, 'thekedar_work_orders', 'gross_billed', 'DECIMAL(15,2) DEFAULT 0', 'NUMERIC DEFAULT 0');
  await ensureColumn(pool, isMySQL, 'thekedar_work_orders', 'retention_held', 'DECIMAL(15,2) DEFAULT 0', 'NUMERIC DEFAULT 0');
  await ensureColumn(pool, isMySQL, 'thekedar_work_orders', 'tds_deducted', 'DECIMAL(15,2) DEFAULT 0', 'NUMERIC DEFAULT 0');

  // 3. Project PPA 2063 / DLP / Retention / Mobilization Advance metadata
  await ensureColumn(pool, isMySQL, 'projects', 'dlp_months', 'INT DEFAULT 12', 'INTEGER DEFAULT 12');
  await ensureColumn(pool, isMySQL, 'projects', 'retention_percent', 'DECIMAL(5,2) DEFAULT 5', 'NUMERIC DEFAULT 5');
  await ensureColumn(pool, isMySQL, 'projects', 'mobilization_advance_percent', 'DECIMAL(5,2) DEFAULT 0', 'NUMERIC DEFAULT 0');
  await ensureColumn(pool, isMySQL, 'projects', 'vat_applicable', 'TINYINT(1) DEFAULT 1', 'INTEGER DEFAULT 1');
  await ensureColumn(pool, isMySQL, 'projects', 'performance_bond_amount', 'DECIMAL(15,2) DEFAULT 0', 'NUMERIC DEFAULT 0');
  await ensureColumn(pool, isMySQL, 'projects', 'performance_bond_expiry_bs', 'VARCHAR(20) NULL', 'TEXT NULL');

  // 3b. Two-Factor Authentication (RFC 6238 TOTP) & encrypted secret columns on users
  await ensureColumn(pool, isMySQL, 'users', 'totp_enabled', 'TINYINT(1) DEFAULT 0', 'INTEGER DEFAULT 0');
  await ensureColumn(pool, isMySQL, 'users', 'totp_secret', 'TEXT NULL', 'TEXT NULL');
  await ensureColumn(pool, isMySQL, 'users', 'totp_temp_secret', 'TEXT NULL', 'TEXT NULL');
  await ensureColumn(pool, isMySQL, 'users', 'totp_recovery_codes', 'TEXT NULL', 'TEXT NULL');

  // 4. Client Running Bills / IPC & Retention Receivable Register (PPA 2063 / NFRS 15)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS client_running_bills (
      id ${autoInc},
      project_id INT NOT NULL,
      ipc_no VARCHAR(50) NOT NULL,
      bill_type VARCHAR(40) DEFAULT 'running_bill',
      bill_date_bs VARCHAR(20) NOT NULL,
      bill_date_ad ${dateCol} NOT NULL,
      fiscal_year VARCHAR(20) DEFAULT '2083/84',
      measurement_book_ref VARCHAR(120) NULL,
      gross_work_done ${num15},
      price_adjustment ${num15},
      subtotal_pre_vat ${num15},
      vat_percent ${isMySQL ? 'DECIMAL(5,2) DEFAULT 13' : 'NUMERIC DEFAULT 13'},
      vat_amount ${num15},
      tds_percent ${isMySQL ? 'DECIMAL(5,2) DEFAULT 1.5' : 'NUMERIC DEFAULT 1.5'},
      tds_amount ${num15},
      retention_percent ${isMySQL ? 'DECIMAL(5,2) DEFAULT 5' : 'NUMERIC DEFAULT 5'},
      retention_amount ${num15},
      advance_recovery ${num15},
      liquidated_damages ${num15},
      net_receivable ${num15},
      amount_received ${num15},
      receipt_date_bs VARCHAR(20) NULL,
      receipt_account_id INT NULL,
      voucher_id INT NULL,
      dlp_end_date_bs VARCHAR(20) NULL,
      status VARCHAR(30) DEFAULT 'certified',
      remarks ${textCol} NULL,
      created_by INT NULL,
      created_at ${dtDefault}
    )
  `);

  // 5. Ensure additional NFRS construction Chart of Accounts entries exist
  const coaExtras = [
    ['1075', 'TDS Receivable (Advance Tax)', 'asset', 1],
    ['1080', 'Input VAT Receivable', 'asset', 1],
  ];
  for (const [code, name, type, isSys] of coaExtras) {
    if (isMySQL) {
      await pool.query(
        'INSERT IGNORE INTO chart_of_accounts (account_code, account_name, account_type, is_system) VALUES (?, ?, ?, ?)',
        [code, name, type, isSys]
      );
    } else {
      await pool.query(
        'INSERT OR IGNORE INTO chart_of_accounts (account_code, account_name, account_type, is_system) VALUES (?, ?, ?, ?)',
        [code, name, type, isSys]
      );
    }
  }

  // 6. Backfill existing thekedar_work_orders totals from thekedar_payments (only if not yet backfilled)
  const [wos] = await pool.query('SELECT id FROM thekedar_work_orders WHERE gross_billed = 0');
  for (const wo of wos || []) {
    const [agg] = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN payment_type IN ('running_bill','final_bill') THEN gross_amount ELSE 0 END), 0) AS gb,
         COALESCE(SUM(CASE WHEN payment_type IN ('running_bill','final_bill') THEN retention_amount ELSE 0 END), 0)
           - COALESCE(SUM(CASE WHEN payment_type = 'retention_release' THEN gross_amount ELSE 0 END), 0) AS rh,
         COALESCE(SUM(tds_amount), 0) AS td
       FROM thekedar_payments WHERE work_order_id = ?`,
      [wo.id]
    );
    const row = agg[0] || {};
    if (Number(row.gb || 0) > 0 || Number(row.td || 0) > 0) {
      await pool.query(
        'UPDATE thekedar_work_orders SET gross_billed = ?, retention_held = ?, tds_deducted = ? WHERE id = ?',
        [Number(row.gb || 0), Math.max(0, Number(row.rh || 0)), Number(row.td || 0), wo.id]
      );
    }
  }

  // 7. Refresh v_voucher_summary view to expose taxable/VAT/retention/TDS category fields
  if (isMySQL) {
    await pool.query(`
      CREATE OR REPLACE VIEW v_voucher_summary AS
      SELECT
        v.id,
        v.voucher_no,
        v.voucher_type,
        v.voucher_date_bs,
        v.voucher_date_ad,
        v.fiscal_year,
        v.project_id,
        p.project_name,
        p.project_code,
        v.party_id,
        py.party_name,
        py.party_type,
        py.phone AS party_phone,
        py.pan_no AS party_pan,
        v.category_id,
        ec.name AS category_name,
        ec.name_np AS category_name_np,
        ec.category_type,
        v.account_id,
        ca.account_name AS paid_from,
        v.payment_mode,
        v.bank_name,
        v.cheque_no,
        v.cheque_date_bs,
        v.bank_voucher_no,
        v.cash_receiver_name,
        v.cash_receiver_phone,
        v.cash_handed_by,
        v.bill_no,
        v.narration,
        COALESCE(v.taxable_amount, v.gross_amount) AS taxable_amount,
        COALESCE(v.vat_percent, 0) AS vat_percent,
        COALESCE(v.vat_amount, 0) AS vat_amount,
        COALESCE(v.retention_amount, 0) AS retention_amount,
        v.tds_category,
        v.gross_amount,
        v.tds_percent,
        v.tds_amount,
        v.net_amount,
        v.status,
        u.name AS entered_by_name,
        ap.name AS approved_by_name,
        v.approved_at,
        v.created_at
      FROM vouchers v
      LEFT JOIN projects p ON v.project_id = p.id
      LEFT JOIN parties py ON v.party_id = py.id
      LEFT JOIN expense_categories ec ON v.category_id = ec.id
      LEFT JOIN company_accounts ca ON v.account_id = ca.id
      LEFT JOIN users u ON v.entered_by = u.id
      LEFT JOIN users ap ON v.approved_by = ap.id
    `);

    await pool.query(
      'INSERT IGNORE INTO schema_migrations (version, description) VALUES (?, ?)',
      ['v2.1.0', 'Real Nepal construction accounting: pre-VAT TDS, 13% VAT, Client IPC Running Bills, Retention & DLP tracking, Thekedar payable split, NFRS 15/11 P&L & IRD Tax Registers']
    );
  } else {
    await pool.query('DROP VIEW IF EXISTS v_voucher_summary');
    await pool.query(`
      CREATE VIEW v_voucher_summary AS
      SELECT
        v.id,
        v.voucher_no,
        v.voucher_type,
        v.voucher_date_bs,
        v.voucher_date_ad,
        v.fiscal_year,
        v.project_id,
        p.project_name,
        p.project_code,
        v.party_id,
        py.party_name,
        py.party_type,
        py.phone AS party_phone,
        py.pan_no AS party_pan,
        v.category_id,
        ec.name AS category_name,
        ec.name_np AS category_name_np,
        ec.category_type,
        v.account_id,
        ca.account_name AS paid_from,
        v.payment_mode,
        v.bank_name,
        v.cheque_no,
        v.cheque_date_bs,
        v.bank_voucher_no,
        v.cash_receiver_name,
        v.cash_receiver_phone,
        v.cash_handed_by,
        v.bill_no,
        v.narration,
        COALESCE(v.taxable_amount, v.gross_amount) AS taxable_amount,
        COALESCE(v.vat_percent, 0) AS vat_percent,
        COALESCE(v.vat_amount, 0) AS vat_amount,
        COALESCE(v.retention_amount, 0) AS retention_amount,
        v.tds_category,
        v.gross_amount,
        v.tds_percent,
        v.tds_amount,
        v.net_amount,
        v.status,
        u.name AS entered_by_name,
        ap.name AS approved_by_name,
        v.approved_at,
        v.created_at
      FROM vouchers v
      LEFT JOIN projects p ON v.project_id = p.id
      LEFT JOIN parties py ON v.party_id = py.id
      LEFT JOIN expense_categories ec ON v.category_id = ec.id
      LEFT JOIN company_accounts ca ON v.account_id = ca.id
      LEFT JOIN users u ON v.entered_by = u.id
      LEFT JOIN users ap ON v.approved_by = ap.id
    `);

    await pool.query(
      'INSERT OR IGNORE INTO schema_migrations (version, description) VALUES (?, ?)',
      ['v2.1.0', 'Real Nepal construction accounting: pre-VAT TDS, 13% VAT, Client IPC Running Bills, Retention & DLP tracking, Thekedar payable split, NFRS 15/11 P&L & IRD Tax Registers']
    );
  }
}

module.exports = { ensureRealAccountingSchema };
