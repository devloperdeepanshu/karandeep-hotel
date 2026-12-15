const PDFDocument = require('pdfkit');
const { generateQrBuffer, buildDineInUrl } = require('./qrToken');

function formatCurrency(amount) {
  const num = Number(amount || 0);
  return `Rs. ${num.toFixed(2)}`;
}

async function generateTableQrPdf(tables, settings, baseUrl) {
  const doc = new PDFDocument({ size: 'A4', margin: 30, bufferPages: true });
  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));

  const sortedTables = [...tables].sort((a, b) => a.tableNumber - b.tableNumber);
  const cardsPerPage = 4; // 2x2 luxury printable table tent cards per A4 page
  const cardWidth = 256;
  const cardHeight = 368;
  const startX = 34;
  const startY = 36;
  const gapX = 22;
  const gapY = 24;

  const brandName = settings?.restaurantName || 'KARANDEEP';
  const tagline = settings?.tagline || 'An Experience Beyond Dining.';
  const addressLine = settings?.address || 'SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar';
  const phonesLine = (settings?.phones || ['01662-270222', '89293-21444']).join('  •  ');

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

    doc.save();

    // Soft outer ivory card with royal wine + champagne gold double frame
    doc.roundedRect(x, y, cardWidth, cardHeight, 14).fill('#F8F4EC');
    doc.lineWidth(2).strokeColor('#3B1020').roundedRect(x, y, cardWidth, cardHeight, 14).stroke();
    doc.lineWidth(0.9).strokeColor('#C8A66A').roundedRect(x + 6, y + 6, cardWidth - 12, cardHeight - 12, 10).stroke();

    // Luxury Dark Wine Crown Banner
    doc.roundedRect(x + 10, y + 10, cardWidth - 20, 62, 8).fill('#3B1020');
    doc
      .fillColor('#C8A66A')
      .font('Helvetica-Bold')
      .fontSize(7)
      .text('PURE VEG FINE DINING  •  HISAR', x + 14, y + 18, {
        width: cardWidth - 28,
        align: 'center',
      });
    doc
      .fillColor('#F8F4EC')
      .font('Helvetica-Bold')
      .fontSize(17)
      .text(brandName, x + 14, y + 29, {
        width: cardWidth - 28,
        align: 'center',
      });
    doc
      .fillColor('#C8A66A')
      .font('Helvetica-Oblique')
      .fontSize(8)
      .text(tagline, x + 14, y + 51, {
        width: cardWidth - 28,
        align: 'center',
      });

    // Gold ornament line & diamond below crown
    const midX = x + cardWidth / 2;
    doc.lineWidth(0.8).strokeColor('#C8A66A').moveTo(x + 28, y + 81).lineTo(midX - 10, y + 81).stroke();
    doc.moveTo(midX + 10, y + 81).lineTo(x + cardWidth - 28, y + 81).stroke();
    doc
      .polygon([midX, y + 77], [midX + 5, y + 81], [midX, y + 85], [midX - 5, y + 81])
      .fill('#C8A66A');

    // Table Pill Medallion
    const tableLabel = `TABLE ${String(table.tableNumber).padStart(2, '0')}`;
    doc.roundedRect(x + 52, y + 91, cardWidth - 104, 28, 14).fill('#651C32');
    doc.lineWidth(1).strokeColor('#C8A66A').roundedRect(x + 52, y + 91, cardWidth - 104, 28, 14).stroke();
    doc
      .fillColor('#F8F4EC')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text(tableLabel, x + 52, y + 99, {
        width: cardWidth - 104,
        align: 'center',
      });

    // White QR Mat with double Champagne Gold bezel
    const qrBuffer = await generateQrBuffer(table.qrToken, baseUrl);
    const qrSize = 148;
    const qrX = x + (cardWidth - qrSize) / 2;
    const qrY = y + 130;
    doc.roundedRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 10).fill('#FFFFFF');
    doc.lineWidth(1.2).strokeColor('#C8A66A').roundedRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 10).stroke();
    doc.lineWidth(0.5).strokeColor('#651C32').roundedRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 7).stroke();
    doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

    // 3-Step Strip inside Cream Pill
    doc.roundedRect(x + 18, y + 294, cardWidth - 36, 36, 8).fill('#EEE5D8');
    doc
      .fillColor('#3B1020')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text('SCAN QR TO EXPLORE MENU & ORDER', x + 20, y + 301, {
        width: cardWidth - 40,
        align: 'center',
      });
    doc
      .fillColor('#651C32')
      .font('Helvetica')
      .fontSize(7.5)
      .text('1. Scan Camera   •   2. Select Dishes   •   3. Fresh Served', x + 20, y + 316, {
        width: cardWidth - 40,
        align: 'center',
      });

    // Address & Contact Footer
    doc
      .fillColor('#5A524F')
      .font('Helvetica')
      .fontSize(6.5)
      .text(addressLine, x + 16, y + 337, { width: cardWidth - 32, align: 'center', lineBreak: false, ellipsis: true });
    doc
      .fillColor('#3B1020')
      .font('Helvetica-Bold')
      .fontSize(7)
      .text(`Desk: ${phonesLine}`, x + 16, y + 349, { width: cardWidth - 32, align: 'center' });

    doc.restore();
  }

  doc.end();
  return new Promise((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

async function generateInvoicePdf(order, settings) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));

  const pageLeft = 36;
  const pageWidth = 523;
  const isPaid = order.paymentStatus === 'PAID';

  // Outer Luxury Ivory-Gold Page Border
  doc.rect(22, 22, 551, 798).lineWidth(1.5).strokeColor('#3B1020').stroke();
  doc.rect(26, 26, 543, 790).lineWidth(0.6).strokeColor('#C8A66A').stroke();

  // Royal Dark Wine Header Banner
  doc.roundedRect(pageLeft, 36, pageWidth, 86, 10).fill('#3B1020');
  doc.rect(pageLeft, 117, pageWidth, 3).fill('#C8A66A');

  doc
    .fillColor('#C8A66A')
    .font('Helvetica-Bold')
    .fontSize(7.5)
    .text('FINE PURE-VEG DINING & HOSPITALITY', pageLeft + 18, 46);
  doc
    .fillColor('#F8F4EC')
    .font('Helvetica-Bold')
    .fontSize(22)
    .text(settings?.restaurantName || 'KARANDEEP', pageLeft + 18, 57);
  doc
    .fillColor('#EEE5D8')
    .font('Helvetica-Oblique')
    .fontSize(8.5)
    .text(settings?.tagline || 'An Experience Beyond Dining.', pageLeft + 18, 83);
  doc
    .fillColor('#C8A66A')
    .font('Helvetica')
    .fontSize(8)
    .text(
      settings?.address || 'SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar, Haryana',
      pageLeft + 18,
      97
    );

  // Right Side Invoice Badge & Phones
  doc.roundedRect(pageLeft + pageWidth - 156, 46, 140, 22, 11).fill('#651C32');
  doc.lineWidth(0.75).strokeColor('#C8A66A').roundedRect(pageLeft + pageWidth - 156, 46, 140, 22, 11).stroke();
  doc
    .fillColor('#C8A66A')
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(order.taxAmount > 0 ? 'TAX INVOICE' : 'OFFICIAL BILL', pageLeft + pageWidth - 156, 52, {
      width: 140,
      align: 'center',
    });

  doc
    .fillColor('#F8F4EC')
    .font('Helvetica')
    .fontSize(8)
    .text(`Ph: ${(settings?.phones || ['01662-270222', '89293-21444']).join(', ')}`, pageLeft + pageWidth - 210, 76, {
      width: 194,
      align: 'right',
    });
  if (settings?.gstNumber) {
    doc.text(`GSTIN: ${settings.gstNumber}`, pageLeft + pageWidth - 210, 90, {
      width: 194,
      align: 'right',
    });
  }

  // Metadata + Guest Card Box
  let y = 136;
  const addressText =
    order.orderType === 'HOME_DELIVERY' && order.customerInfo?.address
      ? `Address: ${order.customerInfo.address}`
      : '';
  const guestCardHeight = addressText ? 84 : 66;

  doc.roundedRect(pageLeft, y, pageWidth, guestCardHeight, 8).fill('#F8F4EC');
  doc.lineWidth(0.75).strokeColor('#C8A66A').roundedRect(pageLeft, y, pageWidth, guestCardHeight, 8).stroke();

  const orderModeStr =
    order.orderType === 'DINE_IN'
      ? `DINE-IN  •  TABLE ${String(order.tableNumber || '').padStart(2, '0')}`
      : 'HOME DELIVERY';

  doc.fillColor('#3B1020').font('Helvetica-Bold').fontSize(10.5);
  doc.text(`Order No: ${order.orderNumber}`, pageLeft + 14, y + 11, { width: 260 });
  doc.text(orderModeStr, pageLeft + 270, y + 11, { width: 239, align: 'right' });

  doc.fillColor('#24201F').font('Helvetica').fontSize(8.5);
  doc.text(`Date: ${new Date(order.createdAt).toLocaleString('en-IN')}`, pageLeft + 14, y + 27);
  doc.text(`Payment: ${order.paymentMethod || 'CASH'} (${order.paymentStatus || 'PENDING'})`, pageLeft + 270, y + 27, {
    width: 239,
    align: 'right',
  });

  doc.lineWidth(0.5).strokeColor('#DFD2BF').moveTo(pageLeft + 14, y + 42).lineTo(pageLeft + pageWidth - 14, y + 42).stroke();

  doc.fillColor('#651C32').font('Helvetica-Bold').fontSize(8.5);
  doc.text(`Guest: ${order.customerInfo?.name || 'KaranDeep Guest'}`, pageLeft + 14, y + 48, { width: 260 });
  if (order.customerInfo?.phone) {
    doc.text(`Mobile: ${order.customerInfo.phone}`, pageLeft + 270, y + 48, { width: 239, align: 'right' });
  }
  if (addressText) {
    doc.fillColor('#24201F').font('Helvetica').fontSize(8);
    doc.text(addressText, pageLeft + 14, y + 63, { width: pageWidth - 28, lineBreak: false, ellipsis: true });
  }

  y += guestCardHeight + 16;

  // Table Header
  doc.roundedRect(pageLeft, y, pageWidth, 24, 6).fill('#651C32');
  doc.fillColor('#F8F4EC').font('Helvetica-Bold').fontSize(9);
  doc.text('#', pageLeft + 10, y + 7, { width: 24 });
  doc.text('Dish / Item Description', pageLeft + 36, y + 7, { width: 255 });
  doc.text('Rate', pageLeft + 298, y + 7, { width: 65, align: 'right' });
  doc.text('Qty', pageLeft + 370, y + 7, { width: 42, align: 'right' });
  doc.text('Amount', pageLeft + 420, y + 7, { width: 91, align: 'right' });

  y += 28;
  (order.items || []).forEach((item, idx) => {
    if (y > 685) {
      doc.addPage();
      doc.rect(22, 22, 551, 798).lineWidth(1.5).strokeColor('#3B1020').stroke();
      doc.rect(26, 26, 543, 790).lineWidth(0.6).strokeColor('#C8A66A').stroke();
      y = 44;
    }
    if (idx % 2 === 0) {
      doc.rect(pageLeft, y - 2, pageWidth, 20).fill('#FBF8F2');
    }
    const label = item.variantLabel ? `${item.nameSnapshot} (${item.variantLabel})` : item.nameSnapshot;
    doc.fillColor('#24201F').font('Helvetica').fontSize(9);
    doc.text(String(idx + 1), pageLeft + 10, y + 3, { width: 24 });
    doc.font('Helvetica-Bold').text(label, pageLeft + 36, y + 3, { width: 255, lineBreak: false, ellipsis: true });
    doc.font('Helvetica').text(formatCurrency(item.priceSnapshot), pageLeft + 298, y + 3, { width: 65, align: 'right' });
    doc.text(String(item.quantity), pageLeft + 370, y + 3, { width: 42, align: 'right' });
    doc.font('Helvetica-Bold').text(formatCurrency(item.lineTotal), pageLeft + 420, y + 3, { width: 91, align: 'right' });
    y += 20;
    doc.lineWidth(0.35).strokeColor('#EADFD0').moveTo(pageLeft, y).lineTo(pageLeft + pageWidth, y).stroke();
  });

  y += 16;

  // Paid Stamp on left + Summary Box on right
  if (isPaid) {
    doc.save();
    doc.roundedRect(pageLeft + 14, y + 8, 128, 32, 8).lineWidth(1.5).strokeColor('#15803D').stroke();
    doc.fillColor('#15803D').font('Helvetica-Bold').fontSize(11).text('PAID & SETTLED', pageLeft + 14, y + 19, {
      width: 128,
      align: 'center',
    });
    doc.restore();
  }

  const summaryX = pageLeft + 275;
  const summaryWidth = pageWidth - 275;

  doc.fillColor('#24201F').font('Helvetica').fontSize(9.5);
  doc.text('Subtotal:', summaryX + 10, y, { width: 115 });
  doc.text(formatCurrency(order.subtotal), summaryX + 130, y, { width: 108, align: 'right' });

  if (order.discountAmount > 0) {
    y += 16;
    doc.fillColor('#15803D');
    doc.text('Discount:', summaryX + 10, y, { width: 115 });
    doc.text(`-${formatCurrency(order.discountAmount)}`, summaryX + 130, y, { width: 108, align: 'right' });
    doc.fillColor('#24201F');
  }

  if (order.deliveryCharge > 0) {
    y += 16;
    doc.text('Delivery Charge:', summaryX + 10, y, { width: 115 });
    doc.text(formatCurrency(order.deliveryCharge), summaryX + 130, y, { width: 108, align: 'right' });
  }

  if (order.taxAmount > 0) {
    y += 16;
    doc.text(`GST (${order.taxRate}%):`, summaryX + 10, y, { width: 115 });
    doc.text(formatCurrency(order.taxAmount), summaryX + 130, y, { width: 108, align: 'right' });
  }

  y += 22;
  doc.roundedRect(summaryX, y - 5, summaryWidth, 28, 7).fill('#3B1020');
  doc.fillColor('#C8A66A').font('Helvetica-Bold').fontSize(11);
  doc.text(isPaid ? 'Total Paid:' : 'Grand Total:', summaryX + 12, y + 4, { width: 115 });
  doc.fillColor('#F8F4EC').text(formatCurrency(order.grandTotal), summaryX + 130, y + 4, { width: 108, align: 'right' });

  // Luxury Footer Callout
  const footerY = Math.max(y + 52, 742);
  doc.lineWidth(0.75).strokeColor('#C8A66A').moveTo(pageLeft + 40, footerY).lineTo(pageLeft + pageWidth - 40, footerY).stroke();
  doc
    .fillColor('#3B1020')
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .text(settings?.invoiceFooterNote || 'Thank you for dining with KaranDeep — Hisar!', pageLeft, footerY + 10, {
      width: pageWidth,
      align: 'center',
    });
  doc
    .fillColor('#651C32')
    .font('Helvetica')
    .fontSize(7.5)
    .text('We look forward to welcoming you again soon.', pageLeft, footerY + 25, {
      width: pageWidth,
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
