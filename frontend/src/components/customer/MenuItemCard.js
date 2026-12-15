import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Minus, Sparkles, Award } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatINR } from '../../utils/format';
import { getStaticDishImage } from '../../utils/menuImages';

function MenuItemCard({ item }) {
  const { items, addItem, updateQuantity } = useCart();
  const hasVariants = Array.isArray(item.variants) && item.variants.length > 0;
  const [selectedVariant, setSelectedVariant] = useState(
    hasVariants ? item.variants[0].label : ''
  );

  const activePrice = hasVariants
    ? (item.variants.find((v) => v.label === selectedVariant)?.price ?? item.price)
    : item.price;

  const cartKey = `item:${item._id}:${hasVariants ? selectedVariant : ''}`;
  const cartEntry = items.find((i) => i.key === cartKey);

  function handleAdd() {
    if (!item.isAvailable) return;
    addItem({
      menuItemId: item._id,
      name: item.name,
      categoryName: item.categoryName,
      variantLabel: hasVariants ? selectedVariant : '',
      price: activePrice,
      quantity: 1,
    });
  }

  const staticImgSrc = getStaticDishImage(item);

  return (
    <div
      className={`bg-white rounded-3xl border overflow-hidden transition-[transform,box-shadow,border-color] duration-300 butter-ease flex flex-col justify-between ${
        item.isAvailable
          ? 'border-gold/30 hover:border-burgundy/40 hover:shadow-card hover:-translate-y-1'
          : 'border-charcoal/15 opacity-65'
      }`}
    >
      <div>
        {/* Static Frontend Food Photo (never stored in MongoDB) */}
        <div className="relative h-40 overflow-hidden bg-cream">
          <img
            src={staticImgSrc}
            alt={item.name}
            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
            loading="lazy"
            decoding="async"
            width="640"
            height="480"
          />
          {!item.isAvailable && (
            <div className="absolute inset-0 bg-charcoal/55 flex items-center justify-center">
              <span className="px-3.5 py-1 rounded-full bg-ivory text-charcoal text-xs font-extrabold">
                Currently Unavailable
              </span>
            </div>
          )}
          <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
            <span
              title="Pure Vegetarian"
              className="w-5 h-5 rounded-md bg-white/95 border-2 border-emerald-700 flex items-center justify-center shadow-sm"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-700" />
            </span>
            {item.isPopular && (
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-burgundy text-ivory shadow-sm">
                <Sparkles className="w-3 h-3" /> Popular
              </span>
            )}
            {item.isRecommended && (
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-gold text-wine shadow-sm">
                <Award className="w-3 h-3" /> Chef&apos;s Pick
              </span>
            )}
          </div>
          {item.unitLabel && (
            <span className="absolute bottom-2.5 right-3 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-white/95 text-wine shadow-sm">
              {item.unitLabel}
            </span>
          )}
        </div>

        <div className="p-4 sm:p-5">
          <h3 className="font-sans text-lg font-bold text-wine leading-snug">
            {item.name}
          </h3>

          {item.description && (
            <p className="text-sm text-charcoal/70 mt-1.5 leading-relaxed line-clamp-2">
              {item.description}
            </p>
          )}

          {hasVariants && (
            <div className="mt-3 flex flex-wrap gap-2">
              {item.variants.map((v) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => setSelectedVariant(v.label)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                    selectedVariant === v.label
                      ? 'bg-burgundy text-ivory border-burgundy'
                      : 'bg-ivory text-charcoal border-gold/40 hover:border-burgundy'
                  }`}
                >
                  {v.label} • {formatINR(v.price)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="px-4 sm:px-5 pb-4 pt-3 flex items-center justify-between border-t border-cream">
        <span className="text-xl font-extrabold text-charcoal">{formatINR(activePrice)}</span>

        {!item.isAvailable ? (
          <span className="text-xs px-3 py-1.5 rounded-full bg-cream text-charcoal/55 font-bold">
            Out of Stock
          </span>
        ) : cartEntry ? (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
            className="flex items-center rounded-full bg-burgundy text-ivory shadow-sm overflow-hidden"
          >
            <motion.button
              whileTap={{ scale: 0.88 }}
              type="button"
              onClick={() => updateQuantity(cartKey, cartEntry.quantity - 1)}
              className="px-3 py-1.5 hover:bg-wine transition-colors"
              aria-label="Decrease"
            >
              <Minus className="w-3.5 h-3.5" />
            </motion.button>
            <span className="px-2.5 text-sm font-bold">{cartEntry.quantity}</span>
            <motion.button
              whileTap={{ scale: 0.88 }}
              type="button"
              onClick={() => updateQuantity(cartKey, cartEntry.quantity + 1)}
              className="px-3 py-1.5 hover:bg-wine transition-colors"
              aria-label="Increase"
            >
              <Plus className="w-3.5 h-3.5" />
            </motion.button>
          </motion.div>
        ) : (
          <motion.button
            whileTap={{ scale: 0.93 }}
            type="button"
            onClick={handleAdd}
            className="px-5 py-2 rounded-full border-2 border-burgundy text-burgundy hover:bg-burgundy hover:text-ivory text-xs font-extrabold transition-colors duration-200"
          >
            + Add
          </motion.button>
        )}
      </div>
    </div>
  );
}

export default MenuItemCard;
