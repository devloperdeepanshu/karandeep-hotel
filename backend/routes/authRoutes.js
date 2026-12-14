const express = require('express');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { requireAdminAuth, requireRoles } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.post('/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const admin = await Admin.findOne({ email: String(email).toLowerCase().trim() });
    if (!admin || !admin.isActive) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    const isMatch = await admin.comparePassword(String(password));
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const token = jwt.sign(
      { id: admin._id.toString(), role: admin.role, email: admin.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.json({
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLoginAt: admin.lastLoginAt,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Login failed', error: err.message });
  }
});

router.get('/me', requireAdminAuth, async (req, res) => {
  return res.json({ admin: req.admin });
});

router.post('/change-password', requireAdminAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'Valid current password and new password (min 6 chars) are required' });
    }
    const admin = await Admin.findById(req.admin._id);
    const isMatch = await admin.comparePassword(String(currentPassword));
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    admin.passwordHash = await Admin.hashPassword(String(newPassword));
    await admin.save();
    return res.json({ message: 'Password updated successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'Could not update password', error: err.message });
  }
});

// OWNER/MANAGER: List staff & admin accounts
router.get('/staff', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (_req, res) => {
  try {
    const accounts = await Admin.find().select('-passwordHash').sort({ createdAt: 1 }).lean();
    return res.json({ accounts });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load staff accounts', error: err.message });
  }
});

// OWNER: Create staff or manager account
router.post('/staff', requireAdminAuth, requireRoles('OWNER'), async (req, res) => {
  try {
    const { name, email, password, role = 'STAFF' } = req.body;
    if (!name || !email || !password || String(password).length < 6) {
      return res.status(400).json({ message: 'Name, email, and password (min 6 chars) are required' });
    }
    if (!['STAFF', 'MANAGER'].includes(role)) {
      return res.status(400).json({ message: 'Role must be STAFF or MANAGER' });
    }
    const cleanEmail = String(email).toLowerCase().trim();
    const exists = await Admin.findOne({ email: cleanEmail });
    if (exists) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }
    const passwordHash = await Admin.hashPassword(String(password));
    const created = await Admin.create({
      name: String(name).trim(),
      email: cleanEmail,
      passwordHash,
      role,
      isActive: true,
    });
    return res.status(201).json({
      account: {
        _id: created._id,
        name: created.name,
        email: created.email,
        role: created.role,
        isActive: created.isActive,
      },
    });
  } catch (err) {
    return res.status(400).json({ message: 'Could not create staff account', error: err.message });
  }
});

// OWNER: Update staff account status or reset password
router.patch('/staff/:id', requireAdminAuth, requireRoles('OWNER'), async (req, res) => {
  try {
    const account = await Admin.findById(req.params.id);
    if (!account) return res.status(404).json({ message: 'Account not found' });
    if (account._id.toString() === req.admin._id.toString() && req.body.isActive === false) {
      return res.status(400).json({ message: 'Cannot deactivate your own account' });
    }
    if (req.body.name !== undefined) account.name = String(req.body.name).trim();
    if (req.body.isActive !== undefined) account.isActive = Boolean(req.body.isActive);
    if (req.body.role && ['STAFF', 'MANAGER'].includes(req.body.role) && account.role !== 'OWNER') {
      account.role = req.body.role;
    }
    if (req.body.password && String(req.body.password).length >= 6) {
      account.passwordHash = await Admin.hashPassword(String(req.body.password));
    }
    await account.save();
    return res.json({
      account: {
        _id: account._id,
        name: account.name,
        email: account.email,
        role: account.role,
        isActive: account.isActive,
      },
    });
  } catch (err) {
    return res.status(400).json({ message: 'Could not update staff account', error: err.message });
  }
});

// OWNER: Delete staff account
router.delete('/staff/:id', requireAdminAuth, requireRoles('OWNER'), async (req, res) => {
  try {
    const account = await Admin.findById(req.params.id);
    if (!account) return res.status(404).json({ message: 'Account not found' });
    if (account.role === 'OWNER' || account._id.toString() === req.admin._id.toString()) {
      return res.status(400).json({ message: 'Cannot delete the Owner account' });
    }
    await Admin.findByIdAndDelete(account._id);
    return res.json({ message: 'Staff account deleted' });
  } catch (err) {
    return res.status(400).json({ message: 'Could not delete staff account', error: err.message });
  }
});

module.exports = router;
