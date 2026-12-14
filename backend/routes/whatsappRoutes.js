const express = require('express');
const WhatsAppLog = require('../models/WhatsAppLog');
const Order = require('../models/Order');
const RestaurantSettings = require('../models/RestaurantSettings');
const { requireAdminAuth, requireRoles } = require('../middleware/auth');
const whatsappService = require('../services/whatsappService');

const router = express.Router();
router.use(requireAdminAuth, requireRoles('OWNER', 'MANAGER'));

router.get('/status', requireAdminAuth, (_req, res) => {
  return res.json(whatsappService.getStatus());
});

router.post('/connect', requireAdminAuth, async (req, res) => {
  const forceReset = Boolean(req.body?.forceReset);
  const status = await whatsappService.connectWhatsApp({ forceReset });
  return res.json(status);
});

router.post('/pairing-code', requireAdminAuth, async (req, res) => {
  try {
    const { phone } = req.body;
    const code = await whatsappService.requestPairingCode(phone);
    return res.json({ code, status: whatsappService.getStatus() });
  } catch (err) {
    return res.status(400).json({ message: err.message || 'Could not generate pairing code' });
  }
});

router.post('/disconnect', requireAdminAuth, async (_req, res) => {
  const status = await whatsappService.disconnectWhatsApp({ clearSession: true });
  return res.json(status);
});

router.get('/logs', requireAdminAuth, async (_req, res) => {
  try {
    const logs = await WhatsAppLog.find().sort({ createdAt: -1 }).limit(80).lean();
    return res.json({ logs });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load WhatsApp logs', error: err.message });
  }
});

router.post('/test', requireAdminAuth, async (req, res) => {
  try {
    const { phone, message } = req.body;
    if (!phone) return res.status(400).json({ message: 'Phone number is required' });
    const text =
      message ||
      '✨ Test message from KARANDEEP Restaurant Automation. Your free WhatsApp order & bill system is connected!';
    const result = await whatsappService.sendTextMessage(phone, text, {
      eventType: 'MANUAL_TEST',
    });
    return res.json({ result });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to send test WhatsApp', error: err.message });
  }
});

router.post('/send-bill/:orderId', requireAdminAuth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId).lean();
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
    const phone = req.body.phone || order.customerInfo?.phone;
    if (!phone) {
      return res.status(400).json({ message: 'No customer WhatsApp mobile number on this order' });
    }
    const text = whatsappService.buildOrderBillText(order, settings);
    const result = await whatsappService.sendTextMessage(phone, text, {
      eventType: 'ORDER_BILL',
      orderNumber: order.orderNumber,
    });
    return res.json({
      result,
      waMeFallbackUrl: `https://wa.me/${whatsappService.normalizeWhatsAppDigits(phone)}?text=${encodeURIComponent(text)}`,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to dispatch WhatsApp bill', error: err.message });
  }
});

module.exports = router;
