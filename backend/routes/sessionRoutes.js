const express = require('express');
const DiningSession = require('../models/DiningSession');
const Table = require('../models/Table');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const WhatsAppLog = require('../models/WhatsAppLog');
const { requireAdminAuth, requireRoles } = require('../middleware/auth');
const { verifyTableQrTokenFormat } = require('../utils/qrToken');
const whatsappService = require('../services/whatsappService');

const router = express.Router();

// ADMIN: List dining sessions
router.get('/', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const sessions = await DiningSession.find(filter)
      .populate('orders')
      .populate('table')
      .sort({ openedAt: -1 })
      .limit(100)
      .lean();
    return res.json({ sessions });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch dining sessions', error: err.message });
  }
});

// PUBLIC (via QR token): Guest requests bill for their table
router.post('/request-bill', async (req, res) => {
  try {
    const { tableToken } = req.body;
    const table = await Table.findOne({ qrToken: String(tableToken || '').trim() });
    if (!table || !verifyTableQrTokenFormat(table, tableToken)) {
      return res.status(403).json({ message: 'Invalid table QR token' });
    }
    if (!table.currentSession) {
      return res.status(400).json({ message: 'No active dining session on this table' });
    }
    const session = await DiningSession.findByIdAndUpdate(
      table.currentSession,
      { status: 'Bill Requested' },
      { new: true }
    );
    table.status = 'Bill Requested';
    await table.save();

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('table:updated', {
        tableId: table._id,
        tableNumber: table.tableNumber,
        status: 'Bill Requested',
      });
    }
    return res.json({ session, message: 'Bill requested. Our staff will be right with you.' });
  } catch (err) {
    return res.status(500).json({ message: 'Could not request bill', error: err.message });
  }
});

// ADMIN: Close dining session after payment & reset table to Available
router.post('/:id/close', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const { paymentMethod = 'CASH', transactionRef = '', notes = '', markPaid = true } = req.body;
    const session = await DiningSession.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Dining session not found' });
    if (session.status === 'Closed') {
      return res.status(400).json({ message: 'Dining session is already closed' });
    }

    const sessionOrders = await Order.find({ diningSession: session._id });
    const billableOrders = sessionOrders.filter((o) => o.status !== 'Cancelled');
    const totalDue = billableOrders.reduce((sum, o) => sum + o.grandTotal, 0);
    session.totalAmount = Math.round(totalDue * 100) / 100;

    if (markPaid) {
      const unpaidOrders = billableOrders.filter((o) => o.paymentStatus !== 'PAID');
      const remainingAmount = Math.max(0, Math.round((session.totalAmount - session.paidAmount) * 100) / 100);

      if (remainingAmount > 0) {
        await Payment.create({
          diningSession: session._id,
          amount: remainingAmount,
          method: paymentMethod,
          status: 'VERIFIED',
          transactionRef: String(transactionRef || '').trim(),
          verifiedByAdmin: req.admin._id,
          notes: notes || `Session ${session.sessionCode} settled`,
          paidAt: new Date(),
        });
      }

      for (const ord of unpaidOrders) {
        ord.paymentMethod = paymentMethod;
        ord.paymentStatus = 'PAID';
        if (transactionRef) ord.paymentReference = String(transactionRef).trim();
        if (!['Completed', 'Cancelled'].includes(ord.status)) {
          ord.status = 'Completed';
          ord.statusHistory.push({
            status: 'Completed',
            changedAt: new Date(),
            note: 'Completed on table session settlement',
          });
        }
        await ord.save();
      }

      // Also complete any remaining open paid orders
      for (const ord of billableOrders) {
        if (!['Completed', 'Cancelled'].includes(ord.status)) {
          ord.status = 'Completed';
          ord.statusHistory.push({
            status: 'Completed',
            changedAt: new Date(),
            note: 'Completed on table session close',
          });
          await ord.save();
        }
      }

      session.paidAmount = session.totalAmount;
      session.paymentStatus = 'PAID';
    }

    session.status = 'Closed';
    session.closedAt = new Date();
    await session.save();

    const table = await Table.findById(session.table);
    if (table) {
      table.status = 'Available';
      table.currentSession = null;
      await table.save();
    }

    const io = req.app.get('io');
    if (io && table) {
      io.to('admin').emit('table:updated', {
        tableId: table._id,
        tableNumber: table.tableNumber,
        status: 'Available',
      });
      io.to(`table:${table._id}`).emit('session:closed', { tableNumber: table.tableNumber });
    }

    // Automatically send consolidated table final bill on WhatsApp if not already sent
    if (markPaid) {
      const alreadySentBill = await WhatsAppLog.exists({
        sessionCode: session.sessionCode,
        eventType: 'SESSION_BILL',
        status: 'SENT',
      });
      if (!alreadySentBill) {
        whatsappService.sendSessionBill(session, billableOrders).catch((e) => {
          console.error('[WhatsApp Auto-Session-Bill Error]', e.message);
        });
      }
    }

    return res.json({ session, table, orders: billableOrders });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to close dining session', error: err.message });
  }
});

module.exports = router;
