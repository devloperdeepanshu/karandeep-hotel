const PDFDocument = require('pdfkit');
const { generateQrBuffer, buildDineInUrl } = require('./qrToken');

function formatCurrency(amount) {
  const num = Number(amount || 0);
  return `Rs. ${num.toFixed(2)}`;
}

async function generateTableQrPdf(tables, settings, baseUrl) {
  const doc = new PDFDocument({ size: 'A4', margin: 36, bufferPages: true });
  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));

  const sortedTables = [...tables].sort((a, b) => a.tableNumber - b.tableNumber);
  const cardsPerPage = 4; // 2x2 luxury printable table tent cards per A4 page
  const cardWidth = 250;
  const cardHeight = 355;
  const startX = 40;
  const startY = 42;
  const gapX = 24;
  const gapY = 24;

  for (let i = 0; i < sortedTables.length; i += 1) {
    if (i > 0 && i % cardsPerPage === 0) {
      doc.addPage();
    }
    const indexOnPage = i % cardsPerPage;
    const col = indexOnPage % 2;
    const row = Math.floor(indexOnPage / 2);
    const x = startX + col * (cardWidth + gapX);
    const y = startY + row * (cardHeight + gapY);
    const table = sortedTables[i];

    // Outer card border (Deep Burgundy + Champagne Gold double accent)
    doc.save();
    doc.rect(x, y, cardWidth, cardHeight).fill('#F8F4EC');
    doc.lineWidth(2).strokeColor('#651C32').rect(x, y, cardWidth, cardHeight).stroke();
    doc.lineWidth(0.75).strokeColor('#C8A66A').rect(x + 6, y + 6, cardWidth - 12, cardHeight - 12).stroke();

    // Header band
    doc.rect(x + 6, y + 6, cardWidth - 12, 58).fill('#3B1020');
    doc
      .fillColor('#C8A66A')
      .font('Helvetica-Bold')
      .fontSize(15)
      .text(settings?.restaurantName || 'KARANDEEP', x + 12, y + 18, {
        width: cardWidth - 24,
        align: 'center',
      });
    doc
      .fillColor('#F8F4EC')
      .font('Helvetica')
      .fontSize(7.5)
      .text(settings?.tagline || 'An Experience Beyond Dining.', x + 12, y + 38, {
        width: cardWidth - 24,
        align: 'center',
      });

    // Table badge
    const tableLabel = `TABLE ${String(table.tableNumber).padStart(2, '0')}`;
    doc.rect(x + 48, y + 76, cardWidth - 96, 28).fill('#651C32');
    doc
      .fillColor('#F8F4EC')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text(tableLabel, x + 48, y + 84, {
        width: cardWidth - 96,
        align: 'center',
      });

    // QR Code image
    const qrBuffer = await generateQrBuffer(table.qrToken, baseUrl);
    const qrSize = 152;
    const qrX = x + (cardWidth - qrSize) / 2;
    const qrY = y + 116;
    doc.lineWidth(1).strokeColor('#C8A66A').rect(qrX - 5, qrY - 5, qrSize + 10, qrSize + 10).stroke();
    doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

    // Scan prompt
    doc
      .fillColor('#24201F')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text('SCAN TO VIEW MENU & ORDER', x + 16, y + 284, {
        width: cardWidth - 32,
        align: 'center',
      });
    doc
      .fillColor('#651C32')
      .font('Helvetica')
      .fontSize(8)
      .text('Instant Table Ordering • Freshly Prepared', x + 16, y + 299, {
        width: cardWidth - 32,
        align: 'center',
      });

    // Address footer inside card
    doc
      .fillColor('#5A524F')
      .font('Helvetica')
      .fontSize(6.5)
      .text(
        `${settings?.address || 'SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar'}`,
        x + 14,
        y + 322,
        { width: cardWidth - 28, align: 'center' }
      );
    doc
      .fillColor('#8B7355')
      .fontSize(6)
      .text(buildDineInUrl(table.qrToken, baseUrl), x + 14, y + 336, {
        width: cardWidth - 28,
        align: 'center',
        lineBreak: false,
        ellipsis: true,
      });

    doc.restore();
  }

  doc.end();
  return new Promise((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

async function generateInvoicePdf(order, settings) {
  const doc = new PDFDocument({ size: 'A4', margin: 42 });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));

  // Header
  doc.rect(42, 36, 511, 74).fill('#3B1020');
  doc
    .fillColor('#C8A66A')
    .font('Helvetica-Bold')
    .fontSize(20)
    .text(settings?.restaurantName || 'KARANDEEP', 56, 48);
  doc
    .fillColor('#F8F4EC')
    .font('Helvetica')
    .fontSize(9)
    .text(settings?.tagline || 'An Experience Beyond Dining.', 56, 72)
    .text(settings?.address || 'SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar, Haryana', 56, 85);

  doc
    .fillColor('#F8F4EC')
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(order.taxAmount > 0 ? 'TAX INVOICE' : 'ORDER BILL', 380, 50, { width: 158, align: 'right' });
  doc
    .font('Helvetica')
    .fontSize(9)
    .text(`Ph: ${(settings?.phones || ['01662-270222', '89293-21444']).join(', ')}`, 340, 68, {
      width: 198,
      align: 'right',
    });
  if (settings?.gstNumber) {
    doc.text(`GSTIN: ${settings.gstNumber}`, 340, 82, { width: 198, align: 'right' });
  }

  // Invoice & Customer Metadata
  let y = 128;
  doc.fillColor('#24201F').font('Helvetica-Bold').fontSize(10);
  doc.text(`Order No: ${order.orderNumber}`, 42, y);
  doc.text(
    `Type: ${order.orderType === 'DINE_IN' ? `DINE-IN (Table ${String(order.tableNumber || '').padStart(2, '0')})` : 'HOME DELIVERY'}`,
    320,
    y,
    { width: 233, align: 'right' }
  );

  y += 16;
  doc.font('Helvetica').fontSize(9);
  doc.text(`Date: ${new Date(order.createdAt).toLocaleString('en-IN')}`, 42, y);
  doc.text(`Status: ${order.status} | Payment: ${order.paymentMethod} (${order.paymentStatus})`, 260, y, {
    width: 293,
    align: 'right',
  });

  y += 18;
  doc.lineWidth(0.5).strokeColor('#C8A66A').moveTo(42, y).lineTo(553, y).stroke();
  y += 10;

  doc.font('Helvetica-Bold').fontSize(9.5).text('Guest / Delivery Details', 42, y);
  y += 14;
  doc.font('Helvetica').fontSize(9);
  doc.text(`Name: ${order.customerInfo?.name || 'Guest'}`, 42, y);
  if (order.customerInfo?.phone) {
    doc.text(`Mobile: ${order.customerInfo.phone}`, 280, y);
  }
  if (order.orderType === 'HOME_DELIVERY' && order.customerInfo?.address) {
    y += 14;
    doc.text(`Address: ${order.customerInfo.address}`, 42, y, { width: 511 });
  }

  y += 24;
  // Table header
  doc.rect(42, y, 511, 22).fill('#651C32');
  doc.fillColor('#F8F4EC').font('Helvetica-Bold').fontSize(9);
  doc.text('#', 50, y + 6, { width: 24 });
  doc.text('Item', 78, y + 6, { width: 245 });
  doc.text('Rate', 330, y + 6, { width: 65, align: 'right' });
  doc.text('Qty', 405, y + 6, { width: 45, align: 'right' });
  doc.text('Amount', 460, y + 6, { width: 85, align: 'right' });

  y += 28;
  doc.fillColor('#24201F').font('Helvetica').fontSize(9);

  order.items.forEach((item, idx) => {
    if (y > 720) {
      doc.addPage();
      y = 48;
    }
    const label = item.variantLabel ? `${item.nameSnapshot} (${item.variantLabel})` : item.nameSnapshot;
    doc.text(String(idx + 1), 50, y, { width: 24 });
    doc.text(label, 78, y, { width: 245 });
    doc.text(formatCurrency(item.priceSnapshot), 330, y, { width: 65, align: 'right' });
    doc.text(String(item.quantity), 405, y, { width: 45, align: 'right' });
    doc.text(formatCurrency(item.lineTotal), 460, y, { width: 85, align: 'right' });
    y += 18;
    doc.lineWidth(0.3).strokeColor('#E5DDD0').moveTo(42, y - 3).lineTo(553, y - 3).stroke();
  });

  y += 10;
  const summaryX = 350;
  doc.font('Helvetica').fontSize(9.5);
  doc.text('Subtotal:', summaryX, y, { width: 100 });
  doc.text(formatCurrency(order.subtotal), 460, y, { width: 85, align: 'right' });

  if (order.discountAmount > 0) {
    y += 16;
    doc.text('Discount:', summaryX, y, { width: 100 });
    doc.text(`-${formatCurrency(order.discountAmount)}`, 460, y, { width: 85, align: 'right' });
  }

  if (order.deliveryCharge > 0) {
    y += 16;
    doc.text('Delivery Charge:', summaryX, y, { width: 100 });
    doc.text(formatCurrency(order.deliveryCharge), 460, y, { width: 85, align: 'right' });
  }

  if (order.taxAmount > 0) {
    y += 16;
    doc.text(`GST (${order.taxRate}%):`, summaryX, y, { width: 100 });
    doc.text(formatCurrency(order.taxAmount), 460, y, { width: 85, align: 'right' });
  }

  y += 20;
  doc.rect(summaryX - 8, y - 4, 211, 24).fill('#EEE5D8');
  doc.fillColor('#3B1020').font('Helvetica-Bold').fontSize(11);
  doc.text('Grand Total:', summaryX, y + 2, { width: 100 });
  doc.text(formatCurrency(order.grandTotal), 460, y + 2, { width: 85, align: 'right' });

  y += 46;
  doc
    .fillColor('#5A524F')
    .font('Helvetica')
    .fontSize(8.5)
    .text(settings?.invoiceFooterNote || 'Thank you for dining with KaranDeep.', 42, y, {
      width: 511,
      align: 'center',
    });

  doc.end();
  return new Promise((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

async function generateSessionInvoicePdf(session, orders, settings) {
  const validOrders = (orders || []).filter((o) => o.status !== 'Cancelled');
  const mergedItems = [];
  let subtotal = 0;
  let discountAmount = 0;
  let taxAmount = 0;
  let grandTotal = 0;
  let taxRate = 0;

  validOrders.forEach((o) => {
    subtotal += Number(o.subtotal || 0);
    discountAmount += Number(o.discountAmount || 0);
    taxAmount += Number(o.taxAmount || 0);
    grandTotal += Number(o.grandTotal || 0);
    if (o.taxRate) taxRate = o.taxRate;
    (o.items || []).forEach((it) => mergedItems.push(it));
  });

  const primary = validOrders[0] || {};
  const syntheticOrder = {
    orderNumber: validOrders.map((o) => o.orderNumber).join(', ') || session.sessionCode,
    orderType: 'DINE_IN',
    tableNumber: session.tableNumber,
    createdAt: session.closedAt || session.openedAt || new Date(),
    status: 'Completed',
    paymentMethod: primary.paymentMethod || 'CASH',
    paymentStatus: session.paymentStatus || 'PAID',
    customerInfo: primary.customerInfo || { name: `Table ${String(session.tableNumber || '').padStart(2, '0')} Guest` },
    items: mergedItems,
    subtotal,
    discountAmount,
    deliveryCharge: 0,
    taxRate,
    taxAmount,
    grandTotal,
  };

  return generateInvoicePdf(syntheticOrder, settings);
}

async function generateAnalyticsReportPdf(reportData, settings) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));

  doc.rect(40, 36, 515, 62).fill('#3B1020');
  doc
    .fillColor('#C8A66A')
    .font('Helvetica-Bold')
    .fontSize(17)
    .text(`${settings?.restaurantName || 'KARANDEEP'} — BUSINESS REPORT`, 52, 48);
  doc
    .fillColor('#F8F4EC')
    .font('Helvetica')
    .fontSize(9)
    .text(
      `Period: ${reportData.periodLabel}  |  Generated: ${new Date().toLocaleString('en-IN')}`,
      52,
      72
    );

  let y = 116;
  const fin = reportData.financial || {};
  const ord = reportData.ordersSummary || {};

  doc.fillColor('#651C32').font('Helvetica-Bold').fontSize(12).text('Financial & Order Summary', 40, y);
  y += 18;
  doc.fillColor('#24201F').font('Helvetica').fontSize(9.5);
  const rows = [
    ['Total Orders', String(ord.totalOrders || 0)],
    ['Completed Orders', String(ord.completedOrders || 0)],
    ['Cancelled Orders', String(ord.cancelledOrders || 0)],
    ['Dine-In Orders', String(ord.dineInOrders || 0)],
    ['Home Delivery Orders', String(ord.deliveryOrders || 0)],
    ['Gross Revenue', formatCurrency(fin.grossRevenue)],
    ['Discounts', formatCurrency(fin.discounts)],
    ['Tax (GST) Collected', formatCurrency(fin.taxCollected)],
    ['Delivery Charges', formatCurrency(fin.deliveryCharges)],
    ['Net Sales (Excl. Tax)', formatCurrency(fin.netSales)],
    ['Average Order Value', formatCurrency(fin.averageOrderValue)],
  ];

  rows.forEach(([label, val]) => {
    doc.text(label, 44, y);
    doc.font('Helvetica-Bold').text(val, 350, y, { width: 195, align: 'right' });
    doc.font('Helvetica');
    y += 16;
    doc.lineWidth(0.3).strokeColor('#E5DDD0').moveTo(40, y - 2).lineTo(555, y - 2).stroke();
  });

  y += 14;
  doc.fillColor('#651C32').font('Helvetica-Bold').fontSize(12).text('Top Selling Dishes', 40, y);
  y += 18;
  doc.fillColor('#24201F').font('Helvetica-Bold').fontSize(9);
  doc.text('Dish Name', 44, y);
  doc.text('Qty Sold', 360, y, { width: 70, align: 'right' });
  doc.text('Revenue', 450, y, { width: 95, align: 'right' });
  y += 16;
  doc.font('Helvetica').fontSize(9);

  (reportData.topDishes || []).slice(0, 15).forEach((d) => {
    if (y > 740) {
      doc.addPage();
      y = 48;
    }
    doc.text(d.name, 44, y, { width: 300 });
    doc.text(String(d.quantitySold), 360, y, { width: 70, align: 'right' });
    doc.text(formatCurrency(d.revenue), 450, y, { width: 95, align: 'right' });
    y += 16;
  });

  doc.end();
  return new Promise((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

module.exports = {
  generateTableQrPdf,
  generateInvoicePdf,
  generateSessionInvoicePdf,
  generateAnalyticsReportPdf,
};
