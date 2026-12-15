import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  Clock,
  ChefHat,
  CheckCircle2,
  XCircle,
  Truck,
  UtensilsCrossed,
  TrendingUp,
  ArrowRight,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR } from '../../utils/format';

function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      const { data } = await api.get('/analytics/summary', { params: { range: 'today' } });
      setSummary(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load dashboard metrics. Please retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSummary(false);
    const socket = getSocket();
    socket.emit('join:admin');
    const onOrderChange = () => loadSummary(true);
    socket.on('order:new', onOrderChange);
    socket.on('order:updated', onOrderChange);
    return () => {
      socket.off('order:new', onOrderChange);
      socket.off('order:updated', onOrderChange);
    };
  }, [loadSummary]);

  if (loading && !summary) {
    return <LuxuryLoader label="Loading today's restaurant overview..." />;
  }

  const ord = summary?.ordersSummary || {};
  const fin = summary?.financial || {};
  const topDishes = summary?.topDishes || [];

  const kpis = [
    { label: "Today's Revenue", value: formatINR(fin.grossRevenue), icon: IndianRupee, accent: 'border-gold bg-wine text-ivory' },
    { label: "Today's Total Orders", value: ord.totalOrders || 0, icon: ShoppingBag, accent: 'border-gold/35 bg-white text-wine' },
    { label: 'New / Pending Orders', value: ord.pendingOrders || 0, icon: Clock, accent: 'border-amber-300 bg-amber-50 text-amber-950' },
    { label: 'In Kitchen / Active', value: ord.preparingOrders || 0, icon: ChefHat, accent: 'border-burgundy/30 bg-white text-burgundy' },
    { label: 'Completed Orders', value: ord.completedOrders || 0, icon: CheckCircle2, accent: 'border-emerald-300 bg-emerald-50 text-emerald-950' },
    { label: 'Cancelled Orders', value: ord.cancelledOrders || 0, icon: XCircle, accent: 'border-red-200 bg-red-50 text-red-900' },
    { label: 'Home Delivery Orders', value: ord.deliveryOrders || 0, icon: Truck, accent: 'border-gold/35 bg-white text-charcoal' },
    { label: 'Dine-In Orders', value: ord.dineInOrders || 0, icon: UtensilsCrossed, accent: 'border-gold/35 bg-white text-charcoal' },
    { label: 'Average Order Value', value: formatINR(fin.averageOrderValue), icon: TrendingUp, accent: 'border-gold/35 bg-white text-wine' },
  ];

  const peakHours = (summary?.peakHours || []).filter((h) => h.orders > 0);
  const maxHourOrders = Math.max(1, ...peakHours.map((h) => h.orders));

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-sans text-2xl sm:text-3xl font-extrabold text-wine">
            Restaurant Overview
          </h1>
          <p className="text-sm text-charcoal/70 mt-1">
            Live summary from today&apos;s orders — updates automatically
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => loadSummary(true)}
            className="px-4 py-2.5 rounded-full border border-gold/50 bg-white text-wine hover:bg-cream text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/admin/orders"
            className="px-5 py-2.5 rounded-full bg-burgundy text-ivory hover:bg-wine text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Open Live Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/admin/tables"
            className="px-5 py-2.5 rounded-full border-2 border-burgundy text-burgundy hover:bg-burgundy/5 text-xs font-extrabold transition-colors"
          >
            Tables &amp; QR
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-sm text-red-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadSummary(false)}
            className="px-4 py-1.5 rounded-full bg-red-700 text-white text-xs font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Clean Readable KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`rounded-3xl border p-5 shadow-sm flex items-center justify-between ${kpi.accent}`}
            >
              <div>
                <p className="text-sm font-bold opacity-80">{kpi.label}</p>
                <p className="text-3xl font-extrabold mt-1 tracking-tight">{kpi.value}</p>
              </div>
              <div className="w-12 h-12 rounded-2xl border border-current/15 flex items-center justify-center opacity-85 shrink-0">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-gold/35 p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-cream pb-3 mb-4">
            <h2 className="font-sans text-xl font-extrabold text-wine">
              Most Ordered Dishes Today
            </h2>
            <Link
              to="/admin/analytics"
              className="text-xs px-3 py-1 rounded-full bg-cream text-burgundy font-bold hover:bg-burgundy hover:text-ivory transition-colors"
            >
              Full Analytics
            </Link>
          </div>
          {topDishes.length === 0 ? (
            <p className="text-sm text-charcoal/65 py-10 text-center">
              No dishes ordered yet today. Incoming orders will appear here live.
            </p>
          ) : (
            <div className="space-y-3">
              {topDishes.slice(0, 7).map((d, idx) => (
                <div
                  key={d.name}
                  className="flex items-center justify-between text-sm border-b border-cream pb-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-cream text-wine text-xs font-extrabold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-bold text-charcoal">{d.name}</p>
                      <p className="text-xs text-charcoal/60">{d.category}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-wine">{d.quantitySold} sold</p>
                    <p className="text-xs text-charcoal/70 font-semibold">{formatINR(d.revenue)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-gold/35 p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-cream pb-3 mb-4">
            <h2 className="font-sans text-xl font-extrabold text-wine">
              Today&apos;s Order Activity by Hour
            </h2>
          </div>
          {peakHours.length === 0 ? (
            <p className="text-sm text-charcoal/65 py-10 text-center">
              Hourly breakdown will populate as today&apos;s orders arrive.
            </p>
          ) : (
            <div className="space-y-3">
              {peakHours.map((h) => (
                <div key={h.hour} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-bold text-charcoal">{h.hour}</span>
                    <span className="text-burgundy font-bold">
                      {h.orders} {h.orders === 1 ? 'order' : 'orders'} ({formatINR(h.revenue)})
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-cream w-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-burgundy transition-all duration-300"
                      style={{ width: `${(h.orders / maxHourOrders) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminDashboardPage;
