const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
const pool = require('../config/database');
const { authenticate } = require('../middleware/auth');
const {
  getJwtSecret,
  encryptSecret,
  decryptSecret,
  generateTotpSecret,
  formatSecretGrouped,
  verifyTotpCode,
  buildOtpAuthUri,
  generateRecoveryCodes,
  consumeRecoveryCode,
} = require('../utils/security');

function signSessionToken(user) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role_name,
      role_label: user.role_label,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role_name,
    role_label: user.role_label,
    phone: user.phone,
    totp_enabled: Boolean(user.totp_enabled),
  };
}

// ─── One-Time First-Run Setup (Strictly disabled forever once 1+ user exists!) ───
// GET /api/auth/setup-status
router.get('/setup-status', async (req, res) => {
  try {
    await pool.dbReady;
    const [rows] = await pool.query('SELECT COUNT(*) AS cnt FROM users');
    res.json({ success: true, data: { needs_setup: Number(rows[0]?.cnt || 0) === 0 } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/auth/setup
router.post('/setup', async (req, res) => {
  try {
    await pool.dbReady;
    const [rows] = await pool.query('SELECT COUNT(*) AS cnt FROM users');
    if (Number(rows[0]?.cnt || 0) > 0) {
      return res.status(403).json({ success: false, message: 'Setup already completed. Use /login to sign in.' });
    }
    const name = String(req.body.name || 'Administrator').trim();
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim() || null;
    const password = String(req.body.password || '');

    if (!username || password.length < 8) {
      return res.status(400).json({ success: false, message: 'Username and a password of at least 8 characters are required.' });
    }

    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      'INSERT INTO users (name, username, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1, 1)',
      [name, username, email, hash]
    );
    res.status(201).json({ success: true, message: 'Initial administrator account created! Please sign in and enable 2FA.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Login (Step 1: Password → optionally triggers 2FA Step 2) ───
// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    await pool.dbReady;
    const rawUsername = String(req.body.username || '').trim();
    const rawPassword = String(req.body.password || '');
    const cleanPassword = rawPassword.trim();

    if (!rawUsername || !cleanPassword) {
      return res.status(400).json({ success: false, message: 'Username and password are required' });
    }

    const [users] = await pool.query(
      `SELECT u.*, r.role_name, r.role_label
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE (LOWER(u.username) = LOWER(?) OR LOWER(u.email) = LOWER(?)) AND u.is_active = 1`,
      [rawUsername, rawUsername]
    );

    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const user = users[0];
    const isMatch = (await bcrypt.compare(rawPassword, user.password_hash)) ||
                    (cleanPassword !== rawPassword && (await bcrypt.compare(cleanPassword, user.password_hash)));

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    // If Two-Factor Authenticator is enabled, issue ONLY a 5-min pre-auth token (no session access!)
    if (Boolean(user.totp_enabled) && user.totp_secret) {
      const tempToken = jwt.sign(
        { id: user.id, purpose: '2fa_verify' },
        getJwtSecret(),
        { expiresIn: '5m' }
      );
      return res.json({
        success: true,
        requires_2fa: true,
        message: 'Enter the 6-digit code from your Authenticator app.',
        data: { temp_token: tempToken },
      });
    }

    await pool.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);
    const token = signSessionToken(user);

    res.json({
      success: true,
      requires_2fa: false,
      message: 'Login successful',
      data: { token, user: publicUser(user) },
    });
  } catch (error) {
    console.error('Login error:', error.message);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
});

// ─── Login Step 2: Verify 6-digit Authenticator Code OR Single-Use Recovery Code ───
// POST /api/auth/2fa/verify-login
router.post('/2fa/verify-login', async (req, res) => {
  try {
    await pool.dbReady;
    const { temp_token, code } = req.body;
    if (!temp_token || !code) {
      return res.status(400).json({ success: false, message: 'Verification token and code are required.' });
    }

    let payload;
    try {
      payload = jwt.verify(temp_token, getJwtSecret());
    } catch {
      return res.status(401).json({ success: false, message: 'Verification session expired. Please sign in again.' });
    }
    if (payload.purpose !== '2fa_verify' || !payload.id) {
      return res.status(401).json({ success: false, message: 'Invalid verification token.' });
    }

    const [users] = await pool.query(
      `SELECT u.*, r.role_name, r.role_label
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = ? AND u.is_active = 1`,
      [payload.id]
    );
    if (!users.length || !users[0].totp_enabled || !users[0].totp_secret) {
      return res.status(401).json({ success: false, message: 'Account not found or 2FA not active.' });
    }

    const user = users[0];
    const secret = decryptSecret(user.totp_secret);
    const totpValid = verifyTotpCode(secret, code, 1);
    let usedRecoveryCode = false;
    let remainingCodes = null;

    if (!totpValid) {
      const rec = await consumeRecoveryCode(user.totp_recovery_codes, code);
      if (!rec.valid) {
        return res.status(401).json({ success: false, message: 'Invalid 6-digit authenticator code or recovery code.' });
      }
      usedRecoveryCode = true;
      remainingCodes = rec.remaining;
      await pool.query('UPDATE users SET totp_recovery_codes = ? WHERE id = ?', [JSON.stringify(remainingCodes), user.id]);
    }

    await pool.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);
    const token = signSessionToken(user);

    res.json({
      success: true,
      message: usedRecoveryCode
        ? `Signed in with recovery code (${remainingCodes.length} remaining).`
        : 'Two-factor verification successful!',
      data: {
        token,
        user: publicUser(user),
        used_recovery_code: usedRecoveryCode,
        recovery_codes_remaining: usedRecoveryCode ? remainingCodes.length : undefined,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Two-factor verification error.' });
  }
});

// ─── 2FA Management (Authenticated) ───
// GET /api/auth/2fa/status
router.get('/2fa/status', authenticate, async (req, res) => {
  try {
    await pool.dbReady;
    const [rows] = await pool.query('SELECT totp_enabled, totp_recovery_codes FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'User not found' });
    let recCount = 0;
    try { recCount = JSON.parse(rows[0].totp_recovery_codes || '[]').length; } catch { recCount = 0; }
    res.json({
      success: true,
      data: { enabled: Boolean(rows[0].totp_enabled), recovery_codes_remaining: recCount },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/auth/2fa/setup — Generate fresh TOTP secret + QR code (does NOT enable until verified!)
router.post('/2fa/setup', authenticate, async (req, res) => {
  try {
    await pool.dbReady;
    const [rows] = await pool.query('SELECT username, email, totp_enabled FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'User not found' });
    if (Boolean(rows[0].totp_enabled)) {
      return res.status(400).json({ success: false, message: '2FA is already enabled on this account.' });
    }

    const secret = generateTotpSecret();
    const accountLabel = rows[0].username || rows[0].email || `user-${req.user.id}`;
    const otpauthUrl = buildOtpAuthUri(secret, accountLabel, 'R.P. Builders ERP');
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl, { width: 220, margin: 2 });

    await pool.query('UPDATE users SET totp_temp_secret = ? WHERE id = ?', [encryptSecret(secret), req.user.id]);

    res.json({
      success: true,
      data: {
        qr_code: qrDataUrl,
        manual_key: formatSecretGrouped(secret),
        otpauth_url: otpauthUrl,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/auth/2fa/enable — Verify 6-digit code, activate 2FA & return 8 recovery codes ONCE
router.post('/2fa/enable', authenticate, async (req, res) => {
  try {
    await pool.dbReady;
    const { code } = req.body;
    if (!code) return res.status(400).json({ success: false, message: 'Enter the 6-digit code from your Authenticator app.' });

    const [rows] = await pool.query('SELECT totp_temp_secret FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length || !rows[0].totp_temp_secret) {
      return res.status(400).json({ success: false, message: 'Start 2FA setup first to generate a QR code.' });
    }

    const secret = decryptSecret(rows[0].totp_temp_secret);
    if (!verifyTotpCode(secret, code, 1)) {
      return res.status(400).json({ success: false, message: 'Invalid 6-digit code. Check your phone clock and try again.' });
    }

    const { plainCodes, hashedCodes } = await generateRecoveryCodes(8);
    await pool.query(
      'UPDATE users SET totp_enabled = 1, totp_secret = ?, totp_temp_secret = NULL, totp_recovery_codes = ? WHERE id = ?',
      [encryptSecret(secret), JSON.stringify(hashedCodes), req.user.id]
    );

    res.json({
      success: true,
      message: 'Two-Factor Authentication (2FA) enabled! Save your recovery codes securely.',
      data: { recovery_codes: plainCodes },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/auth/2fa/disable — Requires BOTH currentPassword AND valid 2FA / recovery code
router.post('/2fa/disable', authenticate, async (req, res) => {
  try {
    await pool.dbReady;
    const { currentPassword, code } = req.body;
    if (!currentPassword || !code) {
      return res.status(400).json({ success: false, message: 'Current password and authenticator/recovery code are required.' });
    }
    const [rows] = await pool.query('SELECT password_hash, totp_secret, totp_recovery_codes, totp_enabled FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length || !rows[0].totp_enabled) {
      return res.status(400).json({ success: false, message: '2FA is not currently enabled.' });
    }
    const pwOk = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!pwOk) return res.status(401).json({ success: false, message: 'Incorrect current password.' });

    const secret = decryptSecret(rows[0].totp_secret);
    const totpOk = verifyTotpCode(secret, code, 1);
    let recOk = false;
    if (!totpOk) {
      const rec = await consumeRecoveryCode(rows[0].totp_recovery_codes, code);
      recOk = rec.valid;
    }
    if (!totpOk && !recOk) {
      return res.status(401).json({ success: false, message: 'Invalid authenticator or recovery code.' });
    }

    await pool.query(
      'UPDATE users SET totp_enabled = 0, totp_secret = NULL, totp_temp_secret = NULL, totp_recovery_codes = NULL WHERE id = ?',
      [req.user.id]
    );
    res.json({ success: true, message: 'Two-Factor Authentication disabled.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/auth/2fa/regenerate-recovery — Requires currentPassword + valid 6-digit TOTP
router.post('/2fa/regenerate-recovery', authenticate, async (req, res) => {
  try {
    await pool.dbReady;
    const { currentPassword, code } = req.body;
    if (!currentPassword || !code) {
      return res.status(400).json({ success: false, message: 'Current password and 6-digit authenticator code are required.' });
    }
    const [rows] = await pool.query('SELECT password_hash, totp_secret, totp_enabled FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length || !rows[0].totp_enabled) {
      return res.status(400).json({ success: false, message: '2FA is not enabled.' });
    }
    if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
      return res.status(401).json({ success: false, message: 'Incorrect current password.' });
    }
    if (!verifyTotpCode(decryptSecret(rows[0].totp_secret), code, 1)) {
      return res.status(401).json({ success: false, message: 'Invalid 6-digit authenticator code.' });
    }
    const { plainCodes, hashedCodes } = await generateRecoveryCodes(8);
    await pool.query('UPDATE users SET totp_recovery_codes = ? WHERE id = ?', [JSON.stringify(hashedCodes), req.user.id]);
    res.json({
      success: true,
      message: 'New recovery codes generated. Previous codes are now invalid.',
      data: { recovery_codes: plainCodes },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  try {
    const [users] = await pool.query(
      `SELECT u.id, u.name, u.username, u.email, u.phone, u.address, u.profile_image, u.totp_enabled,
              r.role_name, r.role_label, r.permissions
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?`,
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: { ...users[0], totp_enabled: Boolean(users[0].totp_enabled) } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/auth/change-password
router.put('/change-password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new password required' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters long.' });
    }

    const [users] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    if (!users.length) return res.status(404).json({ success: false, message: 'User not found' });
    const isMatch = await bcrypt.compare(currentPassword, users[0].password_hash);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Incorrect current password' });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hashed, req.user.id]);

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
