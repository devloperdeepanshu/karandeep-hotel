import React, { useState, useEffect, useCallback } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Printer,
  Download,
  Calendar,
  TrendingUp,
  Users,
  IndianRupee,
} from 'lucide-react';
import api from '../../services/api';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR } from '../../utils/format';

function AdminAnalyticsPage() {
  const [range, setRange] = useState('30d');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const buildParams = useCallback(() => {
    const params = { range };
    if (range === 'month') params.month = selectedMonth;
    if (range === 'custom' && startDate && endDate) {
      params.startDate = startDate;
      params.endDate = endDate;
    }
    return params;
  }, [range, selectedMonth, startDate, endDate]);

  const loadAnalytics = useCallback(async () => {
    if (range === 'custom' && (!startDate || !endDate)) return;
    setLoading(true);
    try {
      const res = await api.get('/analytics/summary', { params: buildParams() });
      setData(res.data);
    } catch (_err) {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [range, startDate, endDate, buildParams]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  async function handleExport(format) {
    try {
      const res = await api.get('/analytics/export', {
        params: { ...buildParams(), format },
        responseType: 'blob',
      });
      const ext = format === 'excel' ? 'xlsx' : format;
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', `KaranDeep-Report-${range}.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (_err) {
      alert(`Failed to export ${format.toUpperCase()} report`);
    }
  }

  const fin = data?.financial || {};
  const ord = data?.ordersSummary || {};
  const cust = data?.customerAnalytics || {};
  const maxTrendRev = Math.max(1, ...(data?.salesTrend || []).map((t) => t.revenue));

  return (
    <div className="space-y-6">
      {/* Header + Export Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl text-wine">
            Business Analytics &amp; Reports
          </h1>
          <p className="text-xs text-charcoal/70 mt-1">
            Period: <strong>{data?.periodLabel || 'Loading...'}</strong> • Calculated live from MongoDB orders
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExport('excel')}
            className="px-3.5 py-2 bg-emerald-700 text-white hover:bg-emerald-800 text-xs uppercase tracking-wider font-semibold inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </button>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="px-3.5 py-2 border border-burgundy text-burgundy hover:bg-burgundy/5 text-xs uppercase tracking-wider font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            className="px-3.5 py-2 bg-burgundy text-ivory hover:bg-wine text-xs uppercase tracking-wider font-semibold inline-flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4" /> PDF Report
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 border border-gold/60 text-wine hover:bg-cream text-xs uppercase tracking-wider font-semibold inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> Print
          </button>
        </div>
      </div>

      {/* Timeframe Filters */}
      <div className="no-print bg-white border border-gold/35 p-4 flex flex-wrap items-center gap-2.5">
        <Calendar className="w-4 h-4 text-burgundy shrink-0" />
        {[
          ['today', 'Today'],
          ['yesterday', 'Yesterday'],
          ['7d', 'Last 7 Days'],
          ['30d', 'Last 30 Days'],
          ['monthly', 'This Month'],
          ['month', 'Select Month'],
          ['yearly', 'This Year'],
          ['custom', 'Custom Range'],
        ].map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setRange(k)}
            className={`px-3 py-1.5 text-xs font-semibold border ${
              range === k
                ? 'bg-wine text-gold border-wine'
                : 'bg-ivory/60 text-charcoal border-gold/30 hover:border-burgundy'
            }`}
          >
            {lbl}
          </button>
        ))}

        {range === 'month' && (
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-2.5 py-1.5 border border-burgundy text-xs"
          />
        )}

        {range === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-1.5 border border-gold/50 text-xs"
            />
            <span className="text-xs">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-1.5 border border-gold/50 text-xs"
            />
          </div>
        )}
      </div>

      {loading ? (
        <LuxuryLoader label="Aggregating MongoDB financial & dish analytics..." />
      ) : (
        <>
          {/* Financial Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-wine text-ivory border border-gold p-5">
              <p className="text-xs uppercase tracking-widest text-gold">Gross Revenue</p>
              <p className="font-serif text-3xl font-bold mt-1">{formatINR(fin.grossRevenue)}</p>
              <p className="text-xs text-ivory/75 mt-1">
                {ord.validOrders || 0} valid orders ({ord.cancelledOrders || 0} cancelled)
              </p>
            </div>
            <div className="bg-white border border-gold/40 p-5">
              <p className="text-xs uppercase tracking-widest text-burgundy">Net Sales (Excl. Tax)</p>
              <p className="font-serif text-3xl font-bold text-wine mt-1">{formatINR(fin.netSales)}</p>
              <p className="text-xs text-charcoal/65 mt-1">
                Avg Order: <strong>{formatINR(fin.averageOrderValue)}</strong>
              </p>
            </div>
            <div className="bg-white border border-gold/40 p-5">
              <p className="text-xs uppercase tracking-widest text-burgundy">GST &amp; Delivery</p>
              <p className="font-serif text-3xl font-bold text-wine mt-1">{formatINR(fin.taxCollected)}</p>
              <p className="text-xs text-charcoal/65 mt-1">
                Delivery fees: {formatINR(fin.deliveryCharges)} • Discounts: {formatINR(fin.discounts)}
              </p>
            </div>
            <div className="bg-white border border-gold/40 p-5">
              <p className="text-xs uppercase tracking-widest text-burgundy">Channel Split</p>
              <p className="font-serif text-2xl font-bold text-wine mt-1">
                {ord.dineInOrders || 0} Dine-In / {ord.deliveryOrders || 0} Delivery
              </p>
              <p className="text-xs text-charcoal/65 mt-1">
                Completed: {ord.completedOrders || 0}
              </p>
            </div>
          </div>

          {/* Payment Method & Sales Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white border border-gold/35 p-6 shadow-sm">
              <h2 className="font-serif text-2xl text-wine border-b border-gold/25 pb-2 mb-4 flex items-center gap-2">
                <IndianRupee className="w-5 h-5 text-burgundy" /> Payment Breakdown
              </h2>
              <div className="space-y-3 text-sm">
                {Object.entries(fin.paymentBreakdown || {}).map(([method, amt]) => (
                  <div key={method} className="flex justify-between border-b border-cream pb-2">
                    <span className="font-medium text-charcoal">{method}</span>
                    <span className="font-bold text-wine">{formatINR(amt)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white border border-gold/35 p-6 shadow-sm">
              <h2 className="font-serif text-2xl text-wine border-b border-gold/25 pb-2 mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-burgundy" /> Daily Revenue Trend
              </h2>
              {(data?.salesTrend || []).length === 0 ? (
                <p className="text-sm text-charcoal/60 py-10 text-center">
                  No orders recorded in this period.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-2">
                  {data.salesTrend.map((day) => (
                    <div key={day.date} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-charcoal">{day.date}</span>
                        <span className="text-burgundy font-semibold">
                          {day.orders} orders • {formatINR(day.revenue)}
                        </span>
                      </div>
                      <div className="h-2.5 bg-cream w-full">
                        <div
                          className="h-full bg-burgundy"
                          style={{ width: `${(day.revenue / maxTrendRev) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Dish & Category Analytics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gold/35 p-6 shadow-sm">
              <h2 className="font-serif text-2xl text-wine border-b border-gold/25 pb-2 mb-4">
                Top Selling &amp; Highest Revenue Dishes
              </h2>
              {(data?.highestRevenueDishes || []).length === 0 ? (
                <p className="text-sm text-charcoal/60 py-8 text-center">No dish data yet.</p>
              ) : (
                <div className="space-y-2.5 text-sm">
                  {data.highestRevenueDishes.slice(0, 10).map((d) => (
                    <div key={d.name} className="flex justify-between border-b border-cream pb-2">
                      <div>
                        <p className="font-medium text-charcoal">{d.name}</p>
                        <p className="text-[11px] text-charcoal/60">{d.category}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-wine">{formatINR(d.revenue)}</p>
                        <p className="text-[11px] text-charcoal/60">{d.quantitySold} qty</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-gold/35 p-6 shadow-sm">
              <h2 className="font-serif text-2xl text-wine border-b border-gold/25 pb-2 mb-4">
                Category-Wise Sales
              </h2>
              {(data?.categorySales || []).length === 0 ? (
                <p className="text-sm text-charcoal/60 py-8 text-center">No category sales yet.</p>
              ) : (
                <div className="space-y-2.5 text-sm">
                  {data.categorySales.map((c) => (
                    <div key={c.category} className="flex justify-between border-b border-cream pb-2">
                      <span className="font-medium text-charcoal">{c.category}</span>
                      <span className="font-bold text-wine">
                        {c.quantitySold} items • {formatINR(c.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Customer Analytics */}
          <div className="bg-white border border-gold/35 p-6 shadow-sm space-y-4">
            <h2 className="font-serif text-2xl text-wine border-b border-gold/25 pb-2 flex items-center gap-2">
              <Users className="w-5 h-5 text-burgundy" /> Customer Analytics
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
              <div className="bg-ivory border border-gold/30 p-4">
                <p className="text-xs uppercase text-charcoal/65">Total Customers</p>
                <p className="font-serif text-3xl font-bold text-wine">{cust.totalCustomers || 0}</p>
              </div>
              <div className="bg-ivory border border-gold/30 p-4">
                <p className="text-xs uppercase text-charcoal/65">Repeat Customers</p>
                <p className="font-serif text-3xl font-bold text-burgundy">{cust.repeatCustomers || 0}</p>
              </div>
              <div className="bg-ivory border border-gold/30 p-4">
                <p className="text-xs uppercase text-charcoal/65">New in Period</p>
                <p className="font-serif text-3xl font-bold text-emerald-800">{cust.newCustomers || 0}</p>
              </div>
            </div>

            {(cust.topCustomers || []).length > 0 && (
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-sm text-left">
                  <thead className="bg-cream text-wine text-xs uppercase">
                    <tr>
                      <th className="p-2.5">Customer</th>
                      <th className="p-2.5">Mobile</th>
                      <th className="p-2.5">Orders</th>
                      <th className="p-2.5 text-right">Lifetime Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream">
                    {cust.topCustomers.map((c) => (
                      <tr key={c._id}>
                        <td className="p-2.5 font-medium">{c.name}</td>
                        <td className="p-2.5 text-charcoal/70">{c.phone}</td>
                        <td className="p-2.5 font-semibold text-burgundy">{c.totalOrders}</td>
                        <td className="p-2.5 text-right font-bold text-wine">{formatINR(c.totalSpent)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default AdminAnalyticsPage;
