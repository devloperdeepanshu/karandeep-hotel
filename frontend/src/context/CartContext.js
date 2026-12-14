import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useOrderingMode } from './OrderingModeContext';

const CartContext = createContext(null);

function makeCartKey(item) {
  const baseId = item.menuItemId || item.offerId;
  const variant = item.variantLabel || '';
  return `${item.offerId ? 'offer' : 'item'}:${baseId}:${variant}`;
}

export function CartProvider({ children }) {
  const { mode, tableInfo } = useOrderingMode();
  const storageKey =
    mode === 'DINE_IN' && tableInfo?.tableNumber
      ? `karandeep_cart_DINE_IN_T${tableInfo.tableNumber}`
      : `karandeep_cart_${mode}`;

  const [items, setItems] = useState([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      setItems(Array.isArray(saved) ? saved : []);
    } catch (_e) {
      setItems([]);
    }
  }, [storageKey]);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(items));
  }, [storageKey, items]);

  const addItem = useCallback((entry) => {
    const key = makeCartKey(entry);
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + (entry.quantity || 1) };
        return next;
      }
      return [
        ...prev,
        {
          key,
          menuItemId: entry.menuItemId || null,
          offerId: entry.offerId || null,
          name: entry.name,
          categoryName: entry.categoryName || '',
          variantLabel: entry.variantLabel || '',
          price: Number(entry.price),
          quantity: entry.quantity || 1,
          cookingInstructions: entry.cookingInstructions || '',
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((key, quantity) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => i.key !== key);
      }
      return prev.map((i) => (i.key === key ? { ...i, quantity } : i));
    });
  }, []);

  const updateInstructions = useCallback((key, cookingInstructions) => {
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, cookingInstructions } : i)));
  }, []);

  const removeItem = useCallback((key) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    localStorage.removeItem(storageKey);
  }, [storageKey]);

  const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalQuantity,
        subtotal,
        addItem,
        updateQuantity,
        updateInstructions,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}

export default CartContext;
