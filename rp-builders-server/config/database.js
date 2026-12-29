const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { initCmsSchema } = require('../services/cmsSchema');
const { ensureRealAccountingSchema } = require('../services/accountingSchema');

// Detect if MySQL is configured (supports Hostinger localhost MySQL, external MySQL, and local SQLite dev fallback)
const explicitSqlite = String(process.env.DB_ENGINE || '').toLowerCase() === 'sqlite';
const explicitMysql = String(process.env.DB_ENGINE || '').toLowerCase() === 'mysql';
const hasRemoteMysql = Boolean(
  (process.env.DATABASE_URL && (process.env.DATABASE_URL.startsWith('mysql') || process.env.DATABASE_URL.startsWith('mariadb'))) ||
  process.env.MYSQL_HOST ||
  (process.env.DB_HOST && !['localhost', '127.0.0.1'].includes(String(process.env.DB_HOST).toLowerCase()))
);
const hasHostingerLocalMysql = Boolean(
  process.env.DB_HOST &&
  process.env.DB_USER &&
  String(process.env.DB_USER).toLowerCase() !== 'root'
);
const hasCloudMySQL = !explicitSqlite && (explicitMysql || hasRemoteMysql || hasHostingerLocalMysql);

let pool = null;

if (hasCloudMySQL) {
  console.log('🗄️ [DATABASE ENGINE] Connecting to MySQL Database (Hostinger / Cloud)...');
  const mysql = require('mysql2/promise');

  const isLocalHost = ['localhost', '127.0.0.1'].includes(String(process.env.MYSQL_HOST || process.env.DB_HOST || '').toLowerCase());
  const useSSL = process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : (process.env.DB_SSL === 'false' || isLocalHost ? false : { rejectUnauthorized: false });

  let mysqlConfig;
  if (process.env.DATABASE_URL) {
    mysqlConfig = {
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      multipleStatements: false,
      dateStrings: true,
      decimalNumbers: true,
      ssl: useSSL,
    };
  } else {
    mysqlConfig = {
      host: process.env.MYSQL_HOST || process.env.DB_HOST || 'localhost',
      user: process.env.MYSQL_USER || process.env.DB_USER || 'root',
      password: process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || process.env.DB_NAME || 'rp_builders_db',
      port: Number(process.env.MYSQL_PORT || process.env.DB_PORT || 3306),
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      multipleStatements: false,
      dateStrings: true,
      decimalNumbers: true,
      ssl: useSSL,
    };
  }

  const rawPool = mysql.createPool(mysqlConfig);

  const sanitizeParams = (params) => {
    if (!Array.isArray(params)) return params === undefined ? [] : [params];
    return params.map(p => (p === undefined ? null : p));
  };

  pool = {
    query: async (sql, params = []) => {
      try {
        return await rawPool.query(sql, sanitizeParams(params));
      } catch (err) {
        console.error('MySQL Execution Error:', err.message, '\nQuery:', sql, '\nParams:', params);
        throw err;
      }
    },
    getConnection: async () => {
      const conn = await rawPool.getConnection();
      return {
        query: (sql, params = []) => conn.query(sql, sanitizeParams(params)),
        release: () => conn.release(),
        beginTransaction: () => conn.beginTransaction(),
        commit: () => conn.commit(),
        rollback: () => conn.rollback(),
      };
    },
    rawPool,
    isCloud: true,
    dbEngine: 'mysql',
    dbStatus: 'initializing',
  };

  // Helper to ensure idempotent MySQL schema upgrades on every boot
  async function ensureMySQLMigrations() {
    const ensureCol = async (table, colName, colDef) => {
      const [cols] = await rawPool.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [colName]);
      if (!cols || cols.length === 0) {
        console.log(`Migrating MySQL: Adding ${table}.${colName}...`);
        await rawPool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${colName}\` ${colDef}`);
      }
    };

    await ensureCol('company_settings', 'company_logo_data', 'LONGTEXT NULL');
    await ensureCol('vouchers', 'fiscal_year', "VARCHAR(20) DEFAULT '2083/84'");
    await ensureCol('vouchers', 'cheque_date_bs', 'VARCHAR(20) NULL');
    await ensureCol('vouchers', 'bank_name', 'VARCHAR(200) NULL');
    await ensureCol('vouchers', 'bank_voucher_no', 'VARCHAR(100) NULL');
    await ensureCol('vouchers', 'cash_receiver_name', 'VARCHAR(200) NULL');
    await ensureCol('vouchers', 'cash_receiver_phone', 'VARCHAR(50) NULL');
    await ensureCol('vouchers', 'cash_handed_by', 'VARCHAR(200) NULL');
    await ensureCol('expense_categories', 'category_type', "VARCHAR(20) DEFAULT 'expense'");

    // Seed income categories if missing
    const incomeCategories = [
      ['INC-BIL', 'Client Running Bill / Invoice Payment', 'रनिङ बिल भुक्तानी आम्दानी', 'file-text', 1],
      ['INC-ADV', 'Mobilization / Client Advance', 'मोबिलाइजेसन / क्लाइन्ट पेश्की', 'dollar-sign', 2],
      ['INC-RET', 'Retention Money Release', 'धरौटी रकम फिर्ता प्राप्ति', 'shield-check', 3],
      ['INC-FIN', 'Final Bill Settlement', 'अन्तिम बिल भुक्तानी', 'award', 4],
      ['INC-CAP', 'Owner / Partner Capital Investment', 'साझेदार पुँजी / लगानी', 'trending-up', 5],
      ['INC-LON', 'Bank / Project Loan Receipt', 'ऋण रकम प्राप्ति', 'landmark', 6],
      ['INC-SCR', 'Scrap & Material Resale', 'कबाडी / सामग्री बिक्री', 'trash-2', 7],
      ['INC-EQH', 'Equipment / Vehicle Hire Income', 'उपकरण भाडा आम्दानी', 'truck', 8],
      ['INC-INT', 'Bank Interest Received', 'बैंक ब्याज आम्दानी', 'percent', 9],
      ['INC-MSC', 'Miscellaneous Income', 'अन्य विविध आम्दानी', 'plus-circle', 10],
    ];
    for (const [code, name, nameNp, icon, sortOrder] of incomeCategories) {
      await rawPool.query(
        "INSERT IGNORE INTO expense_categories (code, name, name_np, parent_id, icon, sort_order, category_type) VALUES (?, ?, ?, NULL, ?, ?, 'income')",
        [code, name, nameNp, icon, sortOrder]
      );
    }

    // Ensure schema_migrations table exists & seeded
    await rawPool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INT PRIMARY KEY AUTO_INCREMENT,
        version VARCHAR(60) NOT NULL UNIQUE,
        description VARCHAR(500),
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const migrations = [
      ['v1.0.0', 'Initial construction accounting schema'],
      ['v1.0.1', 'Aarthik Barsha (Fiscal Year) and payment audit details'],
      ['v1.0.2', 'Automated backup and update engine'],
      ['v1.0.3', 'System logo upload, Site & Voucher edit-delete management, and General Journal report'],
      ['v2.0.0', 'Hostinger MySQL All-in-One Website, CMS Studio & ERP'],
    ];
    for (const [ver, desc] of migrations) {
      await rawPool.query('INSERT IGNORE INTO schema_migrations (version, description) VALUES (?, ?)', [ver, desc]);
    }

    // Always refresh MySQL views so Day Book, Journal & Ledgers have every column
    await rawPool.query(`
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

    await rawPool.query(`
      CREATE OR REPLACE VIEW v_project_expense_summary AS
      SELECT
        p.id AS project_id,
        p.project_code,
        p.project_name,
        p.project_type,
        p.status,
        p.budget_total,
        COALESCE(SUM(CASE WHEN v.voucher_type='payment' AND v.status='approved' THEN v.net_amount ELSE 0 END), 0) AS total_spent,
        p.budget_total - COALESCE(SUM(CASE WHEN v.voucher_type='payment' AND v.status='approved' THEN v.net_amount ELSE 0 END), 0) AS budget_remaining
      FROM projects p
      LEFT JOIN vouchers v ON p.id = v.project_id
      GROUP BY p.id, p.project_code, p.project_name, p.project_type, p.status, p.budget_total
    `);

    await rawPool.query(`
      CREATE OR REPLACE VIEW v_party_balance AS
      SELECT
        py.id,
        py.party_code,
        py.party_name,
        py.party_type,
        py.opening_balance,
        COALESCE(SUM(CASE WHEN v.voucher_type='payment' AND v.status='approved' THEN v.net_amount ELSE 0 END), 0) AS total_paid,
        COALESCE(SUM(CASE WHEN v.voucher_type='receipt' AND v.status='approved' THEN v.net_amount ELSE 0 END), 0) AS total_received,
        py.opening_balance +
          COALESCE(SUM(CASE WHEN v.voucher_type='payment' AND v.status='approved' THEN v.net_amount ELSE 0 END), 0) -
          COALESCE(SUM(CASE WHEN v.voucher_type='receipt' AND v.status='approved' THEN v.net_amount ELSE 0 END), 0)
        AS current_balance
      FROM parties py
      LEFT JOIN vouchers v ON py.id = v.party_id
      GROUP BY py.id, py.party_code, py.party_name, py.party_type, py.opening_balance
    `);
  }

  // Auto-initialize ERP + CMS schema in MySQL
  pool.dbReady = (async () => {
    try {
      const [tables] = await rawPool.query("SHOW TABLES LIKE 'users'");
      if (!tables || tables.length === 0) {
        console.log('⚙️ Initializing clean MySQL schema from database/schema.sql...');
        const schemaPath = path.join(__dirname, '../database/schema.sql');
        if (fs.existsSync(schemaPath)) {
          const sql = fs.readFileSync(schemaPath, 'utf8');
          const initConn = await mysql.createConnection({ ...mysqlConfig, multipleStatements: true });
          try {
            await initConn.query('SET FOREIGN_KEY_CHECKS = 0');
            await initConn.query(sql);
          } finally {
            await initConn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
            await initConn.end().catch(() => {});
          }
          console.log('✅ MySQL ERP tables created!');
        }
      } else {
        console.log('✅ MySQL ERP tables verified.');
      }

      // Optional env-based first admin bootstrap (ONLY if users table is completely empty — never hardcoded!)
      const [userCntRows] = await rawPool.query('SELECT COUNT(*) AS cnt FROM users');
      if (Number(userCntRows[0]?.cnt || 0) === 0) {
        const initUser = process.env.INITIAL_ADMIN_USERNAME;
        const initPass = process.env.INITIAL_ADMIN_PASSWORD;
        if (initUser && initPass && String(initPass).length >= 8) {
          const hash = bcrypt.hashSync(String(initPass), 10);
          await rawPool.query(
            'INSERT INTO users (name, username, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1, 1)',
            [process.env.INITIAL_ADMIN_NAME || 'Administrator', String(initUser).trim(), process.env.INITIAL_ADMIN_EMAIL || null, hash]
          );
          console.log('✅ Initial administrator created from environment variables.');
        } else {
          console.log('ℹ️ No users exist yet. Complete one-time First-Run Admin Setup at /login or set INITIAL_ADMIN_USERNAME & INITIAL_ADMIN_PASSWORD.');
        }
      }

      // Run idempotent upgrades & refresh all reporting views on every boot
      await ensureMySQLMigrations();

      // Always ensure real Nepal construction accounting schema (v2.1: VAT, pre-VAT TDS, IPC, Retention, DLP)
      await ensureRealAccountingSchema(pool, true);

      // Always ensure CMS tables & default R.P. Builders Rautahat seed exist
      await initCmsSchema(pool, true);
      pool.dbStatus = 'connected';
      console.log('✅ MySQL CMS tables & ERP reporting views verified & ready.');
    } catch (err) {
      pool.dbStatus = 'error';
      pool.dbError = err.message;
      console.error('❌ MySQL initialization error:', err.message);
    }
  })();

  console.log('✅ MySQL Database pool configured.');
} else {
  // Local or Persistent SQLite Engine (better-sqlite3 is optionalDependency for Hostinger MySQL compatibility)
  let Database;
  try {
    Database = require('better-sqlite3');
  } catch (err) {
    console.error('❌ SQLite driver (better-sqlite3) is not installed. Set DB_ENGINE=mysql and MySQL credentials in environment variables for Hostinger hosting.');
    throw err;
  }
  const dataDir = process.env.DATA_DIR || path.join(__dirname, '../data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, 'rp_builders.db');
  console.log(`📁 [DATABASE ENGINE] Using SQLite Database: ${dbPath}`);

  const db = new Database(dbPath);

  // Configure SQLite for high performance & concurrency
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');

  // Register MySQL Compatibility Functions in SQLite
  db.function('NOW', () => {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  });

  db.function('LPAD', (str, len, pad) => {
    return String(str || '').padStart(Number(len), pad || '0');
  });

  db.function('LEFT', (str, len) => {
    return String(str || '').substring(0, Number(len));
  });

  db.function('RIGHT', (str, len) => {
    const s = String(str || '');
    return s.substring(Math.max(0, s.length - Number(len)));
  });

  db.function('IF', (cond, a, b) => {
    return cond ? a : b;
  });

  db.function('CONCAT', { varargs: true }, (...args) => {
    return args.map(a => (a === null || a === undefined ? '' : String(a))).join('');
  });

  // Auto-initialize schema & auto-migrate columns
  function initializeAndMigrateSchema() {
    try {
      const tableCheck = db.prepare("SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name='users'").get();
      if (!tableCheck || tableCheck.count === 0) {
        console.log('⚙️ Initializing clean SQLite schema & accounting setup...');
        const schemaPath = path.join(__dirname, '../database/schema.sqlite.sql');
        if (fs.existsSync(schemaPath)) {
          const sql = fs.readFileSync(schemaPath, 'utf8');
          db.exec(sql);
          console.log('✅ SQLite schema initialized successfully.');
        }
      }

      // Optional env-based first admin bootstrap (ONLY if users table is empty — never hardcoded!)
      const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
      if (!userCount || Number(userCount.cnt) === 0) {
        const initUser = process.env.INITIAL_ADMIN_USERNAME;
        const initPass = process.env.INITIAL_ADMIN_PASSWORD;
        if (initUser && initPass && String(initPass).length >= 8) {
          const hash = bcrypt.hashSync(String(initPass), 10);
          db.prepare('INSERT INTO users (name, username, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1, 1)')
            .run(process.env.INITIAL_ADMIN_NAME || 'Administrator', String(initUser).trim(), process.env.INITIAL_ADMIN_EMAIL || null, hash);
          console.log('✅ Initial administrator created from environment variables.');
        } else {
          console.log('ℹ️ No users exist yet. Complete one-time First-Run Admin Setup at /login or set INITIAL_ADMIN_USERNAME & INITIAL_ADMIN_PASSWORD.');
        }
      }

      if (tableCheck && tableCheck.count > 0) {
        // Always ensure missing columns exist unconditionally on startup
        const companyCols = db.prepare("PRAGMA table_info(company_settings)").all().map(c => c.name);
        if (!companyCols.includes('company_logo_data')) {
          console.log('Migrating: Adding column company_logo_data to company_settings table...');
          db.exec('ALTER TABLE company_settings ADD COLUMN company_logo_data TEXT');
        }

        const voucherCols = db.prepare("PRAGMA table_info(vouchers)").all().map(c => c.name);
        const newCols = [
          { name: 'fiscal_year', type: "TEXT DEFAULT '2083/84'" },
          { name: 'cheque_date_bs', type: 'TEXT' },
          { name: 'bank_name', type: 'TEXT' },
          { name: 'bank_voucher_no', type: 'TEXT' },
          { name: 'cash_receiver_name', type: 'TEXT' },
          { name: 'cash_receiver_phone', type: 'TEXT' },
          { name: 'cash_handed_by', type: 'TEXT' },
        ];

        newCols.forEach(col => {
          if (!voucherCols.includes(col.name)) {
            console.log(`Migrating: Adding column ${col.name} to vouchers table...`);
            db.exec(`ALTER TABLE vouchers ADD COLUMN ${col.name} ${col.type}`);
          }
        });

        const catCols = db.prepare("PRAGMA table_info(expense_categories)").all().map(c => c.name);
        if (!catCols.includes('category_type')) {
          console.log('Migrating: Adding column category_type to expense_categories table...');
          db.exec("ALTER TABLE expense_categories ADD COLUMN category_type TEXT DEFAULT 'expense'");
        }

        const incomeCategories = [
          { code: 'INC-BIL', name: 'Client Running Bill / Invoice Payment', name_np: 'रनिङ बिल भुक्तानी आम्दानी', icon: 'file-text', sort_order: 1 },
          { code: 'INC-ADV', name: 'Mobilization / Client Advance', name_np: 'मोबिलाइजेसन / क्लाइन्ट पेश्की', icon: 'dollar-sign', sort_order: 2 },
          { code: 'INC-RET', name: 'Retention Money Release', name_np: 'धरौटी रकम फिर्ता प्राप्ति', icon: 'shield-check', sort_order: 3 },
          { code: 'INC-FIN', name: 'Final Bill Settlement', name_np: 'अन्तिम बिल भुक्तानी', icon: 'award', sort_order: 4 },
          { code: 'INC-CAP', name: 'Owner / Partner Capital Investment', name_np: 'साझेदार पुँजी / लगानी', icon: 'trending-up', sort_order: 5 },
          { code: 'INC-LON', name: 'Bank / Project Loan Receipt', name_np: 'ऋण रकम प्राप्ति', icon: 'landmark', sort_order: 6 },
          { code: 'INC-SCR', name: 'Scrap & Material Resale', name_np: 'कबाडी / सामग्री बिक्री', icon: 'trash-2', sort_order: 7 },
          { code: 'INC-EQH', name: 'Equipment / Vehicle Hire Income', name_np: 'उपकरण भाडा आम्दानी', icon: 'truck', sort_order: 8 },
          { code: 'INC-INT', name: 'Bank Interest Received', name_np: 'बैंक ब्याज आम्दानी', icon: 'percent', sort_order: 9 },
          { code: 'INC-MSC', name: 'Miscellaneous Income', name_np: 'अन्य विविध आम्दानी', icon: 'plus-circle', sort_order: 10 },
        ];

        const checkCat = db.prepare('SELECT id FROM expense_categories WHERE code = ?');
        const insertCat = db.prepare('INSERT INTO expense_categories (code, name, name_np, parent_id, icon, sort_order, category_type) VALUES (?, ?, ?, NULL, ?, ?, ?)');

        for (const cat of incomeCategories) {
          if (!checkCat.get(cat.code)) {
            insertCat.run(cat.code, cat.name, cat.name_np, cat.icon, cat.sort_order, 'income');
          }
        }

        // Refresh Views
        db.exec(`
          DROP VIEW IF EXISTS v_voucher_summary;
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
          LEFT JOIN users ap ON v.approved_by = ap.id;
        `);

        // Record and verify schema_migrations
        db.exec(`
          CREATE TABLE IF NOT EXISTS schema_migrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            version TEXT UNIQUE NOT NULL,
            description TEXT,
            applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
          );
        `);

        const recordMigration = (version, desc) => {
          try {
            db.prepare('INSERT OR IGNORE INTO schema_migrations (version, description) VALUES (?, ?)').run(version, desc);
          } catch (e) {}
        };

        recordMigration('v1.0.0', 'Initial construction accounting schema with SQLite WAL');
        recordMigration('v1.0.1', 'Aarthik Barsha (Fiscal Year) and payment audit details');
        recordMigration('v1.0.2', 'Automated weekly backup and developer update engine');
        recordMigration('v1.0.3', 'System logo upload, Site & Voucher edit-delete management, and General Journal report');
      }
    } catch (err) {
      console.error('❌ Schema migration error:', err.message);
    }
  }

  initializeAndMigrateSchema();

  // Integrity Check on Boot
  try {
    const integrity = db.pragma('integrity_check');
    if (integrity && integrity[0] && integrity[0].integrity_check === 'ok') {
      console.log('🛡️ [DATABASE INTEGRITY] SQLite database integrity check passed: OK');
    }
  } catch (e) {
    console.error('Integrity check error:', e.message);
  }

  // Initialize & Schedule Automated Weekly Backup for SQLite
  const backupService = require('../services/backupService');
  setTimeout(() => {
    backupService.checkAndRunWeeklyBackup(db).catch(err => {
      console.error('Initial backup check failed:', err.message);
    });
  }, 3000);

  setInterval(() => {
    backupService.checkAndRunWeeklyBackup(db).catch(err => {
      console.error('Recurring backup check failed:', err.message);
    });
  }, 24 * 60 * 60 * 1000);

  // Standard query adapter providing pool.query(sql, params) compatibility
  pool = {
    query: async (sql, params = []) => {
      try {
        const trimmed = sql.trim();
        const isSelect = /^(SELECT|PRAGMA|SHOW|WITH)\b/i.test(trimmed);

        const cleanParams = Array.isArray(params)
          ? params.map(p => (p === undefined ? null : p))
          : [params];

        const stmt = db.prepare(sql);
        if (isSelect) {
          const rows = stmt.all(...cleanParams);
          return [rows];
        } else {
          const info = stmt.run(...cleanParams);
          const result = {
            insertId: Number(info.lastInsertRowid),
            affectedRows: info.changes,
            changes: info.changes,
          };
          return [result];
        }
      } catch (err) {
        console.error('SQL Execution Error:', err.message, '\nQuery:', sql, '\nParams:', params);
        throw err;
      }
    },

    getConnection: async () => {
      return {
        query: pool.query,
        release: () => {},
        beginTransaction: async () => { db.exec('BEGIN TRANSACTION'); },
        commit: async () => { db.exec('COMMIT'); },
        rollback: async () => { db.exec('ROLLBACK'); },
      };
    },

    rawDb: db,
    dbPath: dbPath,
    isCloud: false,
    dbEngine: 'sqlite',
    dbStatus: 'connected',
  };

  pool.dbReady = Promise.resolve()
    .then(() => ensureRealAccountingSchema(pool, false))
    .then(() => initCmsSchema(pool, false))
    .then(() => {
      console.log('✅ SQLite Real Accounting & CMS tables verified & ready.');
    }).catch(err => {
      console.error('❌ SQLite v2.1 init error:', err.message);
    });

  console.log('✅ SQLite Database engine ready.');
}

module.exports = pool;
