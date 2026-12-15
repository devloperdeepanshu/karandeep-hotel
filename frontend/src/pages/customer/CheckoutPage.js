import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  Truck,
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useOrderingMode } from '../../context/OrderingModeContext';
import { useSettings } from '../../context/SettingsContext';
import { formatINR, padTableNumber } from '../../utils/format';

function createIdempotencyKey() {
  if (window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `kd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { mode, tableToken, tableInfo, refreshTableSession } = useOrderingMode();
  const { settings } = useSettings();
  const navigate = useNavigate();

  const isDineIn = mode === 'DINE_IN' && Boolean(tableInfo && tableToken);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(isDineIn ? 'PAY_AT_COUNTER' : 'CASH');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const idempotencyKey = useMemo(() => createIdempotencyKey(), []);

  const freeThreshold = Number(settings.freeDeliveryThreshold ?? 500);
  const deliveryCharge = isDineIn
    ? 0
    : subtotal >= freeThreshold
    ? 0
    : Number(settings.deliveryCharge ?? 40);
  const taxRate = settings.gstEnabled ? Number(settings.gstPercentage ?? 5) : 0;
  const taxAmount = Math.round(((subtotal * taxRate) / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + deliveryCharge + taxAmount) * 100) / 100;

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting || items.length === 0) return;

    setError('');
    if (!isDineIn) {
      if (!name.trim()) return setError('Please enter your full name.');
      if (phone.replace(/\D/g, '').length < 10)
        return setError('Please enter a valid 10-digit WhatsApp / mobile number.');
      if (address.trim().length < 6)
        return setError('Please enter your complete delivery address in Hisar.');
    } else if (phone.trim() && phone.replace(/\D/g, '').length < 10) {
      return setError('Please enter a valid 10-digit WhatsApp number or leave it blank.');
    }

    setSubmitting(true);
    try {
      const payload = {
        orderType: isDineIn ? 'DINE_IN' : 'HOME_DELIVERY',
        tableToken: isDineIn ? tableToken : undefined,
        customerInfo: {
          name: name.trim() || (isDineIn ? `Table ${tableInfo.tableNumber} Guest` : ''),
          phone: phone.trim(),
          address: isDineIn ? '' : address.trim(),
          landmark: isDineIn ? '' : landmark.trim(),
          deliveryInstructions: isDineIn ? '' : deliveryInstructions.trim(),
        },
        items: items.map((i) => ({
          menuItemId: i.menuItemId || undefined,
          offerId: i.offerId || undefined,
          variantLabel: i.variantLabel || '',
          quantity: i.quantity,
          cookingInstructions: i.cookingInstructions || '',
        })),
        paymentMethod,
        specialInstructions: specialInstructions.trim(),
        idempotencyKey,
      };

      const { data } = await api.post('/orders', payload);
      const createdOrder = data.order;

      try {
        const recent = JSON.parse(localStorage.getItem('karandeep_recent_orders') || '[]');
        const next = [createdOrder.orderNumber, ...recent.filter((n) => n !== createdOrder.orderNumber)].slice(0, 8);
        localStorage.setItem('karandeep_recent_orders', JSON.stringify(next));
      } catch (_e) {}

      clearCart();
      if (isDineIn) {
        await refreshTableSession();
      }
      navigate(`/track/${createdOrder.orderNumber}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="min-h-[70vh] bg-ivory flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-gold/40 p-8 text-center shadow-card">
          <h1 className="font-serif text-3xl text-wine font-bold mb-2">Your Cart is Empty</h1>
          <p className="text-sm text-charcoal/70 mb-6">
            Add dishes from the KaranDeep menu before proceeding to checkout.
          </p>
          <Link
            to="/menu"
            className="inline-block px-6 py-3 rounded-full bg-burgundy text-ivory text-xs font-extrabold"
          >
            Browse Digital Menu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-ivory min-h-screen py-5 sm:py-10 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <Link
          to={isDineIn ? '/dine-in' : '/menu'}
          className="inline-flex items-center gap-2 text-sm text-burgundy font-extrabold mb-4 hover:text-wine py-1"
        >
          <ArrowLeft className="w-4 h-4" /> {isDineIn ? 'Add more dishes' : 'Back to Menu'}
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5 order-2 lg:order-1">
            <div className="bg-wine text-ivory rounded-3xl border border-gold/40 p-5 flex items-center justify-between shadow-sm">
              {isDineIn ? (
                <div className="flex items-center gap-3">
                  <UtensilsCrossed className="w-6 h-6 text-gold shrink-0" />
                  <div>
                    <p className="text-xs text-gold font-bold">Dine-In Checkout</p>
                    <p className="font-serif text-2xl font-bold">
                      Table {padTableNumber(tableInfo.tableNumber)} (QR Verified)
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Truck className="w-6 h-6 text-gold shrink-0" />
                  <div>
                    <p className="text-xs text-gold font-bold">Home Delivery Checkout</p>
                    <p className="font-serif text-2xl font-bold">Doorstep Delivery in Hisar</p>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="bg-red-50 rounded-2xl border border-red-300 text-red-800 px-4 py-3 text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="bg-white rounded-3xl border border-gold/30 p-5 sm:p-6 space-y-4 shadow-sm">
              <h2 className="font-serif text-xl sm:text-2xl text-wine font-bold border-b border-cream pb-2.5">
                {isDineIn ? 'Your Details (optional)' : 'Delivery & WhatsApp Details'}
              </h2>

              {/* WhatsApp Highlight Banner */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
                <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Instant WhatsApp Updates:</strong> Enter your WhatsApp number to automatically receive your <strong>Order ID</strong> immediately and your <strong>Final Bill</strong> after billing!
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-charcoal/75 font-bold mb-1.5">
                    Full Name {!isDineIn && '*'}
                  </label>
                  <input
                    type="text"
                    autoComplete="name"
                    required={!isDineIn}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isDineIn ? 'Aapka naam (optional)' : 'Your full name'}
                    className="w-full px-4 py-3 rounded-xl bg-ivory/70 border border-gold/40 text-base sm:text-sm focus:outline-none focus:border-burgundy"
                  />
                </div>
                <div>
                  <label className="block text-xs text-charcoal/75 font-bold mb-1.5">
                    WhatsApp / Mobile Number {!isDineIn && '*'}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={13}
                    required={!isDineIn}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={isDineIn ? 'WhatsApp number (optional)' : '10-digit WhatsApp number'}
                    className="w-full px-4 py-3 rounded-xl bg-ivory/70 border border-gold/40 text-base sm:text-sm focus:outline-none focus:border-burgundy"
                  />
                </div>
              </div>

              {!isDineIn && (
                <>
                  <div>
                    <label className="block text-xs text-charcoal/75 font-bold mb-1.5">
                      Complete Delivery Address *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House / Flat No., Street, Sector / Colony, Hisar"
                      className="w-full px-4 py-3 rounded-xl bg-ivory/70 border border-gold/40 text-base sm:text-sm focus:outline-none focus:border-burgundy"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-charcoal/75 font-bold mb-1.5">
                        Landmark (Optional)
                      </label>
                      <input
                        type="text"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder="Near park, temple, gate..."
                        className="w-full px-4 py-3 rounded-xl bg-ivory/70 border border-gold/40 text-base sm:text-sm focus:outline-none focus:border-burgundy"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-charcoal/75 font-bold mb-1.5">
                        Delivery Instructions
                      </label>
                      <input
                        type="text"
                        value={deliveryInstructions}
                        onChange={(e) => setDeliveryInstructions(e.target.value)}
                        placeholder="Ring bell / call on arrival"
                        className="w-full px-4 py-3 rounded-xl bg-ivory/70 border border-gold/40 text-base sm:text-sm focus:outline-none focus:border-burgundy"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs text-charcoal/75 font-bold mb-1.5">
                  Kitchen / Special Instructions
                </label>
                <input
                  type="text"
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Any dietary preference, spice level, or serving note..."
                  className="w-full px-4 py-3 rounded-xl bg-ivory/70 border border-gold/40 text-base sm:text-sm focus:outline-none focus:border-burgundy"
                />
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-gold/30 p-5 sm:p-6 space-y-4 shadow-sm">
              <h2 className="font-serif text-2xl text-wine font-bold border-b border-cream pb-2.5">
                Payment Preference
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {isDineIn ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('PAY_AT_COUNTER')}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-colors ${
                        paymentMethod === 'PAY_AT_COUNTER'
                          ? 'border-burgundy bg-burgundy/5'
                          : 'border-cream hover:border-gold'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-wine">Pay After Meal</p>
                      <p className="text-[11px] text-charcoal/65 mt-0.5">Settle Cash / UPI at table</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('UPI')}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-colors ${
                        paymentMethod === 'UPI'
                          ? 'border-burgundy bg-burgundy/5'
                          : 'border-cream hover:border-gold'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-wine">UPI at Table</p>
                      <p className="text-[11px] text-charcoal/65 mt-0.5">GPay / PhonePe / Paytm</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('CASH')}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-colors ${
                        paymentMethod === 'CASH'
                          ? 'border-burgundy bg-burgundy/5'
                          : 'border-cream hover:border-gold'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-wine">Cash</p>
                      <p className="text-[11px] text-charcoal/65 mt-0.5">Pay directly in cash</p>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('CASH')}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-colors ${
                        paymentMethod === 'CASH'
                          ? 'border-burgundy bg-burgundy/5'
                          : 'border-cream hover:border-gold'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-wine">Cash on Delivery</p>
                      <p className="text-[11px] text-charcoal/65 mt-0.5">Pay upon delivery</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('UPI')}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-colors ${
                        paymentMethod === 'UPI'
                          ? 'border-burgundy bg-burgundy/5'
                          : 'border-cream hover:border-gold'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-wine">UPI on Delivery</p>
                      <p className="text-[11px] text-charcoal/65 mt-0.5">Scan rider UPI QR</p>
                    </button>
                    <button
                      type="button"
                      disabled={!settings.onlineGatewayConfigured}
                      onClick={() => setPaymentMethod('ONLINE')}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-colors ${
                        !settings.onlineGatewayConfigured
                          ? 'border-cream opacity-50 cursor-not-allowed'
                          : paymentMethod === 'ONLINE'
                          ? 'border-burgundy bg-burgundy/5'
                          : 'border-cream hover:border-gold'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-wine">Online Gateway</p>
                      <p className="text-[11px] text-charcoal/65 mt-0.5">
                        {settings.onlineGatewayConfigured ? 'Cards / NetBanking' : 'Gateway unconfigured'}
                      </p>
                    </button>
                  </>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sticky bottom-3 z-20 py-4 rounded-full bg-burgundy text-ivory hover:bg-wine disabled:opacity-60 text-base font-extrabold flex items-center justify-center gap-2 shadow-luxury transition-colors"
            >
              <CheckCircle2 className="w-5 h-5 text-gold" />
              <span>
                {submitting
                  ? 'Order bhej rahe hain...'
                  : `Place Order • ${formatINR(grandTotal)}`}
              </span>
            </button>
          </form>

          <div className="lg:col-span-5 order-1 lg:order-2">
            <div className="bg-white rounded-3xl border border-gold/35 p-5 sm:p-6 lg:sticky lg:top-24 shadow-card space-y-4">
              <h2 className="font-serif text-2xl text-wine font-bold border-b border-cream pb-3">
                Order Summary
              </h2>

              <div className="space-y-3 max-h-64 lg:max-h-80 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={item.key} className="flex justify-between gap-3 text-sm border-b border-cream pb-2.5">
                    <div>
                      <p className="font-bold text-charcoal">
                        {item.name}
                        {item.variantLabel && (
                          <span className="text-xs text-burgundy"> ({item.variantLabel})</span>
                        )}
                      </p>
                      <p className="text-xs text-charcoal/65">
                        {formatINR(item.price)} × {item.quantity}
                      </p>
                      {item.cookingInstructions && (
                        <p className="text-[11px] italic text-burgundy mt-0.5">
                          Note: {item.cookingInstructions}
                        </p>
                      )}
                    </div>
                    <span className="font-extrabold text-charcoal shrink-0">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-sm pt-2 border-t border-cream">
                <div className="flex justify-between text-charcoal/80">
                  <span>Item Subtotal</span>
                  <span className="font-semibold">{formatINR(subtotal)}</span>
                </div>
                {!isDineIn && (
                  <div className="flex justify-between text-charcoal/80">
                    <span>
                      Delivery Fee{' '}
                      {subtotal >= freeThreshold && (
                        <span className="text-xs text-emerald-700 font-bold">(Free ≥ ₹{freeThreshold})</span>
                      )}
                    </span>
                    <span className="font-semibold">{deliveryCharge === 0 ? 'FREE' : formatINR(deliveryCharge)}</span>
                  </div>
                )}
                {taxRate > 0 && (
                  <div className="flex justify-between text-charcoal/80">
                    <span>GST ({taxRate}%)</span>
                    <span className="font-semibold">{formatINR(taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-extrabold text-wine pt-3 border-t border-gold/30">
                  <span>Total Payable</span>
                  <span>{formatINR(grandTotal)}</span>
                </div>
              </div>

              <div className="bg-ivory rounded-2xl border border-gold/25 p-3.5 flex items-center gap-2.5 text-xs text-charcoal/75">
                <ShieldCheck className="w-4 h-4 text-burgundy shrink-0" />
                <span>Prices are verified live from KaranDeep&apos;s kitchen menu.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CheckoutPage;
