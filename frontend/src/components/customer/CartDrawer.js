import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ShoppingBag, UtensilsCrossed, Truck, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useCart } from '../../context/CartContext';
import { useOrderingMode } from '../../context/OrderingModeContext';
import { useSettings } from '../../context/SettingsContext';
import { padTableNumber } from '../../utils/format';

function CartDrawer({ isOpen, onClose }) {
  const { items, updateQuantity, updateInstructions, removeItem, clearCart } = useCart();
  const { mode, tableInfo } = useOrderingMode();
  const { settings } = useSettings();
  const [confirmClear, setConfirmClear] = useState(false);
  const navigate = useNavigate();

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
