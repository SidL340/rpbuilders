const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../utils/security');
require('dotenv').config();

const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    // Reject short-lived 2FA pre-auth tokens on every normal API route
    if (decoded.purpose === '2fa_verify') {
      return res.status(401).json({ success: false, message: 'Two-factor verification is required.' });
    }
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token. Please login again.' });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: 'Not authenticated' });
  if (req.user.role === 'super_admin') return next(); // super admin bypasses all
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Access forbidden. Insufficient permissions.' });
  }
  next();
};

module.exports = { authenticate, authorize };
