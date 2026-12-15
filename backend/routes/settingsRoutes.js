const express = require('express');
const RestaurantSettings = require('../models/RestaurantSettings');
const Order = require('../models/Order');
const DiningSession = require('../models/DiningSession');
const Payment = require('../models/Payment');
const Customer = require('../models/Customer');
const WhatsAppLog = require('../models/WhatsAppLog');
const Review = require('../models/Review');
const Table = require('../models/Table');
const { requireAdminAuth, requireRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/public', async (_req, res) => {
  try {
    let settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
    if (!settings) {
      settings = await RestaurantSettings.create({ singletonKey: 'PRIMARY' });
    }
    return res.json({
      settings: {
        restaurantName: settings.restaurantName,
        tagline: settings.tagline,
        address: settings.address,
        phones: settings.phones,
        openingHours: settings.openingHours,
        currency: settings.currency,
        currencySymbol: settings.currencySymbol,
        minDeliveryOrder: settings.minDeliveryOrder,
        freeDeliveryThreshold: settings.freeDeliveryThreshold,
        deliveryCharge: settings.deliveryCharge,
        gstEnabled: settings.gstEnabled,
        gstPercentage: settings.gstPercentage,
        upiId: settings.upiId,
        paymentMethods: settings.paymentMethods,
        whatsappAutoOrderEnabled: settings.whatsappAutoOrderEnabled,
        whatsappAutoBillEnabled: settings.whatsappAutoBillEnabled,
        socialLinks: settings.socialLinks,
        onlineGatewayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load settings', error: err.message });
  }
});

router.get('/', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (_req, res) => {
  try {
    let settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
    if (!settings) {
      settings = await RestaurantSettings.create({ singletonKey: 'PRIMARY' });
    }
    return res.json({
      settings,
      integrations: {
        razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        smsConfigured: Boolean(process.env.SMS_PROVIDER_API_KEY),
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch admin settings', error: err.message });
  }
});

router.put('/', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const payload = { ...req.body };
    delete payload.singletonKey;
    delete payload._id;

    const settings = await RestaurantSettings.findOneAndUpdate(
      { singletonKey: 'PRIMARY' },
      { $set: payload },
      { new: true, upsert: true, runValidators: true }
    );

    const io = req.app.get('io');
    if (io) io.emit('settings:updated', settings);

    return res.json({ settings });
  } catch (err) {
    return res.status(400).json({ message: 'Failed to save settings', error: err.message });
  }
});

// OWNER ONLY: Fresh start — clear past orders/sessions/logs (and optionally trim to Table 01)
router.post('/fresh-start', requireAdminAuth, requireRoles('OWNER'), async (req, res) => {
  try {
    if (req.body?.confirm !== 'FRESH_START') {
      return res.status(400).json({ message: 'Confirmation keyword FRESH_START is required' });
    }
    const keepSingleTable = Boolean(req.body?.keepSingleTable);

    const [ordersDel, sessionsDel, paymentsDel, customersDel, logsDel, reviewsDel] = await Promise.all([
      Order.deleteMany({}),
      DiningSession.deleteMany({}),
      Payment.deleteMany({}),
      Customer.deleteMany({}),
      WhatsAppLog.deleteMany({}),
      Review.deleteMany({}),
    ]);

    if (keepSingleTable) {
      await Table.deleteMany({ tableNumber: { $ne: 1 } });
    }
    await Table.updateMany({}, { $set: { status: 'Available', currentSession: null } });

    const remainingTables = await Table.countDocuments();
    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('table:updated', { freshStart: true });
    }

    return res.json({
      message: 'Fresh start completed',
      deleted: {
        orders: ordersDel.deletedCount,
        sessions: sessionsDel.deletedCount,
        payments: paymentsDel.deletedCount,
        customers: customersDel.deletedCount,
        whatsappLogs: logsDel.deletedCount,
        reviews: reviewsDel.deletedCount,
      },
      remainingTables,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Fresh start failed', error: err.message });
  }
});

module.exports = router;
