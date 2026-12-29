// Official Nepal Construction Tax & Procurement Constants
// Sources: Income Tax Act 2058 (Finance Act 2082/83/84), VAT Act 2052, Public Procurement Act 2063 (PPR 2064)

import { BS_MONTHS, BS_MONTHS_EN } from './nepaliDate';

export const NEPAL_VAT_RATE = 13;
export const CONTRACT_TDS_THRESHOLD = 50000;

export const NEPAL_TDS_PRESETS = [
  { key: 'none', label: '0% — No TDS (NPR ≤ 50,000 / Direct Wages / Exempt)', rate: 0 },
  { key: 'contract_1.5', label: '1.5% — Construction / Supply Contract (> NPR 50,000, Sec. 89)', rate: 1.5 },
  { key: 'consultancy_vat_1.5', label: '1.5% — Consultancy / Service / Technical (VAT Registered)', rate: 1.5 },
  { key: 'freight_vat_1.5', label: '1.5% — Freight / Transport / Vehicle Hire (VAT Registered)', rate: 1.5 },
  { key: 'freight_pan_2.5', label: '2.5% — Freight / Transport / Vehicle Hire (PAN Only / Non-VAT)', rate: 2.5 },
  { key: 'rent_10', label: '10% — Office / Land / Equipment Rent (Sec. 88)', rate: 10 },
  { key: 'consultancy_pan_15', label: '15% — Consultancy / Audit / Professional Fee (PAN Only)', rate: 15 },
];

export const CLIENT_TDS_PRESETS = [
  { key: 'client_none', label: '0% — No TDS Withheld', rate: 0 },
  { key: 'client_ipc', label: '1.5% — Standard Contractor TDS Withheld by Client (Pre-VAT)', rate: 1.5 },
  { key: 'client_service', label: '15% — Non-VAT Service TDS Withheld', rate: 15 },
];

/**
 * Given a Nepali BS month string "YYYY-MM", returns the IRD e-TDS / VAT deposit deadline
 * (25th day of the following Nepali month).
 */
export function getIrdDepositDeadline(bsMonth) {
  if (!bsMonth || !/^\d{4}-\d{2}$/.test(bsMonth)) {
    return '25th of the following Nepali BS month';
  }
  let [y, m] = bsMonth.split('-').map(Number);
  m += 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  const monthNp = BS_MONTHS[m - 1] || '';
  const monthEn = BS_MONTHS_EN[m - 1] || '';
  return `${y}-${String(m).padStart(2, '0')}-25 BS (${monthEn} 25 / ${monthNp} २५)`;
}

/**
 * Exact Nepal PPA 2063 / PPR 2064 Running Bill (IPC) preview calculator
 */
export function calculateIpcPreview({
  bill_type = 'running_bill',
  gross_work_done = 0,
  price_adjustment = 0,
  vat_percent = 13,
  tds_percent = 1.5,
  retention_percent = 5,
  advance_recovery = 0,
  liquidated_damages = 0,
}) {
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const g = r2(gross_work_done);
  const pa = r2(price_adjustment);
  const ld = r2(liquidated_damages);

  if (bill_type === 'retention_release_1' || bill_type === 'retention_release_2') {
    return { subtotal: g, vat: 0, grossWithVat: g, tds: 0, retention: 0, advanceRecovery: 0, ld, net: r2(g - ld) };
  }
  if (bill_type === 'mobilization_advance') {
    const vat = r2(g * Number(vat_percent || 0) / 100);
    const tds = r2(g * Number(tds_percent || 0) / 100);
    return { subtotal: g, vat, grossWithVat: r2(g + vat), tds, retention: 0, advanceRecovery: 0, ld: 0, net: r2(g + vat - tds) };
  }
  const subtotal = r2(g + pa);
  const vat = r2(subtotal * Number(vat_percent || 0) / 100);
  const tds = r2(subtotal * Number(tds_percent || 0) / 100);
  const retention = r2(subtotal * Number(retention_percent || 0) / 100);
  const advRec = r2(advance_recovery);
  const net = r2((subtotal + vat) - (tds + retention + advRec + ld));
  return { subtotal, vat, grossWithVat: r2(subtotal + vat), tds, retention, advanceRecovery: advRec, ld, net };
}
