import React, { useState, memo } from 'react';
import { Plus, Minus, Sparkles, Award } from 'lucide-react';
import { useCartActions } from '../../context/CartContext';
import { formatINR } from '../../utils/format';
import { getStaticDishImage } from '../../utils/menuImages';

function MenuItemCard({ item, qty = 0, variantQtys = '' }) {
  const { addItem, updateQuantity } = useCartActions();
  const hasVariants = Array.isArray(item.variants) && item.variants.length > 0;
  const [selectedVariant, setSelectedVariant] = useState(
    hasVariants ? item.variants[0].label : ''
  );
  const [justAdded, setJustAdded] = useState(false);

  const activePrice = hasVariants
    ? (item.variants.find((v) => v.label === selectedVariant)?.price ?? item.price)
    : item.price;

  const cartKey = `item:${item._id}:${hasVariants ? selectedVariant : ''}`;

  let currentQty = qty;
  if (hasVariants && variantQtys) {
    const prefix = `${selectedVariant}:`;
    const part = variantQtys.split('|').find((p) => p.startsWith(prefix));
    currentQty = part ? Number(part.slice(prefix.length)) || 0 : 0;
  }

  function buzz() {
    try {
      if (navigator.vibrate) navigator.vibrate(10);
    } catch (_e) {
      /* unsupported */
    }
  }

  function triggerPop() {
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 750);
  }

  function handleAdd() {
    if (!item.isAvailable) return;
    buzz();
    triggerPop();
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
      className={`bg-white rounded-3xl border overflow-hidden transition-[transform,box-shadow,border-color] duration-200 butter-ease flex flex-col justify-between ${
        item.isAvailable
          ? 'border-gold/30 hover:border-burgundy/40 hover:shadow-card sm:hover:-translate-y-0.5'
          : 'border-charcoal/15 opacity-65'
      }`}
    >
      <div className="relative w-full h-32 sm:h-44 shrink-0 overflow-hidden bg-cream">
        <img
          src={staticImgSrc}
          alt={item.name}
          className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
          width="640"
          height="480"
        />
        {!item.isAvailable && (
          <div className="absolute inset-0 bg-charcoal/55 flex items-center justify-center">
            <span className="px-2.5 py-1 rounded-full bg-ivory text-charcoal text-[11px] font-extrabold text-center">
              Unavailable
            </span>
          </div>
        )}
        <span
          title="Pure Vegetarian"
          className="absolute top-2.5 left-2.5 w-4 h-4 rounded-sm bg-white/95 border-2 border-emerald-700 flex items-center justify-center shadow-sm"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-700" />
        </span>
        {item.isPopular && (
          <span className="inline-flex absolute top-2.5 left-8 items-center gap-1 text-[10px] sm:text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-burgundy text-ivory shadow-sm">
            <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Popular
          </span>
        )}
        {item.isRecommended && (
          <span className="hidden sm:inline-flex absolute top-2.5 right-2.5 items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-gold text-wine shadow-sm">
            <Award className="w-3 h-3" /> Chef&apos;s Pick
          </span>
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div className="p-3 sm:p-5 pb-1.5 sm:pb-2">
          <h3 className="font-sans text-sm sm:text-lg font-bold text-wine leading-snug line-clamp-2">
            {item.name}
            {item.unitLabel && (
              <span className="ml-1 text-[10px] sm:text-[11px] font-bold text-charcoal/55">{item.unitLabel}</span>
            )}
          </h3>

          {item.isRecommended && (
            <p className="sm:hidden text-[10px] font-bold text-burgundy mt-0.5">
              ★ Chef&apos;s Pick
            </p>
          )}

          {item.description && (
            <p className="hidden sm:block text-xs sm:text-sm text-charcoal/70 mt-1 leading-relaxed line-clamp-2">
              {item.description}
            </p>
          )}

          {hasVariants && (
            <div className="mt-2 flex flex-wrap gap-1 sm:gap-1.5">
              {item.variants.map((v) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => setSelectedVariant(v.label)}
                  className={`px-2 py-1 sm:px-3 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-bold border transition-colors ${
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

        <div className="relative px-3 sm:px-5 pb-3 sm:pb-4 pt-2 sm:pt-3 flex items-center justify-between gap-1 border-t border-cream">
          <span className="text-sm sm:text-xl font-extrabold text-charcoal">{formatINR(activePrice)}</span>

          {justAdded && (
            <span className="kd-rise absolute -top-6 right-2.5 px-2.5 py-0.5 rounded-full bg-gold text-wine text-[10px] sm:text-[11px] font-extrabold shadow-md pointer-events-none">
              +1 Added ✨
            </span>
          )}

          {!item.isAvailable ? (
            <span className="text-[10px] sm:text-xs px-2.5 py-1 rounded-full bg-cream text-charcoal/55 font-bold">
              Unavailable
            </span>
          ) : currentQty > 0 ? (
            <div className="flex items-center rounded-full bg-burgundy text-ivory shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => updateQuantity(cartKey, currentQty - 1)}
                className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 active:scale-95 active:bg-wine hover:bg-wine transition-colors"
                aria-label="Decrease"
              >
                <Minus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              <span key={currentQty} className="kd-pop min-w-[1.2rem] sm:min-w-[1.5rem] text-center text-xs sm:text-sm font-bold">{currentQty}</span>
              <button
                type="button"
                onClick={() => {
                  buzz();
                  triggerPop();
                  updateQuantity(cartKey, currentQty + 1);
                }}
                className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 active:scale-95 active:bg-wine hover:bg-wine transition-colors"
                aria-label="Increase"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              className="px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full border-2 border-burgundy text-burgundy active:scale-95 active:bg-burgundy active:text-ivory hover:bg-burgundy hover:text-ivory text-xs sm:text-sm font-extrabold transition-all duration-150 shrink-0"
            >
              + Add
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(MenuItemCard);
