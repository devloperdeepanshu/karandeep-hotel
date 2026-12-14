import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Printer,
  Download,
  CreditCard,
  UtensilsCrossed,
  Truck,
  Clock,
  CheckCircle2,
  XCircle,
  MessageCircle,
} from 'lucide-react';
import api, { BACKEND_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAdminAuth } from '../../context/AdminAuthContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR, formatTimeOnly, padTableNumber } from '../../utils/format';

const FILTER_TABS = [
  { key: 'ALL', label: 'All Orders' },
  { key: 'NEW', label: 'New Orders' },
  { key: 'DINE_IN', label: 'Dine-in' },
  { key: 'HOME_DELIVERY', label: 'Home Delivery' },
  { key: 'Preparing', label: 'Preparing' },
  { key: 'Ready', label: 'Ready' },
  { key: 'Completed', label: 'Completed' },
  { key: 'Cancelled', label: 'Cancelled' },
];

const STATUS_BADGE = {
  'New Order': 'bg-amber-100 text-amber-900 border-amber-400',
  Accepted: 'bg-blue-100 text-blue-900 border-blue-400',
  Preparing: 'bg-orange-100 text-orange-900 border-orange-400',
  Ready: 'bg-emerald-100 text-emerald-900 border-emerald-400',
  'Out for Delivery': 'bg-indigo-100 text-indigo-900 border-indigo-400',
  Completed: 'bg-emerald-700 text-white border-emerald-800',
  Cancelled: 'bg-red-100 text-red-900 border-red-400',
};

function AdminOrdersPage() {
  const { admin } = useAdminAuth();
  const isStaff = admin?.role === 'STAFF';
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState(isStaff ? 'NEW' : 'ALL');
  const [search, setSearch] = useState('');
  const [paymentModalOrder, setPaymentModalOrder] = useState(null);
  const [payMethod, setPayMethod] = useState('CASH');
  const [payRef, setPayRef] = useState('');
  const [busyId, setBusyId] = useState('');

  const fetchOrders = useCallback(async () => {
    try {
      const { data } = await api.get('/orders', { params: { limit: 200 } });
      setOrders(data.orders || []);
    } catch (_err) {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    const socket = getSocket();
    socket.emit('join:admin');

    const onNew = (newOrder) => {
      setOrders((prev) => {
        if (prev.some((o) => o._id === newOrder._id)) return prev;
        return [newOrder, ...prev];
      });
    };

    const onUpdated = (updated) => {
      setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
    };

    socket.on('order:new', onNew);
    socket.on('order:updated', onUpdated);
    return () => {
      socket.off('order:new', onNew);
      socket.off('order:updated', onUpdated);
    };
  }, [fetchOrders]);

  async function updateStatus(orderId, nextStatus) {
    setBusyId(orderId);
    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data.order : o)));
    } catch (err) {
      alert(err.response?.data?.message || 'Could not update status');
    } finally {
      setBusyId('');
    }
  }

  async function handleSendWhatsAppBill(order) {
    try {
      const { data } = await api.post(`/whatsapp/send-bill/${order._id}`);
      if (data.result?.sent) {
        alert(`Bill sent automatically on WhatsApp to ${order.customerInfo?.phone}!`);
      } else if (data.waMeFallbackUrl) {
        window.open(data.waMeFallbackUrl, '_blank');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'No customer phone number on this order');
    }
  }

  async function handleRecordPayment(e) {
    e.preventDefault();
    if (!paymentModalOrder) return;
    setBusyId(paymentModalOrder._id);
    try {
      const { data } = await api.post(`/orders/${paymentModalOrder._id}/payment`, {
        method: payMethod,
        transactionRef: payRef,
      });
      setOrders((prev) => prev.map((o) => (o._id === paymentModalOrder._id ? data.order : o)));
      setPaymentModalOrder(null);
      setPayRef('');
    } catch (err) {
      alert(err.response?.data?.message || 'Could not record payment');
    } finally {
      setBusyId('');
    }
  }

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (activeFilter === 'NEW' && o.status !== 'New Order') return false;
      if (activeFilter === 'DINE_IN' && o.orderType !== 'DINE_IN') return false;
      if (activeFilter === 'HOME_DELIVERY' && o.orderType !== 'HOME_DELIVERY') return false;
      if (['Preparing', 'Ready', 'Completed', 'Cancelled'].includes(activeFilter) && o.status !== activeFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hit =
          o.orderNumber.toLowerCase().includes(q) ||
          (o.customerInfo?.name || '').toLowerCase().includes(q) ||
          (o.customerInfo?.phone || '').toLowerCase().includes(q) ||
          (o.tableNumber && String(o.tableNumber).includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [orders, activeFilter, search]);

  function getNextActions(order) {
    const isDelivery = order.orderType === 'HOME_DELIVERY';
    switch (order.status) {
      case 'New Order':
        return ['Accepted', 'Preparing', 'Cancelled'];
      case 'Accepted':
        return ['Preparing', 'Cancelled'];
      case 'Preparing':
        return ['Ready', 'Cancelled'];
      case 'Ready':
        return isDelivery ? ['Out for Delivery', 'Completed'] : ['Completed'];
      case 'Out for Delivery':
        return ['Completed'];
      default:
        return [];
    }
  }

  if (loading) {
    return <LuxuryLoader label="Connecting to live kitchen order board..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl text-wine">Live Order Management</h1>
          <p className="text-xs text-charcoal/70 mt-1">
            Real-time order tickets update automatically via Socket.IO
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-charcoal/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Order ID, Guest, Mobile, Table..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-gold/40 text-sm focus:outline-none focus:border-burgundy"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveFilter(tab.key)}
            className={`px-3.5 py-2 text-xs uppercase tracking-wider font-semibold whitespace-nowrap border transition-colors ${
              activeFilter === tab.key
                ? 'bg-wine text-gold border-wine'
                : 'bg-white text-charcoal border-gold/35 hover:border-burgundy'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Order Tickets Grid */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-gold/30 p-12 text-center">
          <p className="font-serif text-2xl text-wine">No orders in this filter</p>
          <p className="text-xs text-charcoal/65 mt-1">
            New Dine-in and Home Delivery orders will appear here immediately.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredOrders.map((order) => {
            const actions = getNextActions(order);
            return (
              <motion.div
                key={order._id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className={`bg-white rounded-3xl border-2 p-5 shadow-sm flex flex-col justify-between ${
                  order.status === 'New Order' ? 'border-burgundy' : 'border-gold/35'
                }`}
              >
                <div>
                  {/* Ticket Header — Table Number / Delivery Mode as primary bold headline */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cream pb-3">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        {order.orderType === 'DINE_IN' ? (
                          <span className="inline-flex items-center gap-2 font-serif text-2xl font-bold text-wine">
                            <span className="w-8 h-8 rounded-full bg-wine text-gold flex items-center justify-center shrink-0">
                              <UtensilsCrossed className="w-4 h-4" />
                            </span>
                            <span>Table {padTableNumber(order.tableNumber)}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2 font-serif text-2xl font-bold text-burgundy">
                            <span className="w-8 h-8 rounded-full bg-burgundy/15 text-burgundy flex items-center justify-center shrink-0">
                              <Truck className="w-4 h-4" />
                            </span>
                            <span>Home Delivery</span>
                          </span>
                        )}
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-cream text-wine">
                          {order.orderNumber}
                        </span>
                      </div>
                      <p className="text-xs text-charcoal/70 flex items-center gap-1.5 mt-1.5 font-medium">
                        <Clock className="w-3.5 h-3.5 text-burgundy" /> {formatTimeOnly(order.createdAt)} •{' '}
                        <strong className="text-charcoal">{order.customerInfo?.name || 'Guest'}</strong>
                        {order.customerInfo?.phone ? ` (${order.customerInfo.phone})` : ''}
                      </p>
                      {order.orderType === 'HOME_DELIVERY' && order.customerInfo?.address && (
                        <p className="text-xs text-charcoal/80 mt-1">
                          <strong>Address:</strong> {order.customerInfo.address}
                          {order.customerInfo.landmark ? ` (Near ${order.customerInfo.landmark})` : ''}
                        </p>
                      )}
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                        STATUS_BADGE[order.status] || 'bg-cream text-charcoal'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  {/* Items List */}
                  <div className="py-3 space-y-1.5 border-b border-cream">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between text-sm">
                        <div>
                          <span className="font-bold text-burgundy mr-2">{it.quantity}×</span>
                          <span className="font-medium text-charcoal">
                            {it.nameSnapshot}
                            {it.variantLabel ? ` (${it.variantLabel})` : ''}
                          </span>
                          {it.cookingInstructions && (
                            <p className="text-[11px] italic text-burgundy ml-6">
                              Note: {it.cookingInstructions}
                            </p>
                          )}
                        </div>
                        <span className="font-semibold text-charcoal shrink-0">
                          {formatINR(it.lineTotal)}
                        </span>
                      </div>
                    ))}
                    {order.specialInstructions && (
                      <p className="text-xs bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-amber-900 mt-2">
                        <strong>Special Note:</strong> {order.specialInstructions}
                      </p>
                    )}
                  </div>

                  {/* Totals & Payment */}
                  <div className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-charcoal/70">Payment: </span>
                      <strong className="text-charcoal">{order.paymentMethod}</strong>{' '}
                      <span
                        className={`ml-1 px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          order.paymentStatus === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {order.paymentStatus}
                      </span>
                    </div>
                    <div className="text-base font-bold text-wine">
                      Total: {formatINR(order.grandTotal)}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-3 border-t border-gold/20 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {actions.map((next) => (
                      <button
                        key={next}
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => updateStatus(order._id, next)}
                        className={`px-3 py-1.5 text-[11px] uppercase tracking-wider font-bold transition-colors ${
                          next === 'Cancelled'
                            ? 'border border-red-300 text-red-700 hover:bg-red-50'
                            : 'bg-burgundy text-ivory hover:bg-wine'
                        }`}
                      >
                        {next === 'Cancelled' ? (
                          <span className="inline-flex items-center gap-1">
                            <XCircle className="w-3 h-3" /> Cancel
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Mark {next}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {order.paymentStatus !== 'PAID' && order.status !== 'Cancelled' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentModalOrder(order);
                          setPayMethod(order.paymentMethod === 'UPI' ? 'UPI' : 'CASH');
                        }}
                        className="px-2.5 py-1.5 border border-emerald-600 text-emerald-800 hover:bg-emerald-50 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Record Pay
                      </button>
                    )}
                    {!isStaff && order.customerInfo?.phone && (
                      <button
                        type="button"
                        onClick={() => handleSendWhatsAppBill(order)}
                        className="px-2.5 py-1.5 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-bold inline-flex items-center gap-1"
                        title="Send Bill on WhatsApp"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WA Bill
                      </button>
                    )}
                    <a
                      href={`${BACKEND_ORIGIN}/api/orders/${encodeURIComponent(order.orderNumber)}/invoice-pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 border border-gold/50 text-wine hover:bg-cream"
                      title="Download Invoice PDF"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => window.open(`${BACKEND_ORIGIN}/api/orders/${encodeURIComponent(order.orderNumber)}/invoice-pdf`, '_blank')}
                      className="p-1.5 border border-gold/50 text-wine hover:bg-cream"
                      title="Print Invoice"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Payment Modal */}
      {paymentModalOrder && (
        <div className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordPayment}
            className="bg-white border-2 border-gold max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-serif text-2xl text-wine">
              Record Payment • {paymentModalOrder.orderNumber}
            </h3>
            <p className="text-sm text-charcoal/80">
              Payable Amount: <strong className="text-wine">{formatINR(paymentModalOrder.grandTotal)}</strong>
            </p>
            <div>
              <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
                Payment Method
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3 py-2 border border-gold/50 text-sm bg-ivory/40"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="ONLINE">Verified Online Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
                Transaction Reference / Receipt Note (Optional)
              </label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UPI Ref ID / Receipt #"
                className="w-full px-3 py-2 border border-gold/50 text-sm"
              />
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPaymentModalOrder(null)}
                className="flex-1 py-2 border border-charcoal/30 text-xs uppercase font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === paymentModalOrder._id}
                className="flex-1 py-2 bg-burgundy text-ivory text-xs uppercase font-semibold"
              >
                Confirm Payment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default AdminOrdersPage;
