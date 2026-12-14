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
  const trimmed = incomingToken.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 2) return false;
  const [opaqueId, providedSig] = parts;
  if (!/^[a-f0-9]{24}$/i.test(opaqueId) || !/^[a-f0-9]{28}$/i.test(providedSig)) {
    return false;
  }
  if (!table.qrToken || trimmed.length !== table.qrToken.length) return false;
  const tokenMatch = crypto.timingSafeEqual(Buffer.from(trimmed), Buffer.from(table.qrToken));
  if (!tokenMatch) return false;
  if (!table.qrSignature || providedSig.length !== table.qrSignature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(providedSig), Buffer.from(table.qrSignature));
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
