/**
 * Core Security Module — Zero Hardcoded Secrets
 * - Strict JWT Secret enforcement
 * - RFC 6238 TOTP Two-Factor Authentication (Google / Microsoft Authenticator, Authy)
 * - AES-256-GCM encryption for TOTP secrets at rest
 * - Single-use bcrypt-hashed recovery codes
 * - Lightweight IP-based rate limiter (no external deps)
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

let devFallbackSecret = null;

function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET;
  if (envSecret && envSecret.trim().length >= 32) {
    return envSecret.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SECURITY CONFIGURATION ERROR: JWT_SECRET environment variable must be set (minimum 32 characters) in production.');
  }
  if (envSecret && envSecret.trim().length >= 8) {
    return envSecret.trim();
  }
  if (!devFallbackSecret) {
    devFallbackSecret = crypto.randomBytes(48).toString('hex');
    console.warn('⚠️ [SECURITY] JWT_SECRET not set in dev mode — using ephemeral random secret for this session only.');
  }
  return devFallbackSecret;
}

function getDeveloperPasscode() {
  const code = process.env.DEVELOPER_PASSCODE;
  return code && String(code).trim().length > 0 ? String(code).trim() : null;
}

function verifyDeveloperPasscode(input) {
  const expected = getDeveloperPasscode();
  if (!expected) return false;
  const a = Buffer.from(String(input || ''), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// ─── AES-256-GCM Secret Encryption (for TOTP secrets at rest) ───────
function getEncKey() {
  const source = process.env.TOTP_ENCRYPTION_KEY || getJwtSecret();
  return crypto.createHash('sha256').update(source).digest();
}

function encryptSecret(plainText) {
  if (!plainText) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

function decryptSecret(stored) {
  if (!stored) return null;
  if (!String(stored).startsWith('enc:v1:')) return String(stored);
  const parts = String(stored).split(':');
  if (parts.length !== 5) throw new Error('Invalid encrypted secret format');
  const iv = Buffer.from(parts[2], 'base64');
  const tag = Buffer.from(parts[3], 'base64');
  const data = Buffer.from(parts[4], 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getEncKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

// ─── RFC 4648 Base32 (for RFC 6238 TOTP) ────────────────────────────
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(str) {
  const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

// ─── RFC 6238 TOTP (6 digits, 30s period, HMAC-SHA1) ────────────────
function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20)); // 160-bit secret
}

function formatSecretGrouped(secret) {
  return String(secret || '').match(/.{1,4}/g)?.join(' ') || '';
}

function generateTotpCode(secretBase32, counter) {
  const key = base32Decode(secretBase32);
  const buf = Buffer.alloc(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) {
    buf[i] = c & 0xff;
    c = Math.floor(c / 256);
  }
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

function verifyTotpCode(secretBase32, inputCode, window = 1) {
  const clean = String(inputCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean) || !secretBase32) return false;
  const step = Math.floor(Date.now() / 30000);
  const inputBuf = Buffer.from(clean, 'utf8');
  let matched = false;
  for (let w = -window; w <= window; w++) {
    const candidate = generateTotpCode(secretBase32, step + w);
    const candBuf = Buffer.from(candidate, 'utf8');
    if (candBuf.length === inputBuf.length && crypto.timingSafeEqual(candBuf, inputBuf)) {
      matched = true;
    }
  }
  return matched;
}

function buildOtpAuthUri(secretBase32, accountLabel, issuer = 'R.P. Builders ERP') {
  const encIssuer = encodeURIComponent(issuer);
  const encLabel = encodeURIComponent(`${issuer}:${accountLabel}`);
  return `otpauth://totp/${encLabel}?secret=${secretBase32}&issuer=${encIssuer}&algorithm=SHA1&digits=6&period=30`;
}

// ─── Single-Use Recovery Codes (8 codes, bcrypt-hashed at rest) ─────
async function generateRecoveryCodes(count = 8) {
  const plainCodes = [];
  const hashedCodes = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    plainCodes.push(formatted);
    hashedCodes.push(await bcrypt.hash(raw, 10));
  }
  return { plainCodes, hashedCodes };
}

async function consumeRecoveryCode(storedJson, inputCode) {
  const normalized = String(inputCode || '').toUpperCase().replace(/[^A-F0-9]/g, '');
  if (normalized.length !== 8) return { valid: false, remaining: null };
  let hashes = [];
  try { hashes = JSON.parse(storedJson || '[]'); } catch { hashes = []; }
  if (!Array.isArray(hashes) || hashes.length === 0) return { valid: false, remaining: null };

  for (let i = 0; i < hashes.length; i++) {
    if (await bcrypt.compare(normalized, hashes[i])) {
      const remaining = hashes.filter((_, idx) => idx !== i);
      return { valid: true, remaining };
    }
  }
  return { valid: false, remaining: null };
}

// ─── Lightweight In-Memory Rate Limiter ─────────────────────────────
function createRateLimiter({ windowMs, max, message }) {
  const buckets = new Map();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of buckets.entries()) {
      if (now > v.resetAt) buckets.delete(k);
    }
  }, Math.max(windowMs, 60000));
  if (cleanup.unref) cleanup.unref();

  return (req, res, next) => {
    const key = req.ip || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (entry.count > max) {
      const retrySec = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        success: false,
        message: message || `Too many requests. Please wait ${retrySec} seconds and try again.`,
      });
    }
    next();
  };
}

module.exports = {
  getJwtSecret,
  getDeveloperPasscode,
  verifyDeveloperPasscode,
  encryptSecret,
  decryptSecret,
  generateTotpSecret,
  formatSecretGrouped,
  generateTotpCode,
  verifyTotpCode,
  buildOtpAuthUri,
  generateRecoveryCodes,
  consumeRecoveryCode,
  createRateLimiter,
};
