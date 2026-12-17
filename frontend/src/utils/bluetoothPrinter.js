// Bluetooth thermal printer support for counter bills (EZO / ESC-POS 2-inch 58mm printers).
// Printer paired over Bluetooth appears as a COM port -> Web Serial (Chrome/Edge). Falls back to Web Bluetooth (BLE).

const ESC = 0x1b;
const GS = 0x1d;
const LINE_WIDTH = 32; // 58mm paper

const BLE_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
];

const SAVED_PRINTER_KEY = 'karandeep_bt_printer_id';

let cachedDevice = null;

let serialPort = null; // Bluetooth printer paired in Windows/Android shows up as a COM (serial) port
let activeMode = null; // 'serial' | 'ble'

export function isSerialSupported() {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export function isBleSupported() {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export function isBluetoothPrintSupported() {
  return isSerialSupported() || isBleSupported();
}

/* ---------- ESC/POS bill builder ---------- */

function encodeAscii(str) {
  const clean = String(str || '')
    .replace(/₹/g, 'Rs.')
    .replace(/[—–]/g, '-')
    .replace(/[·•]/g, '|')
    .replace(/[^\x20-\x7E\n]/g, '');
  const bytes = [];
  for (let i = 0; i < clean.length; i += 1) bytes.push(clean.charCodeAt(i));
  return bytes;
}

function money(n) {
  const num = Number(n || 0);
  return `Rs.${num % 1 === 0 ? num : num.toFixed(2)}`;
}

function twoCol(left, right, width = LINE_WIDTH) {
  const r = String(right || '');
  const l = String(left || '').slice(0, Math.max(4, width - r.length - 1));
  return `${l}${' '.repeat(Math.max(1, width - l.length - r.length))}${r}\n`;
}

function wrap(text, width) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= width) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
    while (cur.length > width) {
      lines.push(cur.slice(0, width));
      cur = cur.slice(width);
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function formatBillDate(d) {
  return new Date(d || Date.now()).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Builds the printable data (customer + merged items + totals) from one or more orders.
 */
export function summarizeOrdersForBill(orders, { sessionCode = '', paymentMethod = '', paymentRef = '' } = {}) {
  const list = (orders || []).filter((o) => o && o.status !== 'Cancelled');
  const named = list.find((o) => o.customerInfo?.name && o.customerInfo.name !== 'Guest');
  const phone = list.find((o) => o.customerInfo?.phone)?.customerInfo.phone || '';

  const merged = new Map();
  for (const o of list) {
    for (const it of o.items || []) {
      const label = it.variantLabel ? `${it.nameSnapshot} (${it.variantLabel})` : it.nameSnapshot;
      const key = `${label}|${it.priceSnapshot}`;
      const prev = merged.get(key);
      if (prev) {
        prev.quantity += it.quantity;
        prev.lineTotal += it.lineTotal;
      } else {
        merged.set(key, { name: label, price: it.priceSnapshot, quantity: it.quantity, lineTotal: it.lineTotal });
      }
    }
  }

  const sum = (field) => list.reduce((s, o) => s + (Number(o[field]) || 0), 0);
  return {
    customerName: named?.customerInfo.name || 'Guest',
    customerPhone: phone,
    tableNumber: list.find((o) => o.tableNumber)?.tableNumber ?? null,
    orderNumbers: list.map((o) => o.orderNumber),
    sessionCode,
    items: [...merged.values()],
    subtotal: sum('subtotal'),
    discount: sum('discountAmount'),
    delivery: sum('deliveryCharge'),
    tax: sum('taxAmount'),
    grandTotal: sum('grandTotal'),
    paymentMethod: paymentMethod || list[0]?.paymentMethod || '',
    paymentRef,
    paidAt: new Date(),
  };
}

export function buildBillEscPos(bill, settings = {}) {
  const chunks = [];
  const push = (...b) => chunks.push(...b);
  const text = (s) => chunks.push(...encodeAscii(s));
  const sep = `${'-'.repeat(LINE_WIDTH)}\n`;

  push(ESC, 0x40); // init
  push(ESC, 0x61, 0x01); // center
  push(ESC, 0x45, 0x01, GS, 0x21, 0x11); // bold + double size
  text(`${settings.restaurantName || 'KARANDEEP'}\n`);
  push(GS, 0x21, 0x00, ESC, 0x45, 0x00);
  if (settings.invoiceHeaderNote) text(`${settings.invoiceHeaderNote}\n`);
  if (settings.address) wrap(settings.address, LINE_WIDTH).forEach((l) => text(`${l}\n`));
  if (settings.phones?.length) text(`Ph: ${settings.phones.join(', ')}\n`);
  if (settings.gstEnabled && settings.gstNumber) text(`GSTIN: ${settings.gstNumber}\n`);
  text(sep);
  push(ESC, 0x45, 0x01);
  text('PAYMENT RECEIPT\n');
  push(ESC, 0x45, 0x00);
  push(ESC, 0x61, 0x00); // left
  text(sep);

  text(twoCol(`Date: ${formatBillDate(bill.paidAt)}`, ''));
  if (bill.tableNumber) text(`Table : ${String(bill.tableNumber).padStart(2, '0')}\n`);
  push(ESC, 0x45, 0x01);
  text(`Name  : ${String(bill.customerName).slice(0, LINE_WIDTH - 8)}\n`);
  push(ESC, 0x45, 0x00);
  if (bill.customerPhone) text(`Mobile: ${bill.customerPhone}\n`);
  if (bill.sessionCode) text(`Sess  : ${bill.sessionCode}\n`);
  else if (bill.orderNumbers.length) text(`Order : ${bill.orderNumbers.join(', ')}\n`.slice(0, 200));
  text(sep);

  text(twoCol('Item', 'Amount'));
  text(sep);
  for (const it of bill.items) {
    const lines = wrap(`${it.quantity}x ${it.name}`, LINE_WIDTH - 9);
    lines.forEach((l, i) => {
      if (i === lines.length - 1) text(twoCol(l, money(it.lineTotal)));
      else text(`${l}\n`);
    });
  }
  text(sep);

  text(twoCol('Subtotal', money(bill.subtotal)));
  if (bill.discount > 0) text(twoCol('Discount', `-${money(bill.discount)}`));
  if (bill.delivery > 0) text(twoCol('Delivery', money(bill.delivery)));
  if (bill.tax > 0) text(twoCol(`GST${settings.gstPercentage ? ` ${settings.gstPercentage}%` : ''}`, money(bill.tax)));
  push(ESC, 0x45, 0x01, GS, 0x21, 0x01);
  text(twoCol('TOTAL', money(bill.grandTotal)));
  push(GS, 0x21, 0x00, ESC, 0x45, 0x00);
  text(twoCol('Paid via', bill.paymentMethod || 'CASH'));
  if (bill.paymentRef) text(twoCol('Ref', String(bill.paymentRef).slice(0, 18)));
  push(ESC, 0x45, 0x01);
  text(twoCol('Status', 'PAID'));
  push(ESC, 0x45, 0x00);
  text(sep);

  push(ESC, 0x61, 0x01);
  wrap(settings.invoiceFooterNote || 'Thank you! Visit again.', LINE_WIDTH).forEach((l) => text(`${l}\n`));
  push(ESC, 0x64, 4); // feed
  push(GS, 0x56, 0x42, 0x00); // partial cut (ignored by printers without cutter)
  return new Uint8Array(chunks);
}

/* ---------- Bluetooth connection ---------- */

/**
 * Must be called directly from a click/submit handler (browser requires a user gesture
 * to show the Bluetooth device picker). Resolves { ready, reason }.
 */
export async function preparePrinter() {
  if (!isBluetoothPrintSupported()) return { ready: false, reason: 'unsupported' };

  // 1) Preferred: COM / serial port of the paired Bluetooth thermal printer (same as laundry app).
  if (isSerialSupported()) {
    try {
      if (!serialPort) {
        const existing = await navigator.serial.getPorts();
        if (existing.length === 1) serialPort = existing[0];
      }
      if (!serialPort) serialPort = await navigator.serial.requestPort();
      activeMode = 'serial';
      return { ready: true, mode: 'serial' };
    } catch (err) {
      if (err?.name === 'NotFoundError') return { ready: false, reason: 'cancelled' };
      return { ready: false, reason: err?.message || 'error' };
    }
  }

  // 2) Fallback: direct BLE (browsers without Web Serial).
  activeMode = 'ble';
  if (cachedDevice) return { ready: true, mode: 'ble' };

  try {
    if (typeof navigator.bluetooth.getDevices === 'function') {
      const savedId = window.localStorage.getItem(SAVED_PRINTER_KEY);
      const known = await navigator.bluetooth.getDevices();
      const match = known.find((d) => d.id === savedId) || (known.length === 1 ? known[0] : null);
      if (match) {
        cachedDevice = match;
        return { ready: true, mode: 'ble' };
      }
    }
  } catch (_e) {
    // fall through to the picker
  }

  try {
    cachedDevice = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_PRINTER_SERVICES,
    });
    try {
      window.localStorage.setItem(SAVED_PRINTER_KEY, cachedDevice.id);
    } catch (_e) {
      // ignore storage errors
    }
    return { ready: true, mode: 'ble' };
  } catch (err) {
    if (err?.name === 'NotFoundError') return { ready: false, reason: 'cancelled' };
    return { ready: false, reason: err?.message || 'error' };
  }
}

export function forgetPrinter() {
  serialPort = null;
  try {
    cachedDevice?.gatt?.disconnect();
  } catch (_e) {
    // ignore
  }
  cachedDevice = null;
  try {
    window.localStorage.removeItem(SAVED_PRINTER_KEY);
  } catch (_e) {
    // ignore
  }
}

async function findWriteCharacteristic(server) {
  const services = await server.getPrimaryServices();
  for (const service of services) {
    const chars = await service.getCharacteristics();
    for (const ch of chars) {
      if (ch.properties.writeWithoutResponse || ch.properties.write) return ch;
    }
  }
  return null;
}

async function printBytesViaSerial(bytes, baudRate = 9600) {
  if (!serialPort) throw new Error('Printer port not selected.');
  if (!serialPort.readable && !serialPort.writable) {
    await serialPort.open({ baudRate });
  }
  const writer = serialPort.writable.getWriter();
  try {
    const chunkSize = 256;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      await writer.write(bytes.slice(offset, offset + chunkSize));
      await new Promise((r) => setTimeout(r, 25));
    }
  } finally {
    writer.releaseLock();
    await new Promise((r) => setTimeout(r, 450));
    await serialPort.close().catch(() => {});
  }
}

export async function printBytesViaBluetooth(bytes) {
  if (activeMode === 'serial') return printBytesViaSerial(bytes);
  if (!cachedDevice) throw new Error('Bluetooth printer not selected.');

  const server = cachedDevice.gatt.connected ? cachedDevice.gatt : await cachedDevice.gatt.connect();
  try {
    const writeChar = await findWriteCharacteristic(server);
    if (!writeChar) {
      throw new Error('No writable print channel found on this Bluetooth printer.');
    }
    const chunkSize = 100;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const slice = bytes.slice(offset, offset + chunkSize);
      if (writeChar.properties.writeWithoutResponse) await writeChar.writeValueWithoutResponse(slice);
      else await writeChar.writeValue(slice);
      await new Promise((r) => setTimeout(r, 25));
    }
    await new Promise((r) => setTimeout(r, 300));
  } finally {
    try {
      cachedDevice.gatt.disconnect();
    } catch (_e) {
      // ignore
    }
  }
}

/** Convenience: build + print. Returns { printed, error }. Never throws. */
export async function printPaymentBill(orders, settings, meta = {}) {
  try {
    const bill = summarizeOrdersForBill(orders, meta);
    if (bill.items.length === 0) return { printed: false, error: 'No items to print.' };
    await printBytesViaBluetooth(buildBillEscPos(bill, settings));
    return { printed: true };
  } catch (err) {
    // a stale cached device (turned off / re-paired) should be re-selected next time
    forgetPrinter();
    return { printed: false, error: err?.message || 'Bluetooth print failed.' };
  }
}
