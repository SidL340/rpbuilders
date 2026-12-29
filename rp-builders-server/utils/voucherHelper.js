/**
 * Shared Voucher & MySQL/SQLite Date Utilities
 * Safe for both Hostinger MySQL 8/MariaDB strict mode and local SQLite WAL.
 */

function calculateFiscalYear(bsDate) {
  if (!bsDate) return '2083/84';
  const parts = String(bsDate).split('-');
  const y = parseInt(parts[0], 10) || 2083;
  const m = parseInt(parts[1], 10) || 4;
  if (m >= 4) {
    return `${y}/${String(y + 1).slice(-2)}`;
  }
  return `${y - 1}/${String(y).slice(-2)}`;
}

/**
 * Formats a Date as YYYY-MM-DD (safe for MySQL DATE column)
 */
function toSqlDate(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value.trim())) {
    return value.trim().slice(0, 10);
  }
  const d = value instanceof Date ? value : new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Formats a Date as YYYY-MM-DD HH:MM:SS (safe for MySQL 8 TIMESTAMP/DATETIME & SQLite)
 */
function toSqlDateTime(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const d = value ? new Date(value) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const pad = n => String(n).padStart(2, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())} ${pad(safe.getHours())}:${pad(safe.getMinutes())}:${pad(safe.getSeconds())}`;
}

const VOUCHER_PREFIX_MAP = {
  payment: 'PV',
  receipt: 'RV',
  journal: 'JV',
  contra: 'CV',
  debit_note: 'DN',
  credit_note: 'CN',
};

/**
 * Generates a collision-free sequential voucher number inside an active DB connection/transaction.
 * Handles gaps from deleted vouchers cleanly without UNIQUE constraint crashes.
 */
async function generateNextVoucherNo(connection, voucherType, bsDate) {
  const prefix = VOUCHER_PREFIX_MAP[voucherType] || 'VR';
  const yearBs = String(bsDate || '').substring(0, 4) || '2083';

  const [cntRes] = await connection.query(
    'SELECT COUNT(*) AS count FROM vouchers WHERE voucher_no LIKE ?',
    [`${prefix}-${yearBs}-%`]
  );
  let nextSeqNum = Number(cntRes[0]?.count || 0) + 1;
  let voucherNo = `${prefix}-${yearBs}-${String(nextSeqNum).padStart(4, '0')}`;

  let [exists] = await connection.query('SELECT id FROM vouchers WHERE voucher_no = ?', [voucherNo]);
  while (exists && exists.length > 0) {
    nextSeqNum += 1;
    voucherNo = `${prefix}-${yearBs}-${String(nextSeqNum).padStart(4, '0')}`;
    [exists] = await connection.query('SELECT id FROM vouchers WHERE voucher_no = ?', [voucherNo]);
  }
  return voucherNo;
}

/**
 * Rolls back an active transaction without masking the original error.
 */
async function safeRollback(connection) {
  if (!connection) return;
  try {
    await connection.rollback();
  } catch (_) {}
}

module.exports = {
  calculateFiscalYear,
  toSqlDate,
  toSqlDateTime,
  generateNextVoucherNo,
  safeRollback,
  VOUCHER_PREFIX_MAP,
};
