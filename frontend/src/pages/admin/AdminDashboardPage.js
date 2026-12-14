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
} from 'lucide-react';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR } from '../../utils/format';

function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    try {
      const { data } = await api.get('/analytics/summary', { params: { range: 'today' } });
      setSummary(data);
    } catch (_err) {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
    const socket = getSocket();
    socket.on('order:new', loadSummary);
    socket.on('order:updated', loadSummary);
    return () => {
      socket.off('order:new', loadSummary);
      socket.off('order:updated', loadSummary);
    };
  }, [loadSummary]);

  if (loading) {
    return <LuxuryLoader label="Loading today's restaurant metrics..." />;
  }

  const ord = summary?.ordersSummary || {};
  const fin = summary?.financial || {};
  const topDishes = summary?.topDishes || [];

  const kpis = [
    { label: "Today's Revenue", value: formatINR(fin.grossRevenue), icon: IndianRupee, accent: 'border-gold bg-wine text-ivory' },
    { label: "Today's Total Orders", value: ord.totalOrders || 0, icon: ShoppingBag, accent: 'border-gold/40 bg-white text-wine' },
    { label: 'Pending Orders', value: ord.pendingOrders || 0, icon: Clock, accent: 'border-amber-400/50 bg-amber-50 text-amber-900' },
    { label: 'Preparing / Active', value: ord.preparingOrders || 0, icon: ChefHat, accent: 'border-burgundy/40 bg-white text-burgundy' },
    { label: 'Completed Orders', value: ord.completedOrders || 0, icon: CheckCircle2, accent: 'border-emerald-400/50 bg-emerald-50 text-emerald-900' },
    { label: 'Cancelled Orders', value: ord.cancelledOrders || 0, icon: XCircle, accent: 'border-red-300 bg-red-50 text-red-900' },
    { label: 'Home Delivery', value: ord.deliveryOrders || 0, icon: Truck, accent: 'border-gold/40 bg-white text-charcoal' },
    { label: 'Dine-In Orders', value: ord.dineInOrders || 0, icon: UtensilsCrossed, accent: 'border-gold/40 bg-white text-charcoal' },
    { label: 'Average Order Value', value: formatINR(fin.averageOrderValue), icon: TrendingUp, accent: 'border-gold/40 bg-white text-wine' },
  ];

  const peakHours = (summary?.peakHours || []).filter((h) => h.orders > 0);
  const maxHourOrders = Math.max(1, ...peakHours.map((h) => h.orders));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl text-wine">Restaurant Overview</h1>
          <p className="text-xs text-charcoal/70 mt-1">
            Live metrics calculated directly from today&apos;s MongoDB orders
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/orders"
            className="px-4 py-2.5 bg-burgundy text-ivory hover:bg-wine text-xs uppercase tracking-widest font-semibold inline-flex items-center gap-1.5"
          >
            <span>Manage Live Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/admin/tables"
            className="px-4 py-2.5 border border-burgundy text-burgundy hover:bg-burgundy/5 text-xs uppercase tracking-widest font-semibold"
          >
            Table &amp; QR Board
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className={`border p-5 shadow-sm flex items-center justify-between ${kpi.accent}`}>
              <div>
                <p className="text-xs uppercase tracking-wider opacity-75 font-semibold">{kpi.label}</p>
                <p className="font-serif text-3xl font-bold mt-1">{kpi.value}</p>
              </div>
              <div className="w-11 h-11 border border-current/20 flex items-center justify-center opacity-80">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom 2-column insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Most Ordered Dishes Today */}
        <div className="bg-white border border-gold/35 p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-gold/25 pb-3 mb-4">
            <h2 className="font-serif text-2xl text-wine">Most Ordered Dishes Today</h2>
            <Link to="/admin/analytics" className="text-xs text-burgundy font-semibold hover:underline">
              Full Analytics
            </Link>
          </div>
          {topDishes.length === 0 ? (
            <p className="text-sm text-charcoal/60 py-8 text-center">
              No dishes ordered yet today. New orders appear automatically.
            </p>
          ) : (
            <div className="space-y-3">
              {topDishes.slice(0, 7).map((d, idx) => (
                <div key={d.name} className="flex items-center justify-between text-sm border-b border-cream pb-2">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-cream text-wine text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-medium text-charcoal">{d.name}</p>
                      <p className="text-[11px] text-charcoal/60">{d.category}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-wine">{d.quantitySold} sold</p>
                    <p className="text-xs text-charcoal/65">{formatINR(d.revenue)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Hourly Activity */}
        <div className="bg-white border border-gold/35 p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-gold/25 pb-3 mb-4">
            <h2 className="font-serif text-2xl text-wine">Today&apos;s Order Activity by Hour</h2>
          </div>
          {peakHours.length === 0 ? (
            <p className="text-sm text-charcoal/60 py-8 text-center">
              Hourly breakdown will populate as today&apos;s orders arrive.
            </p>
          ) : (
            <div className="space-y-3">
              {peakHours.map((h) => (
                <div key={h.hour} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-charcoal">{h.hour}</span>
                    <span className="text-burgundy font-semibold">
                      {h.orders} orders ({formatINR(h.revenue)})
                    </span>
                  </div>
                  <div className="h-2.5 bg-cream w-full overflow-hidden">
                    <div
                      className="h-full bg-burgundy transition-all"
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
