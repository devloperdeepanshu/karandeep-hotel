const DiningSession = require('../models/DiningSession');
const Order = require('../models/Order');
const Table = require('../models/Table');
const WhatsAppLog = require('../models/WhatsAppLog');
const whatsappService = require('../services/whatsappService');

/**
 * Closes any stale open sessions on a table whose orders are all Completed/Cancelled.
 * Also ensures Table.currentSession & Table.status stay accurate with zero manual cleanup.
 */
async function closeStrayFinishedSessions(tableId, excludeSessionId = null) {
  const filter = {
    table: tableId,
    status: { $in: ['Active', 'Bill Requested'] },
  };
  if (excludeSessionId) {
    filter._id = { $ne: excludeSessionId };
  }
  const candidates = await DiningSession.find(filter);
  for (const s of candidates) {
    const sOrders = await Order.find({ diningSession: s._id }).select('status grandTotal').lean();
    const hasOpen = sOrders.some((o) => !['Completed', 'Cancelled'].includes(o.status));
    if (!hasOpen) {
      s.status = 'Closed';
      s.closedAt = s.closedAt || new Date();
      await s.save();
    }
  }
}

async function reconcileTableSession(
  tableId,
  { triggerWhatsAppOnComplete = false, skipStraySweep = false, preloadedTable = null, io = null } = {}
) {
  const table = preloadedTable || (await Table.findById(tableId));
  if (!table) {
    return { table: null, activeSession: null, sessionOrders: [], tableCleared: false };
  }

  let tableCleared = false;

  if (table.currentSession) {
    const [session, sessionOrders] = await Promise.all([
      DiningSession.findById(table.currentSession),
      Order.find({ diningSession: table.currentSession, table: table._id }).sort({ createdAt: -1 }),
    ]);
    if (!session || session.status === 'Closed') {
      table.status = 'Available';
      table.currentSession = null;
      await Promise.all([
        table.save(),
        skipStraySweep ? Promise.resolve() : closeStrayFinishedSessions(table._id),
      ]);
      tableCleared = true;
    } else {

      const billableOrders = sessionOrders.filter((o) => o.status !== 'Cancelled');
      const nextTotal = Math.round(
        billableOrders.reduce((sum, o) => sum + o.grandTotal, 0) * 100
      ) / 100;
      const sessionChanged = session.totalAmount !== nextTotal;
      session.totalAmount = nextTotal;

      const openOrders = sessionOrders.filter(
        (o) => !['Completed', 'Cancelled'].includes(o.status)
      );

      if (sessionOrders.length > 0 && openOrders.length === 0) {
        session.status = 'Closed';
        session.closedAt = session.closedAt || new Date();
        table.status = 'Available';
        table.currentSession = null;
        await Promise.all([
          session.save(),
          table.save(),
          closeStrayFinishedSessions(table._id),
        ]);
        tableCleared = true;

        const allPaid = billableOrders.length > 0 && billableOrders.every((o) => o.paymentStatus === 'PAID');
        if (triggerWhatsAppOnComplete && allPaid) {
          const billOrderNums = billableOrders.map((o) => o.orderNumber);
          const alreadySentBill = await WhatsAppLog.exists({
            status: 'SENT',
            $or: [
              { sessionCode: session.sessionCode, eventType: 'SESSION_BILL' },
              { orderNumber: { $in: billOrderNums }, eventType: 'ORDER_BILL' },
            ],
          });
          if (!alreadySentBill) {
            whatsappService.sendSessionBill(session, billableOrders).catch((e) => {
              console.error('[WhatsApp Auto-Complete-Session-Bill Error]', e.message);
            });
          }
        }

        if (io) {
          io.to('admin').emit('table:updated', {
            tableId: table._id,
            tableNumber: table.tableNumber,
            status: 'Available',
          });
          io.to(`table:${table._id}`).emit('session:closed', {
            tableNumber: table.tableNumber,
          });
        }

        return { table, activeSession: null, sessionOrders: [], tableCleared };
      }

      let nextTableStatus = 'Occupied';
      if (openOrders.some((o) => o.status === 'Preparing')) {
        nextTableStatus = 'Order Preparing';
      } else if (openOrders.some((o) => ['New Order', 'Accepted'].includes(o.status))) {
        nextTableStatus = 'Order Pending';
      } else if (session.status === 'Bill Requested') {
        nextTableStatus = 'Bill Requested';
      }

      const savePromises = [];
      if (sessionChanged) savePromises.push(session.save());
      if (table.status !== nextTableStatus) {
        table.status = nextTableStatus;
        savePromises.push(table.save());
      }
      if (!skipStraySweep) {
        savePromises.push(closeStrayFinishedSessions(table._id, session._id));
      }
      if (savePromises.length > 0) {
        await Promise.all(savePromises);
      }

      return {
        table,
        activeSession: session.toObject(),
        sessionOrders: sessionOrders.map((o) => o.toObject()),
        tableCleared: false,
      };
    }
  } else {
    await Promise.all([
      skipStraySweep ? Promise.resolve() : closeStrayFinishedSessions(table._id),
      table.status !== 'Available' ? (() => { table.status = 'Available'; return table.save(); })() : Promise.resolve(),
    ]);
  }

  if (io && tableCleared) {
    io.to('admin').emit('table:updated', {
      tableId: table._id,
      tableNumber: table.tableNumber,
      status: 'Available',
    });
    io.to(`table:${table._id}`).emit('session:closed', {
      tableNumber: table.tableNumber,
    });
  }

  return { table, activeSession: null, sessionOrders: [], tableCleared };
}

module.exports = {
  reconcileTableSession,
  closeStrayFinishedSessions,
};
