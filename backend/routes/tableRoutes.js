const express = require('express');
const Table = require('../models/Table');
const DiningSession = require('../models/DiningSession');
const RestaurantSettings = require('../models/RestaurantSettings');
const { requireAdminAuth, requireRoles } = require('../middleware/auth');
const {
  generateTableQrCredentials,
  verifyTableQrTokenFormat,
  generateQrBuffer,
  buildDineInUrl,
} = require('../utils/qrToken');
const { generateTableQrPdf } = require('../utils/pdfGenerator');
const { reconcileTableSession } = require('../utils/sessionSettlement');

const router = express.Router();

function getFrontendBaseUrl(req) {
  const defaultOrigin =
    process.env.NODE_ENV === 'production'
      ? 'https://karandeep-hotel.onrender.com'
      : 'http://localhost:3000';
  return process.env.FRONTEND_URL || req.headers.origin || defaultOrigin;
}

// PUBLIC: Resolve table QR token strictly from backend DB + HMAC signature
router.get('/resolve', async (req, res) => {
  try {
    const { tableToken } = req.query;
    if (!tableToken || typeof tableToken !== 'string') {
      return res.status(400).json({ message: 'Valid table QR token is required' });
    }

    const table = await Table.findOne({ qrToken: tableToken.trim() });
    if (!table || !verifyTableQrTokenFormat(table, tableToken)) {
      return res.status(404).json({ message: 'Invalid or expired table QR code. Please scan the QR placed on your table.' });
    }
    if (!table.isActive) {
      return res.status(403).json({ message: 'This table is currently inactive. Please ask our staff for assistance.' });
    }

    let freshTable = table;
    let activeSession = null;
    let sessionOrders = [];

    if (table.currentSession || table.status !== 'Available') {
      const reconciled = await reconcileTableSession(table._id, {
        preloadedTable: table,
        skipStraySweep: Boolean(table.currentSession),
        io: req.app.get('io'),
      });
      freshTable = reconciled.table || table;
      activeSession = reconciled.activeSession;
      sessionOrders = reconciled.sessionOrders;
    }

    return res.json({
      table: {
        id: freshTable._id,
        tableNumber: freshTable.tableNumber,
        displayName: freshTable.displayName,
        seatingCapacity: freshTable.seatingCapacity,
        status: freshTable.status,
      },
      activeSession,
      sessionOrders,
      welcomeMessage: 'Welcome to KaranDeep',
      tableMessage: `You are dining at Table ${String(freshTable.tableNumber).padStart(2, '0')}`,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to resolve table QR', error: err.message });
  }
});

// ADMIN: List all tables with active session & orders
router.get('/', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const rawTables = await Table.find().select('_id currentSession status').lean();
    const io = req.app.get('io');
    await Promise.all(
      rawTables
        .filter((t) => t.currentSession || t.status !== 'Available')
        .map((t) => reconcileTableSession(t._id, { io }))
    );

    const tables = await Table.find()
      .populate({
        path: 'currentSession',
        populate: { path: 'orders', options: { sort: { createdAt: -1 } } },
      })
      .sort({ tableNumber: 1 })
      .lean();

    const baseUrl = getFrontendBaseUrl(req);
    const enriched = tables.map((t) => ({
      ...t,
      dineInUrl: buildDineInUrl(t.qrToken, baseUrl),
    }));

    return res.json({ tables: enriched });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch tables', error: err.message });
  }
});

// ADMIN: Download printable PDF of all table QR codes
router.get('/qr-pdf/all', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const tables = await Table.find(filter).sort({ tableNumber: 1 }).lean();
    if (tables.length === 0) {
      return res.status(404).json({ message: 'No tables found to generate QR PDF' });
    }
    const settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
    const pdfBuffer = await generateTableQrPdf(tables, settings, getFrontendBaseUrl(req));

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="KaranDeep-Table-QR-Codes.pdf"');
    return res.send(pdfBuffer);
  } catch (err) {
    return res.status(500).json({ message: 'Failed to generate QR PDF', error: err.message });
  }
});

// ADMIN: Add new table
router.post('/', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const { tableNumber, displayName, seatingCapacity, isActive } = req.body;
    const num = Number(tableNumber);
    if (!Number.isInteger(num) || num < 1) {
      return res.status(400).json({ message: 'Valid positive table number is required' });
    }
    const existing = await Table.findOne({ tableNumber: num });
    if (existing) {
      return res.status(400).json({ message: `Table ${num} already exists` });
    }

    const creds = generateTableQrCredentials(num, 1);
    const baseUrl = getFrontendBaseUrl(req);

    const table = await Table.create({
      tableNumber: num,
      displayName: (displayName && String(displayName).trim()) || `Table ${String(num).padStart(2, '0')}`,
      seatingCapacity: Number(seatingCapacity) || 4,
      qrToken: creds.qrToken,
      qrSignature: creds.qrSignature,
      qrVersion: creds.qrVersion,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      status: 'Available',
    });

    return res.status(201).json({
      table: {
        ...table.toObject(),
        dineInUrl: buildDineInUrl(table.qrToken, baseUrl),
      },
    });
  } catch (err) {
    return res.status(400).json({ message: 'Failed to create table', error: err.message });
  }
});

// ADMIN: Update table details
router.patch('/:id', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const { displayName, seatingCapacity, isActive, status, tableNumber } = req.body;
    const table = await Table.findById(req.params.id);
    if (!table) return res.status(404).json({ message: 'Table not found' });

    if (tableNumber !== undefined && Number(tableNumber) !== table.tableNumber) {
      const nextNum = Number(tableNumber);
      const conflict = await Table.findOne({ tableNumber: nextNum, _id: { $ne: table._id } });
      if (conflict) return res.status(400).json({ message: `Table ${nextNum} already exists` });
      table.tableNumber = nextNum;
      // Regenerate QR signature when tableNumber changes so HMAC stays bound to tableNumber
      const nextVer = (table.qrVersion || 1) + 1;
      const creds = generateTableQrCredentials(nextNum, nextVer);
      table.qrToken = creds.qrToken;
      table.qrSignature = creds.qrSignature;
      table.qrVersion = creds.qrVersion;
    }

    if (displayName !== undefined) table.displayName = String(displayName).trim();
    if (seatingCapacity !== undefined) table.seatingCapacity = Number(seatingCapacity);
    if (isActive !== undefined) table.isActive = Boolean(isActive);
    if (status !== undefined) table.status = status;

    await table.save();
    const io = req.app.get('io');
    if (io) io.emit('table:updated', { tableId: table._id, tableNumber: table.tableNumber });

    return res.json({
      table: {
        ...table.toObject(),
        dineInUrl: buildDineInUrl(table.qrToken, getFrontendBaseUrl(req)),
      },
    });
  } catch (err) {
    return res.status(400).json({ message: 'Failed to update table', error: err.message });
  }
});

// ADMIN: Regenerate unique QR token for a table
router.post('/:id/regenerate-qr', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) return res.status(404).json({ message: 'Table not found' });

    const nextVersion = (table.qrVersion || 1) + 1;
    const creds = generateTableQrCredentials(table.tableNumber, nextVersion);
    const baseUrl = getFrontendBaseUrl(req);

    table.qrToken = creds.qrToken;
    table.qrSignature = creds.qrSignature;
    table.qrVersion = creds.qrVersion;
    await table.save();

    return res.json({
      table: {
        ...table.toObject(),
        dineInUrl: buildDineInUrl(table.qrToken, baseUrl),
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to regenerate QR', error: err.message });
  }
});

// ADMIN: Download single table QR PNG
router.get('/:id/qr-image', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const table = await Table.findById(req.params.id).lean();
    if (!table) return res.status(404).json({ message: 'Table not found' });
    const pngBuffer = await generateQrBuffer(table.qrToken, getFrontendBaseUrl(req));
    res.setHeader('Content-Type', 'image/png');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="KaranDeep-Table-${String(table.tableNumber).padStart(2, '0')}-QR.png"`
    );
    return res.send(pngBuffer);
  } catch (err) {
    return res.status(500).json({ message: 'Failed to generate QR image', error: err.message });
  }
});

// ADMIN: Table-wise order history
router.get('/:id/history', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const table = await Table.findById(req.params.id).lean();
    if (!table) return res.status(404).json({ message: 'Table not found' });

    const sessions = await DiningSession.find({ table: table._id })
      .populate('orders')
      .sort({ openedAt: -1 })
      .limit(30)
      .lean();

    return res.json({ table, sessions });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load table history', error: err.message });
  }
});

// ADMIN: Delete table
router.delete('/:id', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) return res.status(404).json({ message: 'Table not found' });
    if (table.currentSession) {
      return res.status(400).json({ message: 'Close active dining session before deleting this table' });
    }
    await Table.findByIdAndDelete(table._id);
    return res.json({ message: 'Table deleted' });
  } catch (err) {
    return res.status(400).json({ message: 'Failed to delete table', error: err.message });
  }
});

module.exports = router;
