import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  ChefHat,
  UtensilsCrossed,
  Truck,
  Download,
  Search,
  XCircle,
  MessageCircle,
  Star,
} from 'lucide-react';
import api, { BACKEND_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useOrderingMode } from '../../context/OrderingModeContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR, formatDateTime, padTableNumber } from '../../utils/format';

const CHEF_STATUS_NOTES = [
  'Fresh spices roasted & tempered to order in our pure-veg kitchen...',
  'Handcrafted rotis & curries sizzling hot on the flame...',
  'Final garnish & aroma check before serving your platter...',
];

function getElapsedText(createdAt) {
  if (!createdAt) return '';
  const mins = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000));
  if (mins === 0) return 'Just placed';
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins} mins ago`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
}

function OrderTrackingPage() {
  const { orderNumber } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { mode, tableToken } = useOrderingMode();
  const initialOrder =
    location.state?.initialOrder &&
    location.state.initialOrder.orderNumber === orderNumber
      ? location.state.initialOrder
      : null;

  const [lookupInput, setLookupInput] = useState(orderNumber || '');
  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(Boolean(orderNumber) && !initialOrder);
  const [error, setError] = useState('');
  const [recentOrders, setRecentOrders] = useState([]);
  const [kitchenNoteIdx, setKitchenNoteIdx] = useState(0);
  const [, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setKitchenNoteIdx((i) => (i + 1) % CHEF_STATUS_NOTES.length);
      setTick((x) => x + 1);
    }, 6500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('karandeep_recent_orders') || '[]');
      setRecentOrders(Array.isArray(saved) ? saved : []);
    } catch (_e) {}
  }, []);

  const fetchOrder = useCallback(async (num, silent = false) => {
    if (!num) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/orders/track/${encodeURIComponent(num.trim())}`);
      setOrder(data.order);
    } catch (err) {
      if (!silent) {
        setError(err.response?.data?.message || 'Order not found');
        setOrder(null);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (orderNumber) {
      setLookupInput(orderNumber);
      fetchOrder(orderNumber, Boolean(initialOrder));
    }
  }, [orderNumber, fetchOrder, initialOrder]);

  useEffect(() => {
    if (!order?.orderNumber) return undefined;
    const socket = getSocket();
    socket.emit('join:order', order.orderNumber);

    const onUpdated = (updatedOrder) => {
      if (updatedOrder && updatedOrder.orderNumber === order.orderNumber) {
        setOrder(updatedOrder);
      }
    };
    socket.on('order:updated', onUpdated);
    return () => {
      socket.off('order:updated', onUpdated);
    };
  }, [order?.orderNumber]);

  function handleSearch(e) {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    navigate(`/track/${encodeURIComponent(lookupInput.trim().toUpperCase())}`);
  }

  const stepsForOrder =
    order?.orderType === 'DINE_IN'
      ? [
          { key: 'New Order', label: 'Order Received', icon: Clock },
          { key: 'Accepted', label: 'Order Accepted', icon: CheckCircle2 },
          { key: 'Preparing', label: 'Being Prepared', icon: ChefHat },
          { key: 'Ready', label: 'Ready to Serve', icon: UtensilsCrossed },
          { key: 'Completed', label: 'Served', icon: CheckCircle2 },
        ]
      : [
          { key: 'New Order', label: 'Order Received', icon: Clock },
          { key: 'Accepted', label: 'Order Accepted', icon: CheckCircle2 },
          { key: 'Preparing', label: 'Being Prepared', icon: ChefHat },
          { key: 'Ready', label: 'Packed & Ready', icon: CheckCircle2 },
          { key: 'Out for Delivery', label: 'Out for Delivery', icon: Truck },
          { key: 'Completed', label: 'Delivered', icon: CheckCircle2 },
        ];

  const currentStepIdx = order
    ? stepsForOrder.findIndex((s) => s.key === order.status)
    : -1;

  const waShareUrl = order
    ? `https://wa.me/${
        order.customerInfo?.phone
          ? order.customerInfo.phone.replace(/\D/g, '').length === 10
            ? '91' + order.customerInfo.phone.replace(/\D/g, '')
            : order.customerInfo.phone.replace(/\D/g, '')
          : '918929321444'
      }?text=${encodeURIComponent(
        `KARANDEEP Order ${order.orderNumber} — ${
          order.orderType === 'DINE_IN' ? `Table ${padTableNumber(order.tableNumber)}` : 'Home Delivery'
        }${order.paymentStatus === 'PAID' ? ` | Paid: ₹${order.grandTotal}` : ''} | Status: ${order.status}`
      )}`
    : '';

  return (
    <div className="bg-ivory min-h-screen py-5 sm:py-10 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
        {/* Search Box (hidden while viewing an order) */}
        {!(order && !loading) && (
        <div className="bg-white rounded-3xl border border-gold/35 p-6 shadow-card">
          <h1 className="font-serif text-3xl text-wine font-bold mb-1.5">Track Your KaranDeep Order</h1>
          <p className="text-sm text-charcoal/70 mb-4">
            Enter your Order ID for live kitchen and delivery updates.
          </p>
          <form onSubmit={handleSearch} className="flex gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-charcoal/45 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Enter Order ID (e.g., KD-...)"
                className="w-full pl-11 pr-4 py-3 rounded-full bg-ivory/70 border border-gold/40 text-base sm:text-sm uppercase focus:outline-none focus:border-burgundy"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-burgundy text-ivory hover:bg-wine text-xs font-extrabold"
            >
              Track
            </button>
          </form>

          {recentOrders.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-charcoal/60 font-semibold">Recent orders:</span>
              {recentOrders.map((num) => (
                <Link
                  key={num}
                  to={`/track/${num}`}
                  className="px-3 py-1 rounded-full bg-cream border border-gold/30 text-wine hover:border-burgundy font-bold"
                >
                  {num}
                </Link>
              ))}
            </div>
          )}
        </div>
        )}

        {loading && <LuxuryLoader label="Fetching live order status..." />}

        {error && !loading && (
          <div className="bg-white rounded-3xl border border-red-200 p-6 text-center text-red-800 text-sm">
            {error}
          </div>
        )}

        {order && !loading && (
          <div className="space-y-6">
            {order.status !== 'Cancelled' && order.status !== 'Completed' && (
              <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-2xl px-4 py-3 flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-extrabold">Order mil gaya! Kitchen ko bhej diya gaya hai.</p>
                  <p className="text-xs mt-0.5">
                    Is page ko khula rakhein — status apne aap update hota rahega. Order ID: <strong>{order.orderNumber}</strong>
                  </p>
                </div>
              </div>
            )}

            {order.orderType === 'DINE_IN' &&
              !['Completed', 'Cancelled'].includes(order.status) && (
                <Link
                  to={mode === 'DINE_IN' && tableToken ? '/dine-in' : '/menu'}
                  className="block w-full text-center py-3.5 rounded-full bg-burgundy text-ivory hover:bg-wine text-sm font-extrabold shadow"
                >
                  + Aur dishes order karein
                </Link>
              )}

            {/* Live Status Card */}
            <div className="bg-wine text-ivory rounded-3xl border border-gold/45 p-6 sm:p-8 shadow-luxury">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gold/25 pb-5">
                <div>
                  <span className="inline-block px-3 py-0.5 rounded-full bg-gold/20 text-gold text-xs font-bold">
                    {order.orderType === 'DINE_IN'
                      ? `Dine-In • Table ${padTableNumber(order.tableNumber)}`
                      : 'Home Delivery'}
                  </span>
                  <h2 className="font-serif text-3xl text-ivory font-bold mt-2">{order.orderNumber}</h2>
                  <p className="text-xs text-ivory/75 mt-1">
                    Placed {getElapsedText(order.createdAt)} • {formatDateTime(order.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-4 py-2 rounded-full bg-gold text-wine text-xs font-extrabold">
                    {order.status}
                  </span>
                  <Link
                    to={`/rate/${encodeURIComponent(order.orderNumber)}`}
                    className="px-4 py-2 rounded-full bg-gold/25 border border-gold text-gold hover:bg-gold hover:text-wine text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Star className="w-3.5 h-3.5 fill-current" /> Rate Meal
                  </Link>
                  {order.paymentStatus === 'PAID' && (
                    <a
                      href={`${BACKEND_ORIGIN}/api/orders/${encodeURIComponent(order.orderNumber)}/invoice-pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-full border border-gold/60 text-gold hover:bg-gold/10 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Invoice PDF
                    </a>
                  )}
                  <a
                    href={waShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                  </a>
                </div>
              </div>

              {order.customerInfo?.phone && (
                <div className="mt-4 bg-burgundy/60 rounded-2xl border border-gold/30 px-4 py-2.5 text-xs text-ivory/90 flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-gold shrink-0" />
                  <span>
                    WhatsApp updates enabled for <strong>{order.customerInfo.phone}</strong> — Order ID &amp; final bill are dispatched automatically.
                  </span>
                </div>
              )}

              <div className="py-5">
                {order.status === 'Cancelled' ? (
                  <div className="flex items-center gap-3 text-red-200 bg-red-950/50 rounded-2xl border border-red-400/40 p-4">
                    <XCircle className="w-6 h-6 shrink-0" />
                    <p className="text-sm font-medium">
                      This order was cancelled. Please contact KaranDeep desk (01662-270222) for assistance.
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="font-serif text-2xl text-gold mb-6">
                      {order.orderType === 'DINE_IN'
                        ? order.status === 'Completed'
                          ? `Your order for Table ${padTableNumber(order.tableNumber)} has been served. Enjoy!`
                          : order.status === 'Ready'
                          ? `Your order for Table ${padTableNumber(order.tableNumber)} is ready and coming to your table.`
                          : `Your order is being prepared for Table ${padTableNumber(order.tableNumber)}.`
                        : order.status === 'Out for Delivery'
                        ? 'Your order is out for delivery to your Hisar address!'
                        : order.status === 'Completed'
                        ? 'Your order has been delivered. Thank you!'
                        : `Current Status: ${order.status}`}
                    </p>

                    <div className="flex items-center gap-4 mb-5">
                      {(order.status === 'Accepted' || order.status === 'Preparing') && (
                        <div className="relative w-12 h-14 shrink-0" aria-hidden="true">
                          <span className="kd-steam left-2" />
                          <span className="kd-steam left-5" style={{ animationDelay: '.7s' }} />
                          <span className="kd-steam left-8" style={{ animationDelay: '1.4s' }} />
                          <span className="absolute bottom-0 inset-x-0 h-6 rounded-b-[2rem] rounded-t-md bg-gold/90" />
                        </div>
                      )}
                      <div className="flex-1 h-2.5 rounded-full bg-burgundy/60 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-gold-muted to-gold transition-[width] duration-700"
                          style={{ width: `${Math.max(6, ((currentStepIdx + 1) / stepsForOrder.length) * 100)}%` }}
                        />
                      </div>
                    </div>

                    {['New Order', 'Accepted', 'Preparing'].includes(order.status) && (
                      <p className="text-xs text-ivory/85 mb-5 italic">
                        👨‍🍳 {CHEF_STATUS_NOTES[kitchenNoteIdx]}
                      </p>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                      {stepsForOrder.map((st, idx) => {
                        const Icon = st.icon;
                        const reached = currentStepIdx >= idx;
                        return (
                          <div
                            key={st.key}
                            className={`p-3 rounded-2xl border text-center transition-colors ${
                              reached
                                ? 'bg-gold/20 border-gold text-ivory'
                                : 'bg-burgundy/30 border-gold/20 text-ivory/45'
                            }`}
                          >
                            <Icon
                              className={`w-5 h-5 mx-auto mb-1.5 ${
                                reached ? 'text-gold' : 'text-ivory/35'
                              }`}
                            />
                            <p className="text-[11px] font-bold leading-tight">{st.label}</p>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Order Summary / Bill Details (Full totals unlock once paid at counter) */}
            <div className="bg-white rounded-3xl border border-gold/35 p-6 shadow-card">
              <div className="flex items-center justify-between border-b border-cream pb-3 mb-4">
                <h3 className="font-serif text-2xl text-wine font-bold">
                  {order.paymentStatus === 'PAID' ? 'Final Paid Bill' : 'Dishes Ordered'}
                </h3>
                <span className="text-xs px-3 py-1 rounded-full bg-cream font-bold text-burgundy">
                  {order.paymentMethod} • {order.paymentStatus}
                </span>
              </div>

              <div className="space-y-2.5 text-sm">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center border-b border-cream pb-2">
                    <div>
                      <p className="font-bold text-charcoal">
                        {item.nameSnapshot}
                        {item.variantLabel && (
                          <span className="text-xs text-burgundy"> ({item.variantLabel})</span>
                        )}
                      </p>
                      {order.paymentStatus === 'PAID' ? (
                        <p className="text-xs text-charcoal/60">
                          {formatINR(item.priceSnapshot)} × {item.quantity}
                        </p>
                      ) : (
                        <p className="text-xs text-charcoal/60">
                          Quantity: {item.quantity}
                        </p>
                      )}
                    </div>
                    {order.paymentStatus === 'PAID' ? (
                      <span className="font-extrabold">{formatINR(item.lineTotal)}</span>
                    ) : (
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-cream text-wine">
                        {item.quantity}×
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {order.paymentStatus === 'PAID' ? (
                <div className="mt-4 pt-3 border-t border-cream space-y-1.5 text-sm max-w-xs ml-auto">
                  <div className="flex justify-between text-charcoal/75">
                    <span>Subtotal</span>
                    <span>{formatINR(order.subtotal)}</span>
                  </div>
                  {order.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount</span>
                      <span>-{formatINR(order.discountAmount)}</span>
                    </div>
                  )}
                  {order.deliveryCharge > 0 && (
                    <div className="flex justify-between text-charcoal/75">
                      <span>Delivery Charge</span>
                      <span>{formatINR(order.deliveryCharge)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-extrabold text-wine text-base pt-2 border-t border-gold/30">
                    <span>Total Paid</span>
                    <span>{formatINR(order.grandTotal)}</span>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl bg-cream/70 border border-gold/30 p-4 text-xs text-charcoal/85 leading-relaxed">
                  <strong className="text-wine block text-sm mb-0.5">Bill Settled at Counter</strong>
                  Our team will share your final payable bill at the counter. Once payment is completed, your itemized bill &amp; PDF receipt will appear here and arrive on WhatsApp automatically.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default OrderTrackingPage;
