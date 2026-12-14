const path = require('path');
const fs = require('fs');
const pino = require('pino');
const QRCode = require('qrcode');
const WhatsAppLog = require('../models/WhatsAppLog');
const RestaurantSettings = require('../models/RestaurantSettings');

const AUTH_DIR = path.join(__dirname, '..', '.whatsapp-auth');

let sock = null;
let ioRef = null;
let reconnectTimer = null;
let qrWaiters = [];

const state = {
  status: 'DISCONNECTED', // DISCONNECTED | CONNECTING | QR_READY | CONNECTED
  qrDataUrl: '',
  connectedPhone: '',
  connectedName: '',
  lastError: '',
};

function setIo(io) {
  ioRef = io;
}

function getStatus() {
  return {
    status: state.status,
    qrDataUrl: state.qrDataUrl,
    connectedPhone: state.connectedPhone,
    connectedName: state.connectedName,
    lastError: state.lastError,
    hasSavedSession: fs.existsSync(path.join(AUTH_DIR, 'creds.json')),
  };
}

function resolveQrWaiters() {
  if (qrWaiters.length === 0) return;
  const snap = getStatus();
  const list = qrWaiters;
  qrWaiters = [];
  list.forEach((fn) => fn(snap));
}

function emitStatus() {
  if (ioRef) {
    ioRef.to('admin').emit('whatsapp:status', getStatus());
  }
  if (state.status === 'QR_READY' || state.status === 'CONNECTED' || state.lastError) {
    resolveQrWaiters();
  }
}

function waitForQrOrConnection(timeoutMs = 10000) {
  if (state.status === 'QR_READY' || state.status === 'CONNECTED') {
    return Promise.resolve(getStatus());
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      qrWaiters = qrWaiters.filter((fn) => fn !== handler);
      resolve(getStatus());
    }, timeoutMs);
    const handler = (snap) => {
      clearTimeout(timer);
      resolve(snap);
    };
    qrWaiters.push(handler);
  });
}

function normalizeWhatsAppDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 11) return digits;
  return '';
}

function toJid(phone) {
  const norm = normalizeWhatsAppDigits(phone);
  return norm ? `${norm}@s.whatsapp.net` : '';
}

function formatMoney(amount) {
  return `₹${Number(amount || 0).toFixed(2).replace(/\.00$/, '')}`;
}

function buildOrderConfirmationText(order, settings) {
  const brand = settings?.restaurantName || 'KARANDEEP';
  const tagline = settings?.tagline || 'An Experience Beyond Dining.';
  const defaultOrigin =
    process.env.NODE_ENV === 'production'
      ? 'https://karandeep-hotel.onrender.com'
      : 'http://localhost:3000';
  const frontendUrl = (process.env.FRONTEND_URL || defaultOrigin).replace(/\/$/, '');
  const guestName = order.customerInfo?.name || 'Guest';
  const modeLabel =
    order.orderType === 'DINE_IN'
      ? `Dine-In • Table ${String(order.tableNumber || '').padStart(2, '0')}`
      : `Home Delivery • ${order.customerInfo?.address || ''}`;

  const itemLines = (order.items || [])
    .map((it) => {
      const varPart = it.variantLabel ? ` (${it.variantLabel})` : '';
      return `• ${it.quantity}× ${it.nameSnapshot}${varPart} — ${formatMoney(it.lineTotal)}`;
    })
    .join('\n');

  const lines = [
    `✨ *Namaste from ${brand}!* ✨`,
    `_${tagline}_`,
    '',
    `Thank you, *${guestName}*! Your order is confirmed and sent to our kitchen.`,
    '',
    `🧾 *Order ID:* ${order.orderNumber}`,
    `📍 *Mode:* ${modeLabel}`,
    '',
    '*Your Order:*',
    itemLines,
    '',
    `Subtotal: ${formatMoney(order.subtotal)}`,
  ];

  if (order.deliveryCharge > 0) {
    lines.push(`Delivery Fee: ${formatMoney(order.deliveryCharge)}`);
  }
  if (order.taxAmount > 0) {
    lines.push(`GST (${order.taxRate}%): ${formatMoney(order.taxAmount)}`);
  }
  lines.push(`💰 *Total Payable:* ${formatMoney(order.grandTotal)}`);
  lines.push('');
  lines.push(`🔗 *Live Order Tracking:*`);
  lines.push(`${frontendUrl}/track/${order.orderNumber}`);
  lines.push('');
  lines.push(`📍 ${settings?.address || 'SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar'}`);
  return lines.join('\n');
}

function buildOrderBillText(order, settings) {
  const brand = settings?.restaurantName || 'KARANDEEP';
  const guestName = order.customerInfo?.name || 'Guest';
  const modeLabel =
    order.orderType === 'DINE_IN'
      ? `Dine-In • Table ${String(order.tableNumber || '').padStart(2, '0')}`
      : 'Home Delivery';

  const itemLines = (order.items || [])
    .map((it) => {
      const varPart = it.variantLabel ? ` (${it.variantLabel})` : '';
      return `• ${it.quantity}× ${it.nameSnapshot}${varPart} — ${formatMoney(it.lineTotal)}`;
    })
    .join('\n');

  const lines = [
    `🧾 *FINAL BILL — ${brand}*`,
    `_${settings?.invoiceHeaderNote || 'Fine Pure-Veg Dining & Hospitality'}_`,
    '',
    `Guest: *${guestName}*`,
    `Order ID: *${order.orderNumber}*`,
    `Type: ${modeLabel}`,
    `Date: ${new Date(order.createdAt).toLocaleString('en-IN')}`,
    '--------------------------------',
    itemLines,
    '--------------------------------',
    `Subtotal: ${formatMoney(order.subtotal)}`,
  ];

  if (order.discountAmount > 0) lines.push(`Discount: -${formatMoney(order.discountAmount)}`);
  if (order.deliveryCharge > 0) lines.push(`Delivery Charge: ${formatMoney(order.deliveryCharge)}`);
  if (order.taxAmount > 0) lines.push(`GST (${order.taxRate}%): ${formatMoney(order.taxAmount)}`);

  lines.push(`✅ *Grand Total Paid:* ${formatMoney(order.grandTotal)}`);
  lines.push(`💳 Payment: ${order.paymentMethod} (${order.paymentStatus})`);
  if (settings?.gstNumber) lines.push(`GSTIN: ${settings.gstNumber}`);
  lines.push('');
  lines.push(settings?.invoiceFooterNote || 'Thank you for dining with KaranDeep!');
  return lines.join('\n');
}

function buildSessionBillText(session, orders, settings) {
  const brand = settings?.restaurantName || 'KARANDEEP';
  const tableLabel = `Table ${String(session.tableNumber || '').padStart(2, '0')}`;
  const validOrders = (orders || []).filter((o) => o.status !== 'Cancelled');

  const itemLines = [];
  let subtotalSum = 0;
  let taxSum = 0;
  let discountSum = 0;
  let grandSum = 0;

  validOrders.forEach((o) => {
    subtotalSum += Number(o.subtotal || 0);
    taxSum += Number(o.taxAmount || 0);
    discountSum += Number(o.discountAmount || 0);
    grandSum += Number(o.grandTotal || 0);
    (o.items || []).forEach((it) => {
      const varPart = it.variantLabel ? ` (${it.variantLabel})` : '';
      itemLines.push(`• ${it.quantity}× ${it.nameSnapshot}${varPart} — ${formatMoney(it.lineTotal)}`);
    });
  });

  const orderIds = validOrders.map((o) => o.orderNumber).join(', ');
  const lines = [
    `🧾 *FINAL TABLE BILL — ${brand}*`,
    `_${settings?.invoiceHeaderNote || 'Fine Pure-Veg Dining & Hospitality'}_`,
    '',
    `🍽️ *${tableLabel}* (${session.sessionCode})`,
    `Orders: ${orderIds}`,
    `Closed: ${new Date().toLocaleString('en-IN')}`,
    '--------------------------------',
    ...itemLines,
    '--------------------------------',
    `Subtotal: ${formatMoney(subtotalSum)}`,
  ];
  if (discountSum > 0) lines.push(`Discount: -${formatMoney(discountSum)}`);
  if (taxSum > 0) lines.push(`GST Total: ${formatMoney(taxSum)}`);
  lines.push(`✅ *Total Paid:* ${formatMoney(grandSum)}`);
  lines.push(`💳 Status: ${session.paymentStatus}`);
  if (settings?.gstNumber) lines.push(`GSTIN: ${settings.gstNumber}`);
  lines.push('');
  lines.push(settings?.invoiceFooterNote || 'Thank you for dining with KaranDeep!');
  return lines.join('\n');
}

async function connectWhatsApp({ forceReset = false } = {}) {
  if (forceReset) {
    await disconnectWhatsApp({ clearSession: true });
  }

  if (state.status === 'CONNECTED' && sock) {
    return getStatus();
  }
  if (state.status === 'QR_READY' && state.qrDataUrl) {
    return getStatus();
  }
  if (state.status === 'CONNECTING' && sock) {
    return waitForQrOrConnection(10000);
  }

  if (!fs.existsSync(AUTH_DIR)) {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
  }

  clearTimeout(reconnectTimer);
  state.status = 'CONNECTING';
  state.qrDataUrl = '';
  state.lastError = '';
  emitStatus();

  try {
    const baileys = require('@whiskeysockets/baileys');
    const makeWASocket = baileys.default || baileys.makeWASocket;
    const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, Browsers } = baileys;

    const { state: authState, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    let version;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch (_e) {
      version = undefined;
    }

    sock = makeWASocket({
      version,
      auth: authState,
      logger: pino({ level: 'silent' }),
      browser: Browsers?.ubuntu ? Browsers.ubuntu('Chrome') : ['KaranDeep', 'Chrome', '120.0'],
      printQRInTerminal: false,
      syncFullHistory: false,
      connectTimeoutMs: 25000,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        try {
          state.qrDataUrl = await QRCode.toDataURL(qr, { width: 340, margin: 2 });
          state.status = 'QR_READY';
          state.lastError = '';
          emitStatus();
        } catch (qrErr) {
          state.lastError = qrErr.message;
          emitStatus();
        }
      }

      if (connection === 'open') {
        state.status = 'CONNECTED';
        state.qrDataUrl = '';
        state.lastError = '';
        state.connectedPhone = sock.user?.id ? sock.user.id.split(':')[0] : '';
        state.connectedName = sock.user?.name || 'KaranDeep WhatsApp';
        emitStatus();
        console.log(`[WhatsApp] Connected as ${state.connectedName} (${state.connectedPhone})`);
      }

      if (connection === 'close') {
        const code = lastDisconnect?.error?.output?.statusCode;
        const msg = lastDisconnect?.error?.message || '';
        const shouldReconnect = code !== DisconnectReason.loggedOut && code !== 401;
        state.qrDataUrl = '';
        state.connectedPhone = '';
        state.connectedName = '';

        if (code === DisconnectReason.loggedOut || code === 401) {
          state.status = 'DISCONNECTED';
          state.lastError = 'WhatsApp session logged out. Click Generate QR to link again.';
          if (fs.existsSync(AUTH_DIR)) {
            fs.rmSync(AUTH_DIR, { recursive: true, force: true });
          }
          sock = null;
          emitStatus();
        } else if (shouldReconnect) {
          state.status = 'CONNECTING';
          state.lastError = msg ? `Reconnecting (${msg})...` : 'Reconnecting to WhatsApp...';
          sock = null;
          emitStatus();
          clearTimeout(reconnectTimer);
          reconnectTimer = setTimeout(() => {
            connectWhatsApp().catch(() => {});
          }, 2500);
        } else {
          state.status = 'DISCONNECTED';
          state.lastError = msg || 'Connection closed';
          sock = null;
          emitStatus();
        }
      }
    });

    return await waitForQrOrConnection(10000);
  } catch (err) {
    sock = null;
    state.status = 'DISCONNECTED';
    state.lastError = err.message || 'Could not initialize WhatsApp client';
    emitStatus();
    return getStatus();
  }
}

async function requestPairingCode(phoneNumber) {
  const digits = normalizeWhatsAppDigits(phoneNumber);
  if (!digits) {
    throw new Error('Enter a valid 10-digit WhatsApp mobile number');
  }
  if (!sock || state.status === 'DISCONNECTED') {
    await connectWhatsApp({ forceReset: true });
  }
  if (!sock || typeof sock.requestPairingCode !== 'function') {
    throw new Error('WhatsApp socket is not ready for pairing code');
  }
  const code = await sock.requestPairingCode(digits);
  return code;
}

async function disconnectWhatsApp({ clearSession = true } = {}) {
  clearTimeout(reconnectTimer);
  if (sock) {
    try {
      if (clearSession) await sock.logout();
      else sock.end(undefined);
    } catch (_e) {}
    sock = null;
  }
  if (clearSession && fs.existsSync(AUTH_DIR)) {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  }
  state.status = 'DISCONNECTED';
  state.qrDataUrl = '';
  state.connectedPhone = '';
  state.connectedName = '';
  state.lastError = '';
  emitStatus();
  return getStatus();
}

async function autoRestoreIfLinked() {
  if (fs.existsSync(path.join(AUTH_DIR, 'creds.json'))) {
    connectWhatsApp().catch(() => {});
  }
}

async function sendTextMessage(phone, text, meta = {}) {
  const normDigits = normalizeWhatsAppDigits(phone);
  const fallbackJid = toJid(phone);
  if (!fallbackJid) return null;

  const preview = text.slice(0, 180);
  if (state.status !== 'CONNECTED' || !sock) {
    await WhatsAppLog.create({
      phone: normDigits,
      eventType: meta.eventType || 'MANUAL_TEST',
      orderNumber: meta.orderNumber || '',
      sessionCode: meta.sessionCode || '',
      messagePreview: preview,
      status: 'SKIPPED_NOT_CONNECTED',
      errorReason: 'Restaurant WhatsApp not linked yet (scan QR in Admin > WhatsApp Auto)',
    });
    return { sent: false, reason: 'NOT_CONNECTED' };
  }

  try {
    let targetJid = fallbackJid;
    try {
      const check = await sock.onWhatsApp(normDigits);
      if (Array.isArray(check) && check[0]?.exists && check[0]?.jid) {
        targetJid = check[0].jid;
      }
    } catch (_e) {}

    await sock.sendMessage(targetJid, { text });
    await WhatsAppLog.create({
      phone: normDigits,
      eventType: meta.eventType || 'MANUAL_TEST',
      orderNumber: meta.orderNumber || '',
      sessionCode: meta.sessionCode || '',
      messagePreview: preview,
      status: 'SENT',
    });
    if (ioRef) ioRef.to('admin').emit('whatsapp:log-updated');
    return { sent: true };
  } catch (err) {
    await WhatsAppLog.create({
      phone: normDigits,
      eventType: meta.eventType || 'MANUAL_TEST',
      orderNumber: meta.orderNumber || '',
      sessionCode: meta.sessionCode || '',
      messagePreview: preview,
      status: 'FAILED',
      errorReason: err.message,
    });
    if (ioRef) ioRef.to('admin').emit('whatsapp:log-updated');
    return { sent: false, reason: err.message };
  }
}

async function sendOrderConfirmation(order) {
  const phone = order?.customerInfo?.phone;
  if (!phone || !toJid(phone)) return null;
  const settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
  if (settings && settings.whatsappAutoOrderEnabled === false) return null;
  const text = buildOrderConfirmationText(order, settings);
  return sendTextMessage(phone, text, {
    eventType: 'ORDER_CONFIRMATION',
    orderNumber: order.orderNumber,
  });
}

async function sendOrderBill(order) {
  const phone = order?.customerInfo?.phone;
  if (!phone || !toJid(phone)) return null;
  const settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
  if (settings && settings.whatsappAutoBillEnabled === false) return null;
  const text = buildOrderBillText(order, settings);
  return sendTextMessage(phone, text, {
    eventType: 'ORDER_BILL',
    orderNumber: order.orderNumber,
  });
}

async function sendSessionBill(session, orders) {
  const settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
  if (settings && settings.whatsappAutoBillEnabled === false) return [];
  const phones = Array.from(
    new Set(
      (orders || [])
        .map((o) => normalizeWhatsAppDigits(o.customerInfo?.phone))
        .filter(Boolean)
    )
  );
  if (phones.length === 0) return [];
  const text = buildSessionBillText(session, orders, settings);
  const results = [];
  for (const ph of phones) {
    const r = await sendTextMessage(ph, text, {
      eventType: 'SESSION_BILL',
      sessionCode: session.sessionCode,
    });
    results.push({ phone: ph, ...r });
  }
  return results;
}

module.exports = {
  setIo,
  getStatus,
  connectWhatsApp,
  requestPairingCode,
  disconnectWhatsApp,
  autoRestoreIfLinked,
  sendTextMessage,
  sendOrderConfirmation,
  sendOrderBill,
  sendSessionBill,
  buildOrderConfirmationText,
  buildOrderBillText,
  normalizeWhatsAppDigits,
};
