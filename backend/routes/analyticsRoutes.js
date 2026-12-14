const express = require('express');
const ExcelJS = require('exceljs');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const MenuItem = require('../models/MenuItem');
const RestaurantSettings = require('../models/RestaurantSettings');
const { requireAdminAuth, requireRoles } = require('../middleware/auth');
const { generateAnalyticsReportPdf } = require('../utils/pdfGenerator');

const router = express.Router();
router.use(requireAdminAuth, requireRoles('OWNER', 'MANAGER'));

function resolveDateRange(query) {
  const { range = '30d', month, startDate, endDate } = query;
  const now = new Date();
  let start;
  let end = new Date(now);
  end.setHours(23, 59, 59, 999);
  let periodLabel = 'Last 30 Days';

  if (range === 'today') {
    start = new Date(now);
    start.setHours(0, 0, 0, 0);
    periodLabel = 'Today';
  } else if (range === 'yesterday') {
    start = new Date(now);
    start.setDate(start.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    end = new Date(start);
    end.setHours(23, 59, 59, 999);
    periodLabel = 'Yesterday';
  } else if (range === '7d') {
    start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    periodLabel = 'Last 7 Days';
  } else if (range === '30d') {
    start = new Date(now);
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    periodLabel = 'Last 30 Days';
  } else if (range === 'month' && month) {
    const [yr, mo] = String(month).split('-').map(Number);
    if (yr && mo) {
      start = new Date(yr, mo - 1, 1, 0, 0, 0, 0);
      end = new Date(yr, mo, 0, 23, 59, 59, 999);
      periodLabel = start.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    }
  } else if (range === 'monthly') {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    periodLabel = start.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  } else if (range === 'yearly') {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    periodLabel = `Year ${now.getFullYear()}`;
  } else if (range === 'custom' && startDate && endDate) {
    start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    periodLabel = `${startDate} to ${endDate}`;
  }

  if (!start || Number.isNaN(start.getTime())) {
    start = new Date(now);
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
  }

  return { start, end, periodLabel };
}

async function computeAnalytics(query) {
  const { start, end, periodLabel } = resolveDateRange(query);
  const matchRange = { createdAt: { $gte: start, $lte: end } };

  const orders = await Order.find(matchRange).sort({ createdAt: 1 }).lean();

  const validOrders = orders.filter((o) => o.status !== 'Cancelled');
  const completedOrders = orders.filter((o) => o.status === 'Completed');
  const cancelledOrders = orders.filter((o) => o.status === 'Cancelled');
  const pendingOrders = orders.filter((o) => ['New Order', 'Accepted'].includes(o.status));
  const preparingOrders = orders.filter((o) => ['Preparing', 'Ready', 'Out for Delivery'].includes(o.status));
  const dineInOrders = validOrders.filter((o) => o.orderType === 'DINE_IN');
  const deliveryOrders = validOrders.filter((o) => o.orderType === 'HOME_DELIVERY');

  const grossRevenue = validOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
  const discounts = validOrders.reduce((s, o) => s + Number(o.discountAmount || 0), 0);
  const taxCollected = validOrders.reduce((s, o) => s + Number(o.taxAmount || 0), 0);
  const deliveryCharges = validOrders.reduce((s, o) => s + Number(o.deliveryCharge || 0), 0);
  const netSales = validOrders.reduce((s, o) => s + Number(o.subtotal || 0) - Number(o.discountAmount || 0), 0);
  const averageOrderValue = validOrders.length > 0 ? grossRevenue / validOrders.length : 0;

  // Payment breakdown from orders
  const paymentBreakdown = { CASH: 0, UPI: 0, CARD: 0, ONLINE: 0, PENDING: 0 };
  validOrders.forEach((o) => {
    if (o.paymentStatus === 'PAID') {
      const m = o.paymentMethod in paymentBreakdown ? o.paymentMethod : 'CASH';
      paymentBreakdown[m] += Number(o.grandTotal || 0);
    } else {
      paymentBreakdown.PENDING += Number(o.grandTotal || 0);
    }
  });

  // Daily trend
  const trendMap = new Map();
  validOrders.forEach((o) => {
    const dayKey = new Date(o.createdAt).toISOString().slice(0, 10);
    const cur = trendMap.get(dayKey) || { date: dayKey, revenue: 0, orders: 0, dineIn: 0, delivery: 0 };
    cur.revenue += Number(o.grandTotal || 0);
    cur.orders += 1;
    if (o.orderType === 'DINE_IN') cur.dineIn += 1;
    else cur.delivery += 1;
    trendMap.set(dayKey, cur);
  });
  const salesTrend = Array.from(trendMap.values()).map((d) => ({
    ...d,
    revenue: Math.round(d.revenue * 100) / 100,
  }));

  // Peak ordering hours (0..23)
  const hourBuckets = Array.from({ length: 24 }, (_, h) => ({
    hour: `${String(h).padStart(2, '0')}:00`,
    orders: 0,
    revenue: 0,
  }));
  validOrders.forEach((o) => {
    const hr = new Date(o.createdAt).getHours();
    hourBuckets[hr].orders += 1;
    hourBuckets[hr].revenue += Number(o.grandTotal || 0);
  });

  // Dish & Category analytics
  const dishMap = new Map();
  const catMap = new Map();
  validOrders.forEach((o) => {
    (o.items || []).forEach((it) => {
      const dishKey = it.nameSnapshot;
      const dEntry = dishMap.get(dishKey) || {
        name: it.nameSnapshot,
        category: it.categorySnapshot || 'General',
        quantitySold: 0,
        revenue: 0,
      };
      dEntry.quantitySold += Number(it.quantity || 0);
      dEntry.revenue += Number(it.lineTotal || 0);
      dishMap.set(dishKey, dEntry);

      const catKey = it.categorySnapshot || 'General';
      const cEntry = catMap.get(catKey) || { category: catKey, quantitySold: 0, revenue: 0 };
      cEntry.quantitySold += Number(it.quantity || 0);
      cEntry.revenue += Number(it.lineTotal || 0);
      catMap.set(catKey, cEntry);
    });
  });

  const allDishesStats = Array.from(dishMap.values()).map((d) => ({
    ...d,
    revenue: Math.round(d.revenue * 100) / 100,
  }));
  const topDishes = [...allDishesStats].sort((a, b) => b.quantitySold - a.quantitySold).slice(0, 15);
  const highestRevenueDishes = [...allDishesStats].sort((a, b) => b.revenue - a.revenue).slice(0, 15);

  // Include active menu items with 0 orders in leastOrderedDishes
  const menuItems = await MenuItem.find({ isAvailable: true }).select('name categoryName').lean();
  const leastOrderedDishes = menuItems
    .map((m) => {
      const hit = dishMap.get(m.name);
      return {
        name: m.name,
        category: m.categoryName,
        quantitySold: hit ? hit.quantitySold : 0,
        revenue: hit ? Math.round(hit.revenue * 100) / 100 : 0,
      };
    })
    .sort((a, b) => a.quantitySold - b.quantitySold)
    .slice(0, 15);

  const categorySales = Array.from(catMap.values())
    .map((c) => ({ ...c, revenue: Math.round(c.revenue * 100) / 100 }))
    .sort((a, b) => b.revenue - a.revenue);

  // Customer analytics
  const [totalCustomers, repeatCustomers, newCustomersInPeriod, topCustomers] = await Promise.all([
    Customer.countDocuments(),
    Customer.countDocuments({ totalOrders: { $gt: 1 } }),
    Customer.countDocuments({ createdAt: { $gte: start, $lte: end } }),
    Customer.find().sort({ totalOrders: -1, totalSpent: -1 }).limit(15).lean(),
  ]);

  return {
    periodLabel,
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    ordersSummary: {
      totalOrders: orders.length,
      validOrders: validOrders.length,
      completedOrders: completedOrders.length,
      cancelledOrders: cancelledOrders.length,
      pendingOrders: pendingOrders.length,
      preparingOrders: preparingOrders.length,
      dineInOrders: dineInOrders.length,
      deliveryOrders: deliveryOrders.length,
    },
    financial: {
      grossRevenue: Math.round(grossRevenue * 100) / 100,
      discounts: Math.round(discounts * 100) / 100,
      taxCollected: Math.round(taxCollected * 100) / 100,
      deliveryCharges: Math.round(deliveryCharges * 100) / 100,
      netSales: Math.round(netSales * 100) / 100,
      averageOrderValue: Math.round(averageOrderValue * 100) / 100,
      paymentBreakdown: Object.fromEntries(
        Object.entries(paymentBreakdown).map(([k, v]) => [k, Math.round(v * 100) / 100])
      ),
    },
    salesTrend,
    peakHours: hourBuckets,
    topDishes,
    highestRevenueDishes,
    leastOrderedDishes,
    categorySales,
    customerAnalytics: {
      totalCustomers,
      repeatCustomers,
      newCustomers: newCustomersInPeriod,
      topCustomers,
    },
    ordersList: orders.slice(-200).reverse(),
  };
}

router.get('/summary', requireAdminAuth, async (req, res) => {
  try {
    const data = await computeAnalytics(req.query);
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ message: 'Failed to compute analytics', error: err.message });
  }
});

router.get('/export', requireAdminAuth, async (req, res) => {
  try {
    const format = String(req.query.format || 'csv').toLowerCase();
    const data = await computeAnalytics(req.query);
    const settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
    const safeLabel = data.periodLabel.replace(/[^a-zA-Z0-9_-]/g, '_');

    if (format === 'pdf') {
      const pdfBuffer = await generateAnalyticsReportPdf(data, settings);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="KaranDeep-Report-${safeLabel}.pdf"`);
      return res.send(pdfBuffer);
    }

    if (format === 'excel' || format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const summarySheet = workbook.addWorksheet('Summary');
      summarySheet.columns = [
        { header: 'Metric', key: 'metric', width: 30 },
        { header: 'Value', key: 'value', width: 22 },
      ];
      summarySheet.addRows([
        { metric: 'Period', value: data.periodLabel },
        { metric: 'Total Orders', value: data.ordersSummary.totalOrders },
        { metric: 'Completed Orders', value: data.ordersSummary.completedOrders },
        { metric: 'Cancelled Orders', value: data.ordersSummary.cancelledOrders },
        { metric: 'Dine-In Orders', value: data.ordersSummary.dineInOrders },
        { metric: 'Home Delivery Orders', value: data.ordersSummary.deliveryOrders },
        { metric: 'Gross Revenue (INR)', value: data.financial.grossRevenue },
        { metric: 'Discounts (INR)', value: data.financial.discounts },
        { metric: 'Tax Collected (INR)', value: data.financial.taxCollected },
        { metric: 'Delivery Charges (INR)', value: data.financial.deliveryCharges },
        { metric: 'Net Sales (INR)', value: data.financial.netSales },
        { metric: 'Average Order Value (INR)', value: data.financial.averageOrderValue },
      ]);

      const ordersSheet = workbook.addWorksheet('Orders');
      ordersSheet.columns = [
        { header: 'Order Number', key: 'orderNumber', width: 22 },
        { header: 'Date', key: 'createdAt', width: 22 },
        { header: 'Type', key: 'orderType', width: 16 },
        { header: 'Table', key: 'tableNumber', width: 10 },
        { header: 'Customer', key: 'customerName', width: 22 },
        { header: 'Phone', key: 'phone', width: 16 },
        { header: 'Status', key: 'status', width: 16 },
        { header: 'Payment Method', key: 'paymentMethod', width: 15 },
        { header: 'Payment Status', key: 'paymentStatus', width: 15 },
        { header: 'Subtotal', key: 'subtotal', width: 12 },
        { header: 'GST', key: 'taxAmount', width: 12 },
        { header: 'Delivery Fee', key: 'deliveryCharge', width: 12 },
        { header: 'Grand Total', key: 'grandTotal', width: 14 },
      ];
      data.ordersList.forEach((o) => {
        ordersSheet.addRow({
          orderNumber: o.orderNumber,
          createdAt: new Date(o.createdAt).toLocaleString('en-IN'),
          orderType: o.orderType,
          tableNumber: o.tableNumber || '-',
          customerName: o.customerInfo?.name || 'Guest',
          phone: o.customerInfo?.phone || '-',
          status: o.status,
          paymentMethod: o.paymentMethod,
          paymentStatus: o.paymentStatus,
          subtotal: o.subtotal,
          taxAmount: o.taxAmount,
          deliveryCharge: o.deliveryCharge,
          grandTotal: o.grandTotal,
        });
      });

      const dishSheet = workbook.addWorksheet('Top Dishes');
      dishSheet.columns = [
        { header: 'Dish Name', key: 'name', width: 32 },
        { header: 'Category', key: 'category', width: 22 },
        { header: 'Quantity Sold', key: 'quantitySold', width: 14 },
        { header: 'Revenue (INR)', key: 'revenue', width: 16 },
      ];
      dishSheet.addRows(data.topDishes);

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="KaranDeep-Report-${safeLabel}.xlsx"`);
      await workbook.xlsx.write(res);
      return res.end();
    }

    // Default CSV
    const csvRows = [
      ['Order Number', 'Date', 'Order Type', 'Table', 'Customer', 'Phone', 'Status', 'Payment', 'Subtotal', 'Tax', 'Delivery', 'Grand Total'].join(','),
    ];
    data.ordersList.forEach((o) => {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      csvRows.push(
        [
          esc(o.orderNumber),
          esc(new Date(o.createdAt).toISOString()),
          esc(o.orderType),
          esc(o.tableNumber || ''),
          esc(o.customerInfo?.name || 'Guest'),
          esc(o.customerInfo?.phone || ''),
          esc(o.status),
          esc(`${o.paymentMethod}:${o.paymentStatus}`),
          o.subtotal,
          o.taxAmount,
          o.deliveryCharge,
          o.grandTotal,
        ].join(',')
      );
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="KaranDeep-Report-${safeLabel}.csv"`);
    return res.send(csvRows.join('\n'));
  } catch (err) {
    return res.status(500).json({ message: 'Failed to export report', error: err.message });
  }
});

module.exports = router;
