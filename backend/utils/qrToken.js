const crypto = require('crypto');
const QRCode = require('qrcode');

function getHmacSecret() {
  return process.env.QR_HMAC_SECRET || 'karandeep_qr_table_hmac_secret_2026';
}

function signTokenPayload(opaqueId, tableNumber, qrVersion) {
  return crypto
    .createHmac('sha256', getHmacSecret())
    .update(`${opaqueId}:${tableNumber}:${qrVersion}`)
    .digest('hex')
    .slice(0, 28);
}

function generateTableQrCredentials(tableNumber, qrVersion = 1) {
  const opaqueId = crypto.randomBytes(12).toString('hex');
  const signature = signTokenPayload(opaqueId, tableNumber, qrVersion);
  const qrToken = `${opaqueId}.${signature}`;
  return { qrToken, qrSignature: signature, qrVersion };
}

function verifyTableQrTokenFormat(table, incomingToken) {
  if (!table || !incomingToken || typeof incomingToken !== 'string') return false;
  const parts = incomingToken.trim().split('.');
  if (parts.length !== 2) return false;
  const [opaqueId, providedSig] = parts;
  const expectedSig = signTokenPayload(opaqueId, table.tableNumber, table.qrVersion || 1);
  if (providedSig.length !== expectedSig.length) return false;
  const sigMatch = crypto.timingSafeEqual(Buffer.from(providedSig), Buffer.from(expectedSig));
  if (!sigMatch) return false;
  if (incomingToken.trim().length !== table.qrToken.length) return false;
  return crypto.timingSafeEqual(Buffer.from(incomingToken.trim()), Buffer.from(table.qrToken));
}

function buildDineInUrl(qrToken, baseUrl) {
  const defaultOrigin =
    process.env.NODE_ENV === 'production'
      ? 'https://karandeep-hotel.onrender.com'
      : 'http://localhost:3000';
  const frontendBase = (baseUrl || process.env.FRONTEND_URL || defaultOrigin).replace(/\/$/, '');
  return `${frontendBase}/dine-in?tableToken=${encodeURIComponent(qrToken)}`;
}

async function generateQrDataUrl(qrToken, baseUrl) {
  const url = buildDineInUrl(qrToken, baseUrl);
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 512,
    color: {
      dark: '#3B1020',
      light: '#F8F4EC',
    },
  });
}

async function generateQrBuffer(qrToken, baseUrl) {
  const url = buildDineInUrl(qrToken, baseUrl);
  return QRCode.toBuffer(url, {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 512,
    color: {
      dark: '#3B1020',
      light: '#FFFFFF',
    },
  });
}

module.exports = {
  generateTableQrCredentials,
  verifyTableQrTokenFormat,
  buildDineInUrl,
  generateQrDataUrl,
  generateQrBuffer,
};
