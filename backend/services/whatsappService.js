const path = require('path');
const fs = require('fs');
const pino = require('pino');
const QRCode = require('qrcode');
const WhatsAppLog = require('../models/WhatsAppLog');
const Review = require('../models/Review');
const { getCachedSettings } = require('../utils/settingsCache');
const { generateInvoicePdf, generateSessionInvoicePdf } = require('../utils/pdfGenerator');

const DATA_ROOT = process.env.PERSISTENT_DATA_DIR
  ? path.resolve(process.env.PERSISTENT_DATA_DIR)
  : path.join(__dirname, '..');
const AUTH_DIR = process.env.WHATSAPP_AUTH_DIR
  ? path.resolve(process.env.WHATSAPP_AUTH_DIR)
  : path.join(DATA_ROOT, '.whatsapp-auth');
const PERSISTENT_STORAGE_CONFIGURED = Boolean(
  process.env.PERSISTENT_DATA_DIR || process.env.WHATSAPP_AUTH_DIR
);
const HERO_CARD_PATH = path.resolve(__dirname, '..', '..', 'frontend', 'public', 'images', 'hero-dining.jpg');

const POLL_OPTIONS = [
  '⭐⭐⭐⭐⭐ Loved it!',
  '⭐⭐⭐⭐ Very Good',
  '⭐⭐⭐ Good',
  '⭐⭐ Could be better',
];

let sock = null;
let ioRef = null;
let reconnectTimer = null;
let qrWaiters = [];

// Keep recent poll messages in memory so customer WhatsApp taps save directly to MongoDB Review
const sentPollMessages = new Map();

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
    persistentStorageConfigured: PERSISTENT_STORAGE_CONFIGURED,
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

function getFrontendOrigin() {
  const defaultOrigin =
    process.env.NODE_ENV === 'production'
      ? 'https://karandeep-hotel.onrender.com'
      : 'http://localhost:3000';
  return (process.env.FRONTEND_URL || defaultOrigin).replace(/\/$/, '');
}

function formatMoney(amount) {
  return `₹${Number(amount || 0).toFixed(2).replace(/\.00$/, '')}`;
}

function buildOrderConfirmationText(order, settings) {
  const brand = settings?.restaurantName || 'KARANDEEP';
  const tagline = settings?.tagline || 'An Experience Beyond Dining.';
  const frontendUrl = getFrontendOrigin();
  const guestName = order.customerInfo?.name || 'Guest';
  const modeLabel =
    order.orderType === 'DINE_IN'
      ? `Dine-In • Table ${String(order.tableNumber || '').padStart(2, '0')}`
      : `Home Delivery • ${order.customerInfo?.address || ''}`;

  const itemLines = (order.items || [])
    .map((it) => {
      const varPart = it.variantLabel ? ` (${it.variantLabel})` : '';
      return `• ${it.quantity}× ${it.nameSnapshot}${varPart}`;
    })
    .join('\n');

  const lines = [
    `✨ *Namaste from ${brand}!* ✨`,
    `_${tagline}_`,
    '',
    `Thank you, *${guestName}*! Your order is confirmed and being prepared fresh.`,
    '',
    `🧾 *Order ID:* ${order.orderNumber}`,
    `📍 *Mode:* ${modeLabel}`,
    '',
    '*Dishes Ordered:*',
    itemLines,
    '',
    `💳 *Billing:* Final payable amount will be shared at the counter (your official PDF bill arrives here once payment is completed).`,
    '',
    `🔗 *Live Kitchen Status:*`,
    `${frontendUrl}/track/${order.orderNumber}`,
    '',
    `📍 ${settings?.address || 'SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar'}`,
  ];
  return lines.join('\n');
}

function buildOrderBillText(order, settings) {
  const brand = settings?.restaurantName || 'KARANDEEP';
  const frontendUrl = getFrontendOrigin();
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

  const totalLabel = order.paymentStatus === 'PAID' ? '✅ *Grand Total Paid:*' : '🧾 *Grand Total:*';
  lines.push(`${totalLabel} ${formatMoney(order.grandTotal)}`);
  lines.push(`💳 Payment: ${order.paymentMethod} (${order.paymentStatus})`);
  lines.push('');
  lines.push(`⭐ *Rate Your Meal (Animated 5-Star Card):*`);
  lines.push(`${frontendUrl}/rate/${order.orderNumber}`);
  lines.push('');
  lines.push(settings?.invoiceFooterNote || 'Thank you for dining with KaranDeep!');
  return lines.join('\n');
}

function buildSessionBillText(session, orders, settings) {
  const brand = settings?.restaurantName || 'KARANDEEP';
  const frontendUrl = getFrontendOrigin();
  const tableLabel = `Table ${String(session.tableNumber || '').padStart(2, '0')}`;
  const validOrders = (orders || []).filter((o) => o.status !== 'Cancelled');

  const itemLines = [];
  let subtotalSum = 0;
  let discountSum = 0;
  let grandSum = 0;

  validOrders.forEach((o) => {
    subtotalSum += Number(o.subtotal || 0);
    discountSum += Number(o.discountAmount || 0);
    grandSum += Number(o.grandTotal || 0);
    (o.items || []).forEach((it) => {
      const varPart = it.variantLabel ? ` (${it.variantLabel})` : '';
      itemLines.push(`• ${it.quantity}× ${it.nameSnapshot}${varPart} — ${formatMoney(it.lineTotal)}`);
    });
  });

  const orderIds = validOrders.map((o) => o.orderNumber).join(', ');
  const primaryOrderNum = validOrders[0]?.orderNumber || '';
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
  const sessionTotalLabel = session.paymentStatus === 'PAID' ? '✅ *Total Paid:*' : '🧾 *Total Bill:*';
  lines.push(`${sessionTotalLabel} ${formatMoney(grandSum)}`);
  lines.push(`💳 Status: ${session.paymentStatus}`);
  if (primaryOrderNum) {
    lines.push('');
    lines.push(`⭐ *Rate Your Experience:*`);
    lines.push(`${frontendUrl}/rate/${primaryOrderNum}`);
  }
  lines.push('');
  lines.push(settings?.invoiceFooterNote || 'Thank you for dining with KaranDeep!');
  return lines.join('\n');
}

function trackSentPoll(sentMsg, meta) {
  const msgId = sentMsg?.key?.id;
  if (!msgId) return;
  sentPollMessages.set(msgId, {
    ...meta,
    message: sentMsg.message,
  });
  if (sentPollMessages.size > 400) {
    const firstKey = sentPollMessages.keys().next().value;
    sentPollMessages.delete(firstKey);
  }
}

function starsFromPollOption(optionName = '') {
  if (optionName.includes('⭐⭐⭐⭐⭐')) return 5;
  if (optionName.includes('⭐⭐⭐⭐')) return 4;
  if (optionName.includes('⭐⭐⭐')) return 3;
  if (optionName.includes('⭐⭐')) return 2;
  return 0;
}

async function handleIncomingPollUpdates(updates, baileys) {
  if (!Array.isArray(updates) || !baileys?.getAggregateVotesInPollMessage) return;
  for (const upd of updates) {
    try {
      const pollCreationId = upd?.key?.id;
      const pollUpdate = upd?.update?.pollUpdates;
      if (!pollCreationId || !pollUpdate) continue;
      const tracked = sentPollMessages.get(pollCreationId);
      if (!tracked) continue;

      const votes = baileys.getAggregateVotesInPollMessage({
        message: tracked.message,
        pollUpdates: pollUpdate,
      });
      const selected = (votes || []).find((v) => Array.isArray(v.voters) && v.voters.length > 0);
      if (!selected) continue;
      const rating = starsFromPollOption(selected.name);
      if (!rating) continue;

      const review = await Review.findOneAndUpdate(
        { orderNumber: tracked.orderNumber },
        {
          $set: {
            order: tracked.orderId || null,
            orderNumber: tracked.orderNumber,
            sessionCode: tracked.sessionCode || '',
            customerName: tracked.customerName || 'KaranDeep Guest',
            customerPhone: tracked.customerPhone || '',
            orderType: tracked.orderType || 'DINE_IN',
            tableNumber: tracked.tableNumber ?? null,
            rating,
            tags: ['Rated via WhatsApp Poll'],
            source: 'WHATSAPP_POLL',
            isPublished: true,
          },
        },
        { new: true, upsert: true }
      );
      if (ioRef) ioRef.to('admin').emit('review:new', review);
    } catch (_e) {
      // ignore poll decryption hiccups
    }
  }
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
      getMessage: async (key) => {
        const tracked = sentPollMessages.get(key?.id);
        return tracked?.message || undefined;
      },
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.update', (updates) => {
      handleIncomingPollUpdates(updates, baileys).catch(() => {});
    });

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

async function resolveTargetJid(phone) {
  const normDigits = normalizeWhatsAppDigits(phone);
  const fallbackJid = toJid(phone);
  if (!fallbackJid) return { normDigits: '', targetJid: '' };
  let targetJid = fallbackJid;
  try {
    const check = await sock.onWhatsApp(normDigits);
    if (Array.isArray(check) && check[0]?.exists && check[0]?.jid) {
      targetJid = check[0].jid;
    }
  } catch (_e) {}
  return { normDigits, targetJid };
}

async function dispatchWhatsAppPayload(phone, payloadBuilder, meta = {}) {
  const normDigits = normalizeWhatsAppDigits(phone);
  if (!normDigits) return null;

  const preview = meta.preview || 'WhatsApp notification';
  if (state.status !== 'CONNECTED' || !sock) {
    await WhatsAppLog.create({
      phone: normDigits,
      eventType: meta.eventType || 'MANUAL_TEST',
      orderNumber: meta.orderNumber || '',
      sessionCode: meta.sessionCode || '',
      messagePreview: preview.slice(0, 180),
      status: 'SKIPPED_NOT_CONNECTED',
      errorReason: 'Restaurant WhatsApp not linked yet (scan QR in Admin > WhatsApp Auto)',
    });
    return { sent: false, reason: 'NOT_CONNECTED' };
  }

  try {
    const { targetJid } = await resolveTargetJid(phone);
    const payload = await payloadBuilder();
    const sentMsg = await sock.sendMessage(targetJid, payload);
    if (meta.pollMeta) {
      trackSentPoll(sentMsg, meta.pollMeta);
    }
    await WhatsAppLog.create({
      phone: normDigits,
      eventType: meta.eventType || 'MANUAL_TEST',
      orderNumber: meta.orderNumber || '',
      sessionCode: meta.sessionCode || '',
      messagePreview: preview.slice(0, 180),
      status: 'SENT',
    });
    if (ioRef) ioRef.to('admin').emit('whatsapp:log-updated');
    return { sent: true, messageId: sentMsg?.key?.id };
  } catch (err) {
    await WhatsAppLog.create({
      phone: normDigits,
      eventType: meta.eventType || 'MANUAL_TEST',
      orderNumber: meta.orderNumber || '',
      sessionCode: meta.sessionCode || '',
      messagePreview: preview.slice(0, 180),
      status: 'FAILED',
      errorReason: err.message,
    });
    if (ioRef) ioRef.to('admin').emit('whatsapp:log-updated');
    return { sent: false, reason: err.message };
  }
}

async function sendTextMessage(phone, text, meta = {}) {
  return dispatchWhatsAppPayload(phone, async () => ({ text }), {
    ...meta,
    preview: text,
  });
}

async function sendOrderConfirmation(order) {
  const phone = order?.customerInfo?.phone;
  if (!phone || !toJid(phone)) return null;
  const settings = await getCachedSettings();
  if (settings && settings.whatsappAutoOrderEnabled === false) return null;

  const caption = buildOrderConfirmationText(order, settings);
  return dispatchWhatsAppPayload(
    phone,
    async () => {
      if (fs.existsSync(HERO_CARD_PATH)) {
        return {
          image: fs.readFileSync(HERO_CARD_PATH),
          caption,
        };
      }
      return { text: caption };
    },
    {
      eventType: 'ORDER_CONFIRMATION',
      orderNumber: order.orderNumber,
      preview: caption,
    }
  );
}

async function sendStarRatingPoll(phone, meta = {}) {
  const pollName = '⭐ How was your meal at KaranDeep? (Tap to rate)';
  return dispatchWhatsAppPayload(
    phone,
    async () => ({
      poll: {
        name: pollName,
        values: POLL_OPTIONS,
        selectableCount: 1,
      },
    }),
    {
      eventType: 'RATING_POLL',
      orderNumber: meta.orderNumber || '',
      sessionCode: meta.sessionCode || '',
      preview: pollName,
      pollMeta: meta,
    }
  );
}

async function sendOrderBill(order) {
  const phone = order?.customerInfo?.phone;
  if (!phone || !toJid(phone)) return null;
  const settings = await getCachedSettings();
  if (settings && settings.whatsappAutoBillEnabled === false) return null;

  const caption = buildOrderBillText(order, settings);
  const billRes = await dispatchWhatsAppPayload(
    phone,
    async () => {
      const pdfBuffer = await generateInvoicePdf(order, settings);
      return {
        document: pdfBuffer,
        mimetype: 'application/pdf',
        fileName: `KaranDeep-Bill-${order.orderNumber}.pdf`,
        caption,
      };
    },
    {
      eventType: 'ORDER_BILL',
      orderNumber: order.orderNumber,
      preview: `[PDF Bill] ${caption}`,
    }
  );

  // Follow with native interactive WhatsApp Star Rating Poll
  await sendStarRatingPoll(phone, {
    orderId: order._id,
    orderNumber: order.orderNumber,
    customerName: order.customerInfo?.name || 'Guest',
    customerPhone: normalizeWhatsAppDigits(phone),
    orderType: order.orderType,
    tableNumber: order.tableNumber,
  });

  return billRes;
}

async function sendSessionBill(session, orders) {
  const settings = await getCachedSettings();
  if (settings && settings.whatsappAutoBillEnabled === false) return [];
  const validOrders = (orders || []).filter((o) => o.status !== 'Cancelled');
  const phones = Array.from(
    new Set(
      validOrders
        .map((o) => normalizeWhatsAppDigits(o.customerInfo?.phone))
        .filter(Boolean)
    )
  );
  if (phones.length === 0) return [];

  const caption = buildSessionBillText(session, validOrders, settings);
  const primaryOrder = validOrders[0] || {};
  const results = [];

  for (const ph of phones) {
    const r = await dispatchWhatsAppPayload(
      ph,
      async () => {
        const pdfBuffer = await generateSessionInvoicePdf(session, validOrders, settings);
        return {
          document: pdfBuffer,
          mimetype: 'application/pdf',
          fileName: `KaranDeep-Table-${String(session.tableNumber).padStart(2, '0')}-Bill.pdf`,
          caption,
        };
      },
      {
        eventType: 'SESSION_BILL',
        orderNumber: primaryOrder.orderNumber || '',
        sessionCode: session.sessionCode,
        preview: `[PDF Session Bill] ${caption}`,
      }
    );

    if (primaryOrder.orderNumber) {
      await sendStarRatingPoll(ph, {
        orderId: primaryOrder._id,
        orderNumber: primaryOrder.orderNumber,
        sessionCode: session.sessionCode,
        customerName: primaryOrder.customerInfo?.name || `Table ${session.tableNumber} Guest`,
        customerPhone: ph,
        orderType: 'DINE_IN',
        tableNumber: session.tableNumber,
      });
    }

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
  sendStarRatingPoll,
  buildOrderConfirmationText,
  buildOrderBillText,
  normalizeWhatsAppDigits,
};
