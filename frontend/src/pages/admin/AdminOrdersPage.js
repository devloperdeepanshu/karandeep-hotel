import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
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
  Trash2,
  Plus,
  Minus,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import api, { BACKEND_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAdminAuth } from '../../context/AdminAuthContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR, formatTimeOnly, padTableNumber } from '../../utils/format';
import { useSettings } from '../../context/SettingsContext';
import { preparePrinter, printPaymentBill } from '../../utils/bluetoothPrinter';

const STATUS_BADGE = {
  'New Order': 'bg-amber-100 text-amber-950 border-amber-300',
  Accepted: 'bg-blue-100 text-blue-950 border-blue-300',
  Preparing: 'bg-orange-100 text-orange-950 border-orange-300',
  Ready: 'bg-emerald-100 text-emerald-950 border-emerald-300',
  'Out for Delivery': 'bg-indigo-100 text-indigo-950 border-indigo-300',
  Completed: 'bg-emerald-700 text-white border-emerald-800',
  Cancelled: 'bg-red-100 text-red-900 border-red-300',
};

function getNextActions(order) {
  const isDelivery = order.orderType === 'HOME_DELIVERY';
  switch (order.status) {
    case 'New Order':
      return ['Accepted', 'Preparing', 'Cancelled'];
    case 'Accepted':
      return ['Preparing', 'Cancelled'];
    case 'Preparing':
      return ['Ready', 'Completed', 'Cancelled'];
    case 'Ready':
      return isDelivery ? ['Out for Delivery', 'Completed'] : ['Completed'];
    case 'Out for Delivery':
      return ['Completed'];
    default:
      return [];
  }
}

const OrderTicketCard = memo(function OrderTicketCard({
  order,
  isStaff,
  busyId,
  onUpdateStatus,
  onAdjustItem,
  onRemoveItem,
  onOpenPayment,
  onSendWhatsApp,
}) {
  const actions = getNextActions(order);
  const canEditItems = !['Completed', 'Cancelled'].includes(order.status);
  const isBusy = busyId === order._id;

  return (
    <div
      style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 360px' }}
      className={`bg-white rounded-3xl border-2 p-5 sm:p-6 shadow-sm flex flex-col justify-between transition-colors duration-150 ${
        order.status === 'New Order' ? 'border-burgundy' : 'border-gold/35'
      }`}
    >
      <div>
        {/* Ticket Header — Table Number / Delivery Mode as clear bold headline */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cream pb-3.5">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              {order.orderType === 'DINE_IN' ? (
                <span className="inline-flex items-center gap-2 font-sans text-2xl font-extrabold text-wine">
                  <span className="w-9 h-9 rounded-full bg-wine text-gold flex items-center justify-center shrink-0">
                    <UtensilsCrossed className="w-4 h-4" />
                  </span>
                  <span>Table {padTableNumber(order.tableNumber)}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 font-sans text-2xl font-extrabold text-burgundy">
                  <span className="w-9 h-9 rounded-full bg-burgundy/15 text-burgundy flex items-center justify-center shrink-0">
                    <Truck className="w-4 h-4" />
                  </span>
                  <span>Home Delivery</span>
                </span>
              )}
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-cream text-wine">
                {order.orderNumber}
              </span>
            </div>

            <p className="text-sm text-charcoal/80 flex items-center gap-1.5 mt-2 font-semibold">
              <Clock className="w-4 h-4 text-burgundy shrink-0" />
              <span>{formatTimeOnly(order.createdAt)}</span>
              <span>•</span>
              <strong className="text-charcoal">{order.customerInfo?.name || 'Guest'}</strong>
              {order.customerInfo?.phone ? <span>({order.customerInfo.phone})</span> : null}
            </p>

            {order.orderType === 'HOME_DELIVERY' && order.customerInfo?.address && (
              <p className="text-sm text-charcoal/85 mt-1.5 leading-snug">
                <strong>Address:</strong> {order.customerInfo.address}
                {order.customerInfo.landmark ? ` (Near ${order.customerInfo.landmark})` : ''}
              </p>
            )}
          </div>

          <span
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border ${
              STATUS_BADGE[order.status] || 'bg-cream text-charcoal'
            }`}
          >
            {order.status}
          </span>
        </div>

        {/* Readable Items List with Inline Quantity / Remove Controls */}
        <div className="py-3.5 space-y-2.5 border-b border-cream">
          {order.items.map((it, idx) => (
            <div
              key={`${it.nameSnapshot}-${it.variantLabel || idx}-${idx}`}
              className="flex items-start justify-between gap-3 bg-ivory/60 rounded-2xl px-3.5 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm sm:text-base font-bold text-charcoal leading-snug">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-burgundy/10 text-burgundy font-extrabold text-xs mr-2">
                    {it.quantity}×
                  </span>
                  <span>
                    {it.nameSnapshot}
                    {it.variantLabel ? ` (${it.variantLabel})` : ''}
                  </span>
                </div>
                {it.cookingInstructions && (
                  <p className="text-xs font-semibold text-burgundy mt-1">
                    Note: {it.cookingInstructions}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canEditItems && (
                  <div className="flex items-center gap-1 bg-white rounded-full border border-gold/40 px-1 py-0.5">
                    <button
                      type="button"
                      disabled={isBusy || (it.quantity <= 1 && order.items.length <= 1)}
                      onClick={() => onAdjustItem(order._id, idx, it.quantity - 1)}
                      className="p-1 rounded-full text-wine hover:bg-cream disabled:opacity-35"
                      title="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onAdjustItem(order._id, idx, it.quantity + 1)}
                      className="p-1 rounded-full text-wine hover:bg-cream disabled:opacity-35"
                      title="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    {order.items.length > 1 && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onRemoveItem(order, idx, it.nameSnapshot)}
                        className="p-1 rounded-full text-red-700 hover:bg-red-50 disabled:opacity-35"
                        title="Remove item from order"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
                <span className="text-sm sm:text-base font-extrabold text-charcoal min-w-[60px] text-right">
                  {formatINR(it.lineTotal)}
                </span>
              </div>
            </div>
          ))}

          {order.specialInstructions && (
            <p className="text-sm bg-amber-50 rounded-2xl border border-amber-200 px-3.5 py-2 text-amber-950 font-medium">
              <strong>Special Note:</strong> {order.specialInstructions}
            </p>
          )}
        </div>

        {/* Totals & Payment */}
        <div className="py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-charcoal/70 font-semibold">Payment:</span>
            <strong className="text-charcoal">{order.paymentMethod}</strong>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                order.paymentStatus === 'PAID'
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-amber-100 text-amber-950'
              }`}
            >
              {order.paymentStatus}
            </span>
          </div>
          <div className="text-lg font-extrabold text-wine">
            Total: {formatINR(order.grandTotal)}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-3.5 border-t border-cream flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-2">
          {actions.map((next) => (
            <button
              key={next}
              type="button"
              disabled={isBusy}
              onClick={() => onUpdateStatus(order._id, next)}
              className={`px-4 py-2 rounded-full text-xs font-extrabold transition-colors active:scale-95 ${
                next === 'Cancelled'
                  ? 'border border-red-300 text-red-700 hover:bg-red-50'
                  : 'bg-burgundy text-ivory hover:bg-wine'
              }`}
            >
              {next === 'Cancelled' ? (
                <span className="inline-flex items-center gap-1.5">
                  <XCircle className="w-3.5 h-3.5" /> Cancel
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Mark {next}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {order.paymentStatus !== 'PAID' && order.status !== 'Cancelled' && (
            <button
              type="button"
              onClick={() => onOpenPayment(order)}
              className="px-3.5 py-2 rounded-full border border-emerald-600 text-emerald-800 hover:bg-emerald-50 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <CreditCard className="w-3.5 h-3.5" /> Record Pay
            </button>
          )}
          {!isStaff && order.customerInfo?.phone && (
            <button
              type="button"
              onClick={() => onSendWhatsApp(order)}
              className="px-3.5 py-2 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-extrabold inline-flex items-center gap-1.5"
              title="Send Bill on WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WA Bill
            </button>
          )}
          <a
            href={`${BACKEND_ORIGIN}/api/orders/${encodeURIComponent(order.orderNumber)}/invoice-pdf`}
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-full border border-gold/50 text-wine hover:bg-cream"
            title="Download Invoice PDF"
          >
            <Download className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={() =>
              window.open(
                `${BACKEND_ORIGIN}/api/orders/${encodeURIComponent(order.orderNumber)}/invoice-pdf`,
                '_blank'
              )
            }
            className="p-2 rounded-full border border-gold/50 text-wine hover:bg-cream"
            title="Print Invoice"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
});

function AdminOrdersPage() {
  const { admin } = useAdminAuth();
  const isStaff = admin?.role === 'STAFF';
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState(isStaff ? 'NEW' : 'ALL');
  const [search, setSearch] = useState('');
  const { settings } = useSettings();
  const [paymentModalOrder, setPaymentModalOrder] = useState(null);
  const [payMethod, setPayMethod] = useState('CASH');
  const [payRef, setPayRef] = useState('');
  const [busyId, setBusyId] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  const fetchOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      const { data } = await api.get('/orders', { params: { limit: 200 } });
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load orders. Please retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders(false);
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

  const updateStatus = useCallback(async (orderId, nextStatus) => {
    setBusyId(orderId);
    // Optimistic update for zero-lag feel
    setOrders((prev) =>
      prev.map((o) => (o._id === orderId ? { ...o, status: nextStatus } : o))
    );
    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data.order : o)));
      if (nextStatus === 'Completed') {
        const isPaid = data.order?.paymentStatus === 'PAID';
        if (data.tableCleared && data.order?.tableNumber) {
          setStatusNotice(
            isPaid
              ? `Order ${data.order.orderNumber} completed — Table ${padTableNumber(
                  data.order.tableNumber
                )} cleared & WhatsApp bill sent.`
              : `Order ${data.order.orderNumber} completed & Table ${padTableNumber(
                  data.order.tableNumber
                )} cleared. WhatsApp bill sends automatically after payment.`
          );
        } else {
          setStatusNotice(
            isPaid
              ? `Order ${data.order?.orderNumber || ''} completed & WhatsApp bill sent.`
              : `Order ${data.order?.orderNumber || ''} completed. WhatsApp bill sends automatically after payment.`
          );
        }
        setTimeout(() => setStatusNotice(''), 5500);
      }
    } catch (err) {
      fetchOrders(true);
      alert(err.response?.data?.message || 'Could not update status');
    } finally {
      setBusyId('');
    }
  }, [fetchOrders]);

  const adjustItem = useCallback(async (orderId, itemIndex, quantity) => {
    setBusyId(orderId);
    try {
      const { data } = await api.patch(`/orders/${orderId}/items`, { itemIndex, quantity });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data.order : o)));
    } catch (err) {
      alert(err.response?.data?.message || 'Could not update item quantity');
    } finally {
      setBusyId('');
    }
  }, []);

  const removeItem = useCallback(async (order, removeIndex, itemName) => {
    if (!window.confirm(`Remove "${itemName}" from this order?`)) return;
    setBusyId(order._id);
    try {
      const { data } = await api.patch(`/orders/${order._id}/items`, { removeIndex });
      setOrders((prev) => prev.map((o) => (o._id === order._id ? data.order : o)));
    } catch (err) {
      alert(err.response?.data?.message || 'Could not remove item');
    } finally {
      setBusyId('');
    }
  }, []);

  const openPaymentModal = useCallback((order) => {
    setPaymentModalOrder(order);
    setPayMethod(order.paymentMethod === 'UPI' ? 'UPI' : 'CASH');
  }, []);

  const handleSendWhatsAppBill = useCallback(async (order) => {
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
  }, []);

  async function handleRecordPayment(e) {
    e.preventDefault();
    if (!paymentModalOrder) return;
    setBusyId(paymentModalOrder._id);
    // Bluetooth device picker needs a user gesture, so connect the printer first.
    const printer = await preparePrinter();
    try {
      const { data } = await api.post(`/orders/${paymentModalOrder._id}/payment`, {
        method: payMethod,
        transactionRef: payRef,
      });
      setOrders((prev) => prev.map((o) => (o._id === paymentModalOrder._id ? data.order : o)));
      setPaymentModalOrder(null);
      setPayRef('');
      if (printer.ready) {
        const result = await printPaymentBill([data.order], settings, {
          paymentMethod: payMethod,
          paymentRef: payRef,
        });
        if (!result.printed) {
          alert(`Payment saved, but the bill could not be printed: ${result.error}`);
        }
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Could not record payment');
    } finally {
      setBusyId('');
    }
  }

  const filterCounts = useMemo(() => {
    const counts = {
      ALL: orders.length,
      NEW: 0,
      DINE_IN: 0,
      HOME_DELIVERY: 0,
      Preparing: 0,
      Ready: 0,
      Completed: 0,
      Cancelled: 0,
    };
    orders.forEach((o) => {
      if (o.status === 'New Order') counts.NEW += 1;
      if (o.orderType === 'DINE_IN') counts.DINE_IN += 1;
      if (o.orderType === 'HOME_DELIVERY') counts.HOME_DELIVERY += 1;
      if (o.status in counts) counts[o.status] += 1;
    });
    return counts;
  }, [orders]);

  const filterTabs = [
    { key: 'ALL', label: 'All Orders' },
    { key: 'NEW', label: 'New Orders' },
    { key: 'DINE_IN', label: 'Dine-in' },
    { key: 'HOME_DELIVERY', label: 'Home Delivery' },
    { key: 'Preparing', label: 'Preparing' },
    { key: 'Ready', label: 'Ready' },
    { key: 'Completed', label: 'Completed' },
    { key: 'Cancelled', label: 'Cancelled' },
  ];

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (activeFilter === 'NEW' && o.status !== 'New Order') return false;
      if (activeFilter === 'DINE_IN' && o.orderType !== 'DINE_IN') return false;
      if (activeFilter === 'HOME_DELIVERY' && o.orderType !== 'HOME_DELIVERY') return false;
      if (
        ['Preparing', 'Ready', 'Completed', 'Cancelled'].includes(activeFilter) &&
        o.status !== activeFilter
      ) {
        return false;
      }
      if (q) {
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

  if (loading && orders.length === 0) {
    return <LuxuryLoader label="Loading live kitchen order board..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-sans text-2xl sm:text-3xl font-extrabold text-wine">
            Live Order Management
          </h1>
          <p className="text-sm text-charcoal/70 mt-1">
            Tap items to adjust/remove dishes, update status with one click, or print bills
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-charcoal/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Table, Guest, Mobile, Order ID..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-full bg-white border border-gold/45 text-sm focus:outline-none focus:border-burgundy"
            />
          </div>
          <button
            type="button"
            onClick={() => fetchOrders(true)}
            className="p-2.5 rounded-full bg-white border border-gold/45 text-wine hover:bg-cream shrink-0"
            title="Refresh Orders"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-sm text-emerald-950 font-semibold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice('')}
            className="text-xs font-bold text-emerald-800 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-sm text-red-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchOrders(false)}
            className="px-4 py-1.5 rounded-full bg-red-700 text-white text-xs font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Readable Filter Pills with Counts */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {filterTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveFilter(tab.key)}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap border transition-colors ${
              activeFilter === tab.key
                ? 'bg-wine text-gold border-wine shadow-sm'
                : 'bg-white text-charcoal border-gold/35 hover:border-burgundy'
            }`}
          >
            {tab.label} ({filterCounts[tab.key] || 0})
          </button>
        ))}
      </div>

      {/* Order Tickets Grid */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gold/30 p-12 text-center shadow-sm">
          <p className="font-sans text-2xl font-extrabold text-wine">No orders here right now</p>
          <p className="text-sm text-charcoal/65 mt-1.5">
            New Dine-in and Home Delivery orders will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredOrders.map((order) => (
            <OrderTicketCard
              key={order._id}
              order={order}
              isStaff={isStaff}
              busyId={busyId}
              onUpdateStatus={updateStatus}
              onAdjustItem={adjustItem}
              onRemoveItem={removeItem}
              onOpenPayment={openPaymentModal}
              onSendWhatsApp={handleSendWhatsAppBill}
            />
          ))}
        </div>
      )}

      {/* Payment Modal */}
      {paymentModalOrder && (
        <div className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordPayment}
            className="bg-white rounded-3xl border-2 border-gold max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-sans text-xl font-extrabold text-wine">
              Record Payment •{' '}
              {paymentModalOrder.orderType === 'DINE_IN'
                ? `Table ${padTableNumber(paymentModalOrder.tableNumber)}`
                : paymentModalOrder.orderNumber}
            </h3>
            <p className="text-sm text-charcoal/80">
              Payable Amount:{' '}
              <strong className="text-wine text-base">{formatINR(paymentModalOrder.grandTotal)}</strong>
            </p>
            <div>
              <label className="block text-xs font-bold text-charcoal/75 mb-1">
                Payment Method
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gold/50 text-sm bg-ivory/40"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="ONLINE">Verified Online Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-charcoal/75 mb-1">
                Transaction Reference / Receipt Note (Optional)
              </label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UPI Ref ID / Receipt #"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gold/50 text-sm"
              />
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPaymentModalOrder(null)}
                className="flex-1 py-2.5 rounded-full border border-charcoal/30 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === paymentModalOrder._id}
                className="flex-1 py-2.5 rounded-full bg-burgundy text-ivory text-xs font-extrabold"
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
