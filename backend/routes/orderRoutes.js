const express = require('express');
const crypto = require('crypto');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const Offer = require('../models/Offer');
const Table = require('../models/Table');
const DiningSession = require('../models/DiningSession');
const Customer = require('../models/Customer');
const Payment = require('../models/Payment');
const WhatsAppLog = require('../models/WhatsAppLog');
const RestaurantSettings = require('../models/RestaurantSettings');
const { requireAdminAuth } = require('../middleware/auth');
const { orderLimiter } = require('../middleware/rateLimit');
const { normalizePhone, isValidIndianPhone } = require('../middleware/validate');
const { verifyTableQrTokenFormat } = require('../utils/qrToken');
const { generateInvoicePdf } = require('../utils/pdfGenerator');
const whatsappService = require('../services/whatsappService');

const router = express.Router();

function generateOrderNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  const seq = String(now.getTime()).slice(-4);
  return `KD-${y}${m}${d}-${seq}${rand}`;
}

function generateSessionCode(tableNumber) {
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SESS-T${String(tableNumber).padStart(2, '0')}-${Date.now().toString().slice(-5)}${rand}`;
}

// PUBLIC: Place Order (Home Delivery or Dine-in via verified tableToken)
router.post('/', orderLimiter, async (req, res) => {
  try {
    const {
      orderType,
      tableToken,
      customerInfo = {},
      items,
      paymentMethod = 'CASH',
      paymentVerification = null,
      discountCode = '',
      specialInstructions = '',
      idempotencyKey,
    } = req.body;

    // Duplicate order submission protection
    if (idempotencyKey) {
      const existingOrder = await Order.findOne({ idempotencyKey: String(idempotencyKey) });
      if (existingOrder) {
        return res.status(200).json({ order: existingOrder, deduplicated: true });
      }
    }

    if (!['HOME_DELIVERY', 'DINE_IN'].includes(orderType)) {
      return res.status(400).json({ message: 'Valid orderType (HOME_DELIVERY or DINE_IN) is required' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty' });
    }

    const settings =
      (await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean()) ||
      (await RestaurantSettings.create({ singletonKey: 'PRIMARY' }));

    // Validate ordering mode specifics
    let tableDoc = null;
    let sessionDoc = null;

    if (orderType === 'DINE_IN') {
      if (!tableToken || typeof tableToken !== 'string') {
        return res.status(400).json({ message: 'Table QR verification token is required for dine-in orders' });
      }
      tableDoc = await Table.findOne({ qrToken: tableToken.trim() });
      if (!tableDoc || !verifyTableQrTokenFormat(tableDoc, tableToken)) {
        return res.status(403).json({ message: 'Invalid table QR token. Please re-scan the QR code on your table.' });
      }
      if (!tableDoc.isActive) {
        return res.status(403).json({ message: 'This table is currently inactive. Please contact staff.' });
      }

      // Find or create active DiningSession strictly bound to THIS table
      if (tableDoc.currentSession) {
        sessionDoc = await DiningSession.findOne({
          _id: tableDoc.currentSession,
          table: tableDoc._id,
          status: { $in: ['Active', 'Bill Requested'] },
        });
      }
      if (!sessionDoc) {
        sessionDoc = await DiningSession.findOne({
          table: tableDoc._id,
          status: { $in: ['Active', 'Bill Requested'] },
        });
      }
      if (!sessionDoc) {
        sessionDoc = await DiningSession.create({
          sessionCode: generateSessionCode(tableDoc.tableNumber),
          table: tableDoc._id,
          tableNumber: tableDoc.tableNumber,
          status: 'Active',
        });
      }
    } else {
      // HOME_DELIVERY validation
      const cleanName = String(customerInfo.name || '').trim();
      const cleanPhone = normalizePhone(customerInfo.phone);
      const cleanAddress = String(customerInfo.address || '').trim();
      if (!cleanName) {
        return res.status(400).json({ message: 'Customer name is required for home delivery' });
      }
      if (!isValidIndianPhone(cleanPhone)) {
        return res.status(400).json({ message: 'Valid 10-digit mobile number is required' });
      }
      if (cleanAddress.length < 6) {
        return res.status(400).json({ message: 'Complete delivery address is required' });
      }
    }

    // Build authoritative server-side line items (never trust client price!)
    const orderItems = [];
    let subtotal = 0;

    for (const entry of items) {
      const qty = Number(entry.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
        return res.status(400).json({ message: 'Invalid item quantity' });
      }

      if (entry.offerId) {
        const offer = await Offer.findById(entry.offerId).lean();
        if (!offer || !offer.isActive || !offer.isOrderableItem || offer.price == null) {
          return res.status(400).json({ message: 'Selected special offer is unavailable' });
        }
        const unitPrice = Number(offer.price);
        const lineTotal = unitPrice * qty;
        subtotal += lineTotal;
        orderItems.push({
          offer: offer._id,
          nameSnapshot: offer.title,
          categorySnapshot: 'Special Thali & Offers',
          variantLabel: entry.variantLabel ? String(entry.variantLabel).trim() : '',
          priceSnapshot: unitPrice,
          quantity: qty,
          lineTotal,
          cookingInstructions: String(entry.cookingInstructions || '').trim(),
        });
      } else if (entry.menuItemId) {
        const menuItem = await MenuItem.findById(entry.menuItemId).lean();
        if (!menuItem) {
          return res.status(404).json({ message: 'Menu item not found' });
        }
        if (!menuItem.isAvailable) {
          return res.status(400).json({ message: `${menuItem.name} is currently unavailable` });
        }

        let unitPrice = Number(menuItem.price);
        let chosenVariant = '';
        if (entry.variantLabel && Array.isArray(menuItem.variants) && menuItem.variants.length > 0) {
          const matchedVariant = menuItem.variants.find(
            (v) => v.label.toLowerCase() === String(entry.variantLabel).trim().toLowerCase()
          );
          if (!matchedVariant) {
            return res.status(400).json({ message: `Invalid option "${entry.variantLabel}" for ${menuItem.name}` });
          }
          unitPrice = Number(matchedVariant.price);
          chosenVariant = matchedVariant.label;
        } else if (Array.isArray(menuItem.variants) && menuItem.variants.length > 0 && !entry.variantLabel) {
          unitPrice = Number(menuItem.variants[0].price);
          chosenVariant = menuItem.variants[0].label;
        }

        const lineTotal = unitPrice * qty;
        subtotal += lineTotal;
        orderItems.push({
          menuItem: menuItem._id,
          nameSnapshot: menuItem.name,
          categorySnapshot: menuItem.categoryName,
          variantLabel: chosenVariant,
          priceSnapshot: unitPrice,
          quantity: qty,
          lineTotal,
          cookingInstructions: String(entry.cookingInstructions || '').trim(),
        });
      } else {
        return res.status(400).json({ message: 'Each cart item must reference a menu item or offer' });
      }
    }

    if (orderType === 'HOME_DELIVERY' && settings.minDeliveryOrder > 0 && subtotal < settings.minDeliveryOrder) {
      return res.status(400).json({
        message: `Minimum order value for home delivery is ₹${settings.minDeliveryOrder}`,
      });
    }

    // Discount lookup if promo code supplied
    let discountAmount = 0;
    let appliedCode = '';
    if (discountCode && String(discountCode).trim()) {
      const code = String(discountCode).trim().toUpperCase();
      const promo = await Offer.findOne({ code, isActive: true, offerType: 'DISCOUNT' }).lean();
      if (promo && subtotal >= (promo.minOrderAmount || 0)) {
        if (promo.discountType === 'PERCENT') {
          discountAmount = Math.round((subtotal * promo.discountValue) / 100);
        } else if (promo.discountType === 'FLAT') {
          discountAmount = Math.min(subtotal, promo.discountValue);
        }
        appliedCode = code;
      }
    }

    // Delivery fee rule (Free Home Delivery on min order ₹500 by default)
    let deliveryCharge = 0;
    if (orderType === 'HOME_DELIVERY') {
      const threshold = Number(settings.freeDeliveryThreshold ?? 500);
      const fee = Number(settings.deliveryCharge ?? 40);
      deliveryCharge = subtotal >= threshold ? 0 : fee;
    }

    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const taxRate = settings.gstEnabled ? Number(settings.gstPercentage ?? 5) : 0;
    const taxAmount = Math.round(((taxableAmount * taxRate) / 100) * 100) / 100;
    const grandTotal = Math.round((taxableAmount + deliveryCharge + taxAmount) * 100) / 100;

    // Payment method & verified status rule
    let finalPaymentMethod = paymentMethod;
    let finalPaymentStatus = 'PENDING';
    let paymentRef = '';

    if (finalPaymentMethod === 'ONLINE') {
      const razorpaySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!razorpaySecret || !process.env.RAZORPAY_KEY_ID) {
        return res.status(400).json({
          message:
            'Online payment gateway is not configured on this server (missing RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET). Please choose Cash or UPI on delivery / counter.',
        });
      }
      if (
        !paymentVerification ||
        !paymentVerification.razorpay_order_id ||
        !paymentVerification.razorpay_payment_id ||
        !paymentVerification.razorpay_signature
      ) {
        return res.status(400).json({ message: 'Verified online payment signature is required' });
      }
      const expectedSig = crypto
        .createHmac('sha256', razorpaySecret)
        .update(`${paymentVerification.razorpay_order_id}|${paymentVerification.razorpay_payment_id}`)
        .digest('hex');
      if (expectedSig !== paymentVerification.razorpay_signature) {
        return res.status(400).json({ message: 'Online payment verification failed' });
      }
      finalPaymentStatus = 'PAID';
      paymentRef = paymentVerification.razorpay_payment_id;
    }

    // Customer upsert (always for Home Delivery; optional for Dine-In if phone provided)
    let customerDoc = null;
    const cleanPhone = normalizePhone(customerInfo.phone);
    if (cleanPhone && isValidIndianPhone(cleanPhone)) {
      const cleanName = String(customerInfo.name || '').trim() || 'KaranDeep Guest';
      const cleanAddress = String(customerInfo.address || '').trim();
      customerDoc = await Customer.findOne({ phone: cleanPhone });
      if (!customerDoc) {
        customerDoc = await Customer.create({
          name: cleanName,
          phone: cleanPhone,
          addresses: cleanAddress ? [cleanAddress] : [],
          totalOrders: 1,
          totalSpent: grandTotal,
          lastOrderAt: new Date(),
        });
      } else {
        customerDoc.name = cleanName || customerDoc.name;
        if (cleanAddress && !customerDoc.addresses.includes(cleanAddress)) {
          customerDoc.addresses.unshift(cleanAddress);
          customerDoc.addresses = customerDoc.addresses.slice(0, 5);
        }
        customerDoc.totalOrders += 1;
        customerDoc.totalSpent = Math.round((customerDoc.totalSpent + grandTotal) * 100) / 100;
        customerDoc.lastOrderAt = new Date();
        await customerDoc.save();
      }
    }

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      orderType,
      table: tableDoc ? tableDoc._id : null,
      tableNumber: tableDoc ? tableDoc.tableNumber : null,
      diningSession: sessionDoc ? sessionDoc._id : null,
      customer: customerDoc ? customerDoc._id : null,
      customerInfo: {
        name: String(customerInfo.name || (orderType === 'DINE_IN' ? `Table ${tableDoc.tableNumber} Guest` : 'Guest')).trim(),
        phone: cleanPhone || '',
        address: orderType === 'HOME_DELIVERY' ? String(customerInfo.address || '').trim() : '',
        landmark: orderType === 'HOME_DELIVERY' ? String(customerInfo.landmark || '').trim() : '',
        deliveryInstructions: orderType === 'HOME_DELIVERY' ? String(customerInfo.deliveryInstructions || '').trim() : '',
      },
      items: orderItems,
      subtotal,
      discountAmount,
      discountCode: appliedCode,
      deliveryCharge,
      taxRate,
      taxAmount,
      grandTotal,
      paymentMethod: finalPaymentMethod,
      paymentStatus: finalPaymentStatus,
      paymentReference: paymentRef,
      status: 'New Order',
      statusHistory: [{ status: 'New Order', changedAt: new Date(), note: 'Order placed by customer' }],
      specialInstructions: String(specialInstructions || '').trim(),
      idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
    });

    if (finalPaymentStatus === 'PAID') {
      await Payment.create({
        order: order._id,
        diningSession: sessionDoc ? sessionDoc._id : null,
        amount: grandTotal,
        method: 'ONLINE',
        status: 'VERIFIED',
        transactionRef: paymentRef,
        paidAt: new Date(),
      });
    }

    if (sessionDoc && tableDoc) {
      sessionDoc.orders.push(order._id);
      sessionDoc.totalAmount = Math.round((sessionDoc.totalAmount + grandTotal) * 100) / 100;
      if (finalPaymentStatus === 'PAID') {
        sessionDoc.paidAmount = Math.round((sessionDoc.paidAmount + grandTotal) * 100) / 100;
      }
      await sessionDoc.save();

      tableDoc.currentSession = sessionDoc._id;
      if (['Available', 'Occupied'].includes(tableDoc.status)) {
        tableDoc.status = 'Order Pending';
      }
      await tableDoc.save();
    }

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('order:new', order);
      if (tableDoc) {
        io.to('admin').emit('table:updated', {
          tableId: tableDoc._id,
          tableNumber: tableDoc.tableNumber,
          status: tableDoc.status,
        });
        io.to(`table:${tableDoc._id}`).emit('session:updated', {
          tableNumber: tableDoc.tableNumber,
          order,
        });
      }
    }

    // Automatically dispatch WhatsApp order confirmation with Order ID (free Baileys bridge)
    whatsappService.sendOrderConfirmation(order).catch((e) => {
      console.error('[WhatsApp Auto-Order Error]', e.message);
    });

    return res.status(201).json({ order });
  } catch (err) {
    return res.status(500).json({ message: 'Could not place order', error: err.message });
  }
});

// PUBLIC: Track order by orderNumber
router.get('/track/:orderNumber', async (req, res) => {
  try {
    const order = await Order.findOne({ orderNumber: String(req.params.orderNumber).trim().toUpperCase() }).lean();
    if (!order) {
      return res.status(404).json({ message: 'Order not found. Please check your Order ID.' });
    }
    return res.json({ order });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to track order', error: err.message });
  }
});

// PUBLIC/ADMIN: Download GST Invoice PDF by orderNumber or _id
router.get('/:identifier/invoice-pdf', async (req, res) => {
  try {
    const id = String(req.params.identifier).trim();
    let order = await Order.findOne({ orderNumber: id.toUpperCase() }).lean();
    if (!order && /^[0-9a-fA-F]{24}$/.test(id)) {
      order = await Order.findById(id).lean();
    }
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    const settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
    const pdfBuffer = await generateInvoicePdf(order, settings);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Invoice-${order.orderNumber}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    return res.status(500).json({ message: 'Failed to generate invoice PDF', error: err.message });
  }
});

// ADMIN: List orders with rich filtering
router.get('/', requireAdminAuth, async (req, res) => {
  try {
    const { status, orderType, tableNumber, search, from, to, limit = 150 } = req.query;
    const filter = {};
    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (orderType && orderType !== 'ALL') {
      filter.orderType = orderType;
    }
    if (tableNumber) {
      filter.tableNumber = Number(tableNumber);
    }
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { orderNumber: regex },
        { 'customerInfo.name': regex },
        { 'customerInfo.phone': regex },
      ];
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(500, Number(limit) || 150))
      .lean();

    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load orders', error: err.message });
  }
});

// ADMIN: One-click status update with real-time broadcast
router.patch('/:id/status', requireAdminAuth, async (req, res) => {
  try {
    const { status, note = '' } = req.body;
    const allowed = [
      'New Order',
      'Accepted',
      'Preparing',
      'Ready',
      'Out for Delivery',
      'Completed',
      'Cancelled',
    ];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.orderType === 'DINE_IN' && status === 'Out for Delivery') {
      return res.status(400).json({ message: 'Dine-in orders cannot be marked Out for Delivery' });
    }

    const prevStatus = order.status;
    order.status = status;
    order.statusHistory.push({
      status,
      changedAt: new Date(),
      note: note || `Updated by ${req.admin.name}`,
    });
    await order.save();

    // Sync dining session, auto-send WhatsApp bill on completion, and clear table when done
    let tableCleared = false;
    let clearedTableNumber = null;

    if (order.diningSession && order.table) {
      const session = await DiningSession.findById(order.diningSession);
      if (session) {
        const sessionOrders = await Order.find({ diningSession: session._id });
        const billableOrders = sessionOrders.filter((o) => o.status !== 'Cancelled');
        const activeTotal = billableOrders.reduce((sum, o) => sum + o.grandTotal, 0);
        session.totalAmount = Math.round(activeTotal * 100) / 100;

        const openOrders = sessionOrders.filter(
          (o) => !['Completed', 'Cancelled'].includes(o.status)
        );
        const table = await Table.findById(order.table);

        if (openOrders.length === 0) {
          if (session.status !== 'Closed') {
            session.status = 'Closed';
            session.closedAt = session.closedAt || new Date();
          }
          await session.save();

          if (
            table &&
            table.currentSession &&
            table.currentSession.toString() === session._id.toString()
          ) {
            table.status = 'Available';
            table.currentSession = null;
            await table.save();
            tableCleared = true;
            clearedTableNumber = table.tableNumber;
          }

          if (status === 'Completed' && prevStatus !== 'Completed' && billableOrders.length > 0) {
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
        } else {
          await session.save();
          if (
            table &&
            table.currentSession &&
            table.currentSession.toString() === session._id.toString()
          ) {
            if (openOrders.some((o) => o.status === 'Preparing')) {
              table.status = 'Order Preparing';
            } else if (openOrders.some((o) => ['New Order', 'Accepted'].includes(o.status))) {
              table.status = 'Order Pending';
            } else if (session.status === 'Bill Requested') {
              table.status = 'Bill Requested';
            } else {
              table.status = 'Occupied';
            }
            await table.save();
          }
        }
      }
    } else if (status === 'Completed' && prevStatus !== 'Completed') {
      const alreadySentBill = await WhatsAppLog.exists({
        orderNumber: order.orderNumber,
        eventType: 'ORDER_BILL',
        status: 'SENT',
      });
      if (!alreadySentBill) {
        whatsappService.sendOrderBill(order).catch((e) => {
          console.error('[WhatsApp Auto-Complete-Bill Error]', e.message);
        });
      }
    }

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('order:updated', order);
      io.to(`order:${order.orderNumber}`).emit('order:updated', order);
      if (order.table) {
        io.to(`table:${order.table}`).emit('order:updated', order);
        if (tableCleared) {
          io.to('admin').emit('table:updated', {
            tableId: order.table,
            tableNumber: clearedTableNumber,
            status: 'Available',
          });
          io.to(`table:${order.table}`).emit('session:closed', {
            tableNumber: clearedTableNumber,
          });
        } else {
          io.to('admin').emit('table:updated', {
            tableId: order.table,
            tableNumber: order.tableNumber,
          });
        }
      }
    }

    return res.json({ order, previousStatus: prevStatus, tableCleared });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to update order status', error: err.message });
  }
});

// ADMIN / STAFF: Remove an item or adjust item quantity inside an active order
router.patch('/:id/items', requireAdminAuth, async (req, res) => {
  try {
    const { removeIndex, itemIndex, quantity } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (['Completed', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({ message: `Cannot edit items on a ${order.status} order` });
    }

    let changeNote = '';
    const nextItems = order.items.map((it) => (it.toObject ? it.toObject() : { ...it }));

    if (removeIndex !== undefined && removeIndex !== null) {
      const idx = Number(removeIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= nextItems.length) {
        return res.status(400).json({ message: 'Invalid item index' });
      }
      if (nextItems.length <= 1) {
        return res.status(400).json({
          message: 'Cannot remove the last remaining item. Cancel the order instead.',
        });
      }
      const removed = nextItems.splice(idx, 1)[0];
      changeNote = `Removed "${removed.nameSnapshot}" by ${req.admin.name}`;
    } else if (itemIndex !== undefined && quantity !== undefined) {
      const idx = Number(itemIndex);
      const nextQty = Number(quantity);
      if (!Number.isInteger(idx) || idx < 0 || idx >= nextItems.length) {
        return res.status(400).json({ message: 'Invalid item index' });
      }
      if (!Number.isInteger(nextQty) || nextQty < 0) {
        return res.status(400).json({ message: 'Invalid quantity' });
      }
      if (nextQty === 0) {
        if (nextItems.length <= 1) {
          return res.status(400).json({
            message: 'Cannot remove the last remaining item. Cancel the order instead.',
          });
        }
        const removed = nextItems.splice(idx, 1)[0];
        changeNote = `Removed "${removed.nameSnapshot}" by ${req.admin.name}`;
      } else {
        const target = nextItems[idx];
        const prevQty = target.quantity;
        target.quantity = nextQty;
        target.lineTotal = Math.round(target.priceSnapshot * nextQty * 100) / 100;
        changeNote = `Updated "${target.nameSnapshot}" qty ${prevQty} -> ${nextQty} by ${req.admin.name}`;
      }
    } else {
      return res.status(400).json({ message: 'Provide removeIndex or itemIndex with quantity' });
    }

    const subtotal =
      Math.round(nextItems.reduce((sum, it) => sum + Number(it.lineTotal || 0), 0) * 100) / 100;

    let deliveryCharge = 0;
    if (order.orderType === 'HOME_DELIVERY') {
      const settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
      const threshold = Number(settings?.freeDeliveryThreshold ?? 500);
      const fee = Number(settings?.deliveryCharge ?? 40);
      deliveryCharge = subtotal >= threshold ? 0 : fee;
    }

    const discountAmount = Math.min(subtotal, Number(order.discountAmount || 0));
    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const taxRate = Number(order.taxRate || 0);
    const taxAmount = Math.round(((taxableAmount * taxRate) / 100) * 100) / 100;
    const grandTotal = Math.round((taxableAmount + deliveryCharge + taxAmount) * 100) / 100;

    order.items = nextItems;
    order.subtotal = subtotal;
    order.discountAmount = discountAmount;
    order.deliveryCharge = deliveryCharge;
    order.taxAmount = taxAmount;
    order.grandTotal = grandTotal;
    order.statusHistory.push({
      status: order.status,
      changedAt: new Date(),
      note: changeNote,
    });
    await order.save();

    // Sync active DiningSession total if dine-in
    if (order.diningSession) {
      const session = await DiningSession.findById(order.diningSession);
      if (session) {
        const sessionOrders = await Order.find({ diningSession: session._id });
        const activeTotal = sessionOrders
          .filter((o) => o.status !== 'Cancelled')
          .reduce((sum, o) => sum + o.grandTotal, 0);
        session.totalAmount = Math.round(activeTotal * 100) / 100;
        session.paymentStatus =
          session.paidAmount >= session.totalAmount && session.totalAmount > 0
            ? 'PAID'
            : session.paidAmount > 0
            ? 'PARTIAL'
            : 'PENDING';
        await session.save();
      }
    }

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('order:updated', order);
      io.to(`order:${order.orderNumber}`).emit('order:updated', order);
      if (order.table) {
        io.to(`table:${order.table}`).emit('order:updated', order);
        io.to('admin').emit('table:updated', { tableId: order.table, tableNumber: order.tableNumber });
      }
    }

    return res.json({ order });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to update order items', error: err.message });
  }
});

// ADMIN: Record Payment for an order (Cash, UPI, Card, Verified Online)
router.post('/:id/payment', requireAdminAuth, async (req, res) => {
  try {
    const { method = 'CASH', transactionRef = '', notes = '', amount } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const paidAmt = amount !== undefined ? Number(amount) : order.grandTotal;
    if (paidAmt <= 0) return res.status(400).json({ message: 'Payment amount must be positive' });

    const payment = await Payment.create({
      order: order._id,
      diningSession: order.diningSession || null,
      amount: paidAmt,
      method,
      status: 'VERIFIED',
      transactionRef: String(transactionRef || '').trim(),
      verifiedByAdmin: req.admin._id,
      notes: String(notes || '').trim(),
      paidAt: new Date(),
    });

    order.paymentMethod = method;
    order.paymentStatus = 'PAID';
    if (transactionRef) order.paymentReference = String(transactionRef).trim();
    await order.save();

    if (order.diningSession) {
      const session = await DiningSession.findById(order.diningSession);
      if (session) {
        const verifiedPayments = await Payment.find({ diningSession: session._id, status: 'VERIFIED' });
        const totalPaid = verifiedPayments.reduce((s, p) => s + p.amount, 0);
        session.paidAmount = Math.round(totalPaid * 100) / 100;
        session.paymentStatus =
          session.paidAmount >= session.totalAmount ? 'PAID' : session.paidAmount > 0 ? 'PARTIAL' : 'PENDING';
        await session.save();
      }
    }

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('order:updated', order);
      io.to(`order:${order.orderNumber}`).emit('order:updated', order);
    }

    // Automatically send itemized bill receipt to customer's WhatsApp if not already sent on completion
    const alreadySentBill = await WhatsAppLog.exists({
      orderNumber: order.orderNumber,
      status: 'SENT',
      eventType: { $in: ['ORDER_BILL', 'SESSION_BILL'] },
    });
    if (!alreadySentBill) {
      whatsappService.sendOrderBill(order).catch((e) => {
        console.error('[WhatsApp Auto-Bill Error]', e.message);
      });
    }

    return res.json({ order, payment });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to record payment', error: err.message });
  }
});

module.exports = router;
