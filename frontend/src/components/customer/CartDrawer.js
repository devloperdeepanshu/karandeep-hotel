import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ShoppingBag, UtensilsCrossed, Truck, ArrowRight, Sparkles, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useOrderingMode } from '../../context/OrderingModeContext';
import { useSettings } from '../../context/SettingsContext';
import { padTableNumber } from '../../utils/format';
import { getStaticDishImage } from '../../utils/menuImages';

function CartDrawer({ isOpen, onClose }) {
  const { items, addItem, updateQuantity, updateInstructions, removeItem, clearCart } = useCart();
  const { mode, tableInfo } = useOrderingMode();
  const { settings } = useSettings();
  const [confirmClear, setConfirmClear] = useState(false);
  const [pairingPool, setPairingPool] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen || items.length === 0 || pairingPool.length > 0) return;
    api
      .get('/menu')
      .then(({ data }) => {
        const available = (data.items || []).filter((i) => i.isAvailable);
        setPairingPool(available);
      })
      .catch(() => {});
  }, [isOpen, items.length, pairingPool.length]);

  const mealProgress = useMemo(() => {
    const cats = items.map((i) => (i.categoryName || '').toLowerCase());
    const hasMains = cats.some((c) => c.includes('main') || c.includes('paneer') || c.includes('thali') || c.includes('special') || c.includes('sizzler') || c.includes('south') || c.includes('chinese') || c.includes('pizza'));
    const hasBreadsOrRice = cats.some((c) => c.includes('bread') || c.includes('roti') || c.includes('rice'));
    const hasDrinksOrSweets = cats.some((c) => c.includes('drink') || c.includes('dessert') || c.includes('sweet') || c.includes('raita'));
    return { hasMains, hasBreadsOrRice, hasDrinksOrSweets };
  }, [items]);

  const smartPairings = useMemo(() => {
    if (items.length === 0 || pairingPool.length === 0) return [];
    const inCartNames = new Set(items.map((i) => (i.name || '').toLowerCase()));
    const picks = [];
    const wantKeywords = [];
    if (!mealProgress.hasBreadsOrRice) wantKeywords.push(/butter naan|tandoori roti|laccha|jeera rice/i);
    if (!mealProgress.hasDrinksOrSweets) wantKeywords.push(/boondi raita|lassi|gulab jamun|cold coffee|virgin mojito/i);
    wantKeywords.forEach((rx) => {
      const found = pairingPool.find((p) => rx.test(p.name) && !inCartNames.has(p.name.toLowerCase()));
      if (found && !picks.some((x) => x._id === found._id)) picks.push(found);
    });
    if (picks.length < 3) {
      for (const item of pairingPool) {
        if (picks.length >= 3) break;
        const c = (item.categoryName || '').toLowerCase();
        if (
          (c.includes('bread') || c.includes('raita') || c.includes('drink') || c.includes('sweet')) &&
          !inCartNames.has(item.name.toLowerCase()) &&
          !picks.some((x) => x._id === item._id)
        ) {
          picks.push(item);
        }
      }
    }
    return picks.slice(0, 3);
  }, [items, pairingPool, mealProgress]);

  const totalDishes = items.reduce((sum, it) => sum + (it.quantity || 0), 0);
  const freeThreshold = Number(settings.freeDeliveryThreshold || 500);

  function handleCheckout() {
    onClose();
    navigate('/checkout');
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-charcoal/50"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36, mass: 0.85 }}
            className="relative w-full max-w-md bg-ivory h-full flex flex-col rounded-l-3xl border-l border-gold/30 shadow-2xl z-10 overflow-hidden will-change-transform"
          >
            {/* Header */}
            <div className="bg-wine text-ivory px-6 py-4 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-2xl text-gold">Your Order</h2>
                <p className="text-xs text-ivory/85 flex items-center gap-1.5 mt-0.5 font-medium">
                  {mode === 'DINE_IN' && tableInfo ? (
                    <>
                      <UtensilsCrossed className="w-3.5 h-3.5 text-gold" />
                      <span>Dine-in • Table {padTableNumber(tableInfo.tableNumber)}</span>
                    </>
                  ) : (
                    <>
                      <Truck className="w-3.5 h-3.5 text-gold" />
                      <span>Home Delivery • Hisar</span>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full text-ivory/80 hover:text-gold hover:bg-white/10"
                aria-label="Close Cart"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {mode === 'HOME_DELIVERY' && items.length > 0 && (
              <div className="bg-cream px-5 py-2.5 border-b border-gold/20 text-xs font-semibold text-wine">
                Free Home Delivery available on orders ₹{freeThreshold}+ • Final bill shared on confirmation.
              </div>
            )}

            {items.length > 0 && (
              <div className="bg-ivory/90 px-5 py-2.5 border-b border-gold/20 flex items-center justify-between gap-2 text-[11px] font-extrabold">
                {[
                  ['Mains', mealProgress.hasMains],
                  ['Breads / Rice', mealProgress.hasBreadsOrRice],
                  ['Raita / Drinks', mealProgress.hasDrinksOrSweets],
                ].map(([label, done]) => (
                  <span
                    key={label}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border ${
                      done
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-white text-charcoal/55 border-gold/25'
                    }`}
                  >
                    {done ? <Check className="w-3 h-3" /> : <span className="w-1.5 h-1.5 rounded-full bg-gold" />}
                    {label}
                  </span>
                ))}
              </div>
            )}

            {/* Items */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              {items.length === 0 ? (
                <div className="text-center py-16 px-4">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-cream flex items-center justify-center">
                    <ShoppingBag className="w-7 h-7 text-burgundy/65" />
                  </div>
                  <h3 className="font-serif text-2xl text-wine mb-1">Your platter is empty</h3>
                  <p className="text-sm text-charcoal/70 mb-6">
                    Add delicious dishes from our menu to get started.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/menu');
                    }}
                    className="px-6 py-2.5 rounded-full bg-burgundy text-ivory text-xs font-bold hover:bg-wine transition-colors"
                  >
                    Explore Menu
                  </button>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {items.map((item) => (
                    <motion.div
                      key={item.key}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 24 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="bg-white rounded-2xl border border-gold/25 p-4 shadow-sm space-y-2.5"
                    >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-charcoal text-sm leading-snug">
                          {item.name}
                          {item.variantLabel && (
                            <span className="ml-1.5 text-xs text-burgundy font-bold">
                              ({item.variantLabel})
                            </span>
                          )}
                        </h4>
                        <p className="text-xs text-charcoal/65 mt-0.5 font-semibold">
                          Quantity: <strong className="text-wine">{item.quantity}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center rounded-full border border-gold/40 bg-ivory overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.key, item.quantity - 1)}
                            className="p-2.5 hover:bg-cream active:bg-cream text-wine"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[1.5rem] text-center text-sm font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.key, item.quantity + 1)}
                            className="p-2.5 hover:bg-cream active:bg-cream text-wine"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.key)}
                          className="p-2 rounded-full text-charcoal/45 hover:text-red-700 hover:bg-red-50"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={item.cookingInstructions || ''}
                      onChange={(e) => updateInstructions(item.key, e.target.value)}
                      placeholder="Cooking note (e.g., less spicy, extra butter)"
                      className="w-full text-base sm:text-xs px-3 py-2.5 rounded-xl bg-ivory/80 border border-gold/25 focus:outline-none focus:border-burgundy"
                    />
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              {/* Smart 1-Tap Meal Pairings */}
              {smartPairings.length > 0 && (
                <div className="pt-2">
                  <p className="text-xs font-extrabold text-burgundy flex items-center gap-1.5 mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-gold" /> Complete Your Meal (1-Tap Add)
                  </p>
                  <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-hide">
                    {smartPairings.map((pair) => {
                      const hasVars = Array.isArray(pair.variants) && pair.variants.length > 0;
                      const unitPrice = hasVars ? pair.variants[0].price : pair.price;
                      return (
                        <div
                          key={pair._id}
                          className="min-w-[155px] max-w-[170px] shrink-0 bg-white rounded-2xl border border-gold/30 p-2.5 flex items-center gap-2.5 shadow-sm"
                        >
                          <img
                            src={getStaticDishImage(pair)}
                            alt={pair.name}
                            className="w-11 h-11 rounded-xl object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-wine truncate">{pair.name}</p>
                            <button
                              type="button"
                              onClick={() =>
                                addItem({
                                  menuItemId: pair._id,
                                  name: pair.name,
                                  categoryName: pair.categoryName,
                                  variantLabel: hasVars ? pair.variants[0].label : '',
                                  price: unitPrice,
                                  quantity: 1,
                                })
                              }
                              className="mt-1 px-2.5 py-0.5 rounded-full bg-burgundy text-ivory hover:bg-wine text-[11px] font-extrabold inline-flex items-center gap-0.5"
                            >
                              <Plus className="w-3 h-3" /> Add
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-gold/25 bg-cream p-5 space-y-3">
                <div className="rounded-2xl bg-white/80 border border-gold/30 px-4 py-3 text-xs space-y-1">
                  <div className="flex justify-between font-extrabold text-wine text-sm">
                    <span>Selected Dishes</span>
                    <span>{totalDishes} {totalDishes === 1 ? 'Item' : 'Items'}</span>
                  </div>
                  <p className="text-charcoal/75 leading-relaxed">
                    Final payable bill will be shared at the counter (and on WhatsApp once payment is completed).
                  </p>
                </div>

                {!confirmClear ? (
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="px-4 py-3 rounded-full border border-burgundy/40 text-burgundy text-xs font-bold hover:bg-burgundy/5"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={handleCheckout}
                      className="flex-1 py-3.5 px-4 rounded-full bg-burgundy text-ivory hover:bg-wine text-sm font-extrabold flex items-center justify-center gap-2 transition-colors shadow"
                    >
                      <span>{mode === 'DINE_IN' ? 'Place Order' : 'Proceed to Checkout'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-red-200 p-3 text-xs space-y-2">
                    <p className="font-bold text-charcoal">Clear all items from your cart?</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          clearCart();
                          setConfirmClear(false);
                        }}
                        className="flex-1 py-2 rounded-full bg-red-600 text-white font-bold"
                      >
                        Yes, Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="flex-1 py-2 rounded-full border border-charcoal/25 text-charcoal font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export default CartDrawer;
