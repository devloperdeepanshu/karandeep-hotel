import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Sparkles,
  UtensilsCrossed,
  Truck,
  ShoppingBag,
  Plus,
  X,
  ArrowUp,
  Dices,
} from 'lucide-react';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import { useCart } from '../../context/CartContext';
import { useOrderingMode } from '../../context/OrderingModeContext';
import { useSettings } from '../../context/SettingsContext';
import MenuItemCard from '../../components/customer/MenuItemCard';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR, padTableNumber } from '../../utils/format';
import { getStaticDishImage } from '../../utils/menuImages';

function categoryEmoji(name = '') {
  const n = name.toLowerCase();
  if (n.includes('soup')) return '🍲';
  if (n.includes('sizzler')) return '🔥';
  if (n.includes('pizza')) return '🍕';
  if (n.includes('south')) return '🥞';
  if (n.includes('chinese') || n.includes('noodle')) return '🥡';
  if (n.includes('rice') || n.includes('biryani')) return '🍚';
  if (n.includes('bread') || n.includes('roti') || n.includes('naan')) return '🫓';
  if (n.includes('paneer')) return '🧀';
  if (n.includes('special') || n.includes('thali')) return '⭐';
  if (n.includes('starter') || n.includes('snack') || n.includes('chaat')) return '🥟';
  if (n.includes('sweet') || n.includes('dessert') || n.includes('ice')) return '🍮';
  if (n.includes('drink') || n.includes('beverage') || n.includes('shake')) return '🥤';
  return '🍽️';
}

const MOOD_FILTERS = [
  { key: 'ALL', label: 'All Moods' },
  { key: 'SABZI_ROTI', label: '🍛 Sabzi & Roti' },
  { key: 'CHEFS_PICK', label: "🔥 Chef's Picks" },
  { key: 'PANEER_CURRIES', label: '🧀 Paneer & Curries' },
  { key: 'SNACKS_CHAAT', label: '⚡ Snacks & Chaat' },
  { key: 'BREADS_RICE', label: '🫓 Breads & Rice' },
  { key: 'SWEETS_DRINKS', label: '🍮 Sweets & Drinks' },
];

const ALL_VIEW_CATEGORY_ORDER = [
  'Main Course',
  'Breads / Roti',
  'Paneer Special',
  'Rice',
  'Salad / Raita',
  'KaranDeep Special',
  'Special Thali',
  'Starter / Snacks',
  'Sizzlers',
  'Chinese',
  'South Indian',
  'Pizza Corner',
  'Chaat Counter',
  'Soups',
  'Desserts',
  'Sweets',
  'Drinks / Beverages',
];

function getCategoryPriority(name = '') {
  const idx = ALL_VIEW_CATEGORY_ORDER.findIndex(
    (c) => c.toLowerCase() === String(name).trim().toLowerCase()
  );
  return idx >= 0 ? idx : 99;
}

function matchesMood(item, moodKey) {
  if (moodKey === 'ALL') return true;
  const cat = (item.categoryName || '').toLowerCase();
  if (moodKey === 'SABZI_ROTI') return cat.includes('main course') || cat.includes('paneer') || cat.includes('bread') || cat.includes('roti');
  if (moodKey === 'CHEFS_PICK') return Boolean(item.isPopular || item.isRecommended || item.isSpecial);
  if (moodKey === 'PANEER_CURRIES') return cat.includes('paneer') || cat.includes('main course') || cat.includes('karandeep special') || cat.includes('thali');
  if (moodKey === 'SNACKS_CHAAT') return cat.includes('starter') || cat.includes('chaat') || cat.includes('pizza') || cat.includes('chinese') || cat.includes('sizzler') || cat.includes('south');
  if (moodKey === 'BREADS_RICE') return cat.includes('bread') || cat.includes('roti') || cat.includes('rice');
  if (moodKey === 'SWEETS_DRINKS') return cat.includes('sweet') || cat.includes('dessert') || cat.includes('drink');
  return true;
}

function MenuPage({ onOpenCart, embedded = false }) {
  const [searchParams] = useSearchParams();
  const initialCatParam = searchParams.get('cat') || '';
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyPopular, setOnlyPopular] = useState(false);
  const [moodFilter, setMoodFilter] = useState('ALL');
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [surpriseDish, setSurpriseDish] = useState(null);

  const { items: cartItems, qtyByKey, totalQuantity, addItem } = useCart();

  const cartCountByCategory = useMemo(() => {
    const counts = {};
    cartItems.forEach((ci) => {
      if (ci.categoryName) {
        counts[ci.categoryName] = (counts[ci.categoryName] || 0) + (ci.quantity || 0);
      }
    });
    return counts;
  }, [cartItems]);

  const pickSurpriseDish = useCallback(() => {
    const pool = items.filter(
      (i) => i.isAvailable && (i.isPopular || i.isRecommended || i.isSpecial)
    );
    const candidates = pool.length > 0 ? pool : items.filter((i) => i.isAvailable);
    if (candidates.length === 0) return;
    const filtered = candidates.length > 1 && surpriseDish
      ? candidates.filter((c) => c._id !== surpriseDish._id)
      : candidates;
    const pick = filtered[Math.floor(Math.random() * filtered.length)];
    setSurpriseDish(pick);
  }, [items, surpriseDish]);
  const { mode, tableInfo } = useOrderingMode();
  const { settings } = useSettings();

  const fetchMenu = useCallback(async () => {
    try {
      const { data } = await api.get('/menu');
      const cats = data.categories || [];
      setCategories(cats);
      setItems(data.items || []);
      setOffers(data.offers || []);
      if (initialCatParam && cats.length > 0) {
        const match = cats.find(
          (c) =>
            c._id === initialCatParam ||
            c.name.toLowerCase() === initialCatParam.trim().toLowerCase()
        );
        if (match) setSelectedCategory(match._id);
      }
    } catch (_err) {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [initialCatParam]);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 520;
      setShowScrollTop((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    fetchMenu();
    const socket = getSocket();
    socket.on('menu:updated', fetchMenu);
    return () => {
      socket.off('menu:updated', fetchMenu);
    };
  }, [fetchMenu]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
      if (onlyPopular && !item.isPopular && !item.isRecommended) return false;
      if (!matchesMood(item, moodFilter)) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const hit =
          item.name.toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q) ||
          (item.categoryName || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, selectedCategory, onlyPopular, moodFilter, searchTerm]);

  const sortedCategories = useMemo(
    () =>
      [...categories].sort(
        (a, b) => getCategoryPriority(a.name) - getCategoryPriority(b.name)
      ),
    [categories]
  );

  const popularShowcase = useMemo(() => {
    const popularPool = items.filter(
      (i) => i.isAvailable && (i.isPopular || i.isRecommended)
    );
    // Prioritize a delicious mix of Sabzi, Paneer, Roti/Naan, and Favorites right at the top
    const topCategories = ['Main Course', 'Paneer Special', 'Breads / Roti', 'KaranDeep Special'];
    const picked = [];
    topCategories.forEach((catName) => {
      const catMatches = popularPool.filter(
        (i) => (i.categoryName || '').toLowerCase() === catName.toLowerCase()
      );
      catMatches.slice(0, 2).forEach((m) => picked.push(m));
    });
    for (const item of popularPool) {
      if (picked.length >= 9) break;
      if (!picked.some((p) => p._id === item._id)) picked.push(item);
    }
    return picked.slice(0, 9);
  }, [items]);

  const showPopularSection =
    selectedCategory === 'ALL' &&
    !onlyPopular &&
    moodFilter === 'ALL' &&
    !searchTerm.trim() &&
    popularShowcase.length > 0;

  const groupedByCategory = useMemo(() => {
    const map = new Map();
    sortedCategories.forEach((c) => map.set(c._id, { category: c, items: [] }));
    filteredItems.forEach((item) => {
      if (map.has(item.category)) {
        map.get(item.category).items.push(item);
      } else {
        const key = item.categoryName || 'Other';
        if (!map.has(key)) map.set(key, { category: { _id: key, name: key }, items: [] });
        map.get(key).items.push(item);
      }
    });
    return Array.from(map.values())
      .filter((g) => g.items.length > 0)
      .sort((a, b) => getCategoryPriority(a.category.name) - getCategoryPriority(b.category.name));
  }, [sortedCategories, filteredItems]);

  if (loading) {
    return <LuxuryLoader label="Loading the KaranDeep Menu..." />;
  }

  return (
    <div className={`bg-ivory pb-28 ${embedded ? '' : 'min-h-screen'}`}>
      {/* Friendly Rounded Header Banner (hidden when shown inside the Dine-In page) */}
      {!embedded && (
      <section className="bg-wine text-ivory py-10 px-4 sm:px-6 rounded-b-3xl shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full bg-gold/20 text-gold text-xs font-bold mb-2">
              100% Pure Vegetarian
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl text-ivory font-bold">
              Our Digital Menu
            </h1>
            <p className="text-sm text-ivory/85 mt-1.5">
              Freshly prepared to order • Exact KaranDeep Hisar dining prices
            </p>
          </div>

          <div className="rounded-2xl border border-gold/40 bg-burgundy/65 px-5 py-3.5 text-sm">
            {mode === 'DINE_IN' && tableInfo ? (
              <div className="flex items-center gap-3">
                <UtensilsCrossed className="w-5 h-5 text-gold shrink-0" />
                <div>
                  <p className="text-xs text-gold font-bold">Dine-In Mode Active</p>
                  <p className="text-base font-bold">
                    Ordering for Table {padTableNumber(tableInfo.tableNumber)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Truck className="w-5 h-5 text-gold shrink-0" />
                <div>
                  <p className="text-xs text-gold font-bold">Home Delivery Mode</p>
                  <p className="text-xs text-ivory/90">
                    Free delivery on orders ≥ {formatINR(settings.freeDeliveryThreshold || 500)}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* Special Offers Strip */}
      {offers.length > 0 && (
        <section className="bg-cream/65 border-b border-gold/20 py-5 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center gap-2 text-xs text-burgundy font-extrabold mb-3">
              <Sparkles className="w-4 h-4 text-gold" /> Special Thalis &amp; House Offers
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
              {offers.map((offer) => (
                <div
                  key={offer._id}
                  className="min-w-[270px] max-w-[300px] bg-white rounded-2xl border border-gold/35 p-4 flex flex-col justify-between shrink-0 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-burgundy text-ivory font-bold">
                        {offer.badgeText || offer.offerType}
                      </span>
                      {offer.price != null && (
                        <span className="text-xl font-extrabold text-wine">
                          {formatINR(offer.price)}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-lg text-wine">{offer.title}</h3>
                    <p className="text-xs text-charcoal/70 mt-1 line-clamp-2">
                      {offer.description}
                    </p>
                  </div>
                  {offer.isOrderableItem && offer.price != null && (
                    <button
                      type="button"
                      onClick={() =>
                        addItem({
                          offerId: offer._id,
                          name: offer.title,
                          categoryName: 'Special Thali & Offers',
                          price: offer.price,
                          quantity: 1,
                        })
                      }
                      className="mt-3 w-full py-2 rounded-full border-2 border-burgundy text-burgundy hover:bg-burgundy hover:text-ivory text-xs font-extrabold flex items-center justify-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Sticky Search & Category Pills */}
      <div className="sticky top-[92px] z-30 bg-ivory border-b border-gold/20 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-charcoal/50 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search dishes…"
                className="w-full pl-11 pr-10 py-3 rounded-full bg-white border border-gold/40 text-base sm:text-sm focus:outline-none focus:border-burgundy"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-charcoal/45 hover:text-charcoal"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setOnlyPopular((v) => !v)}
              className={`px-4 py-2.5 rounded-full text-xs font-extrabold border transition-colors shrink-0 ${
                onlyPopular
                  ? 'bg-burgundy text-ivory border-burgundy'
                  : 'bg-white text-wine border-gold/40 hover:border-burgundy'
              }`}
            >
              ★ Popular
            </button>

            <button
              type="button"
              onClick={pickSurpriseDish}
              className="px-4 py-2.5 rounded-full text-xs font-extrabold bg-gold text-wine hover:bg-gold-soft border border-gold-muted transition-all active:scale-95 inline-flex items-center gap-1.5 shrink-0 shadow-sm"
            >
              <Dices className="w-4 h-4" /> Surprise Me!
            </button>
          </div>

          {/* Craving / Mood Quick-Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
            {MOOD_FILTERS.map((mf) => (
              <button
                key={mf.key}
                type="button"
                onClick={() => setMoodFilter(mf.key)}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border transition-colors ${
                  moodFilter === mf.key
                    ? 'bg-burgundy/15 text-burgundy border-burgundy/50'
                    : 'bg-ivory text-charcoal/75 border-gold/25 hover:border-gold'
                }`}
              >
                {mf.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
            <button
              type="button"
              onClick={(e) => {
                setSelectedCategory('ALL');
                e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              }}
              className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap border transition-colors duration-200 ${
                selectedCategory === 'ALL'
                  ? 'bg-wine text-gold border-wine shadow-sm'
                  : 'bg-white text-charcoal border-gold/30 hover:border-burgundy'
              }`}
            >
              All ({items.length})
            </button>
            {sortedCategories.map((cat) => {
              const catQty = cartCountByCategory[cat.name] || 0;
              return (
                <button
                  key={cat._id}
                  type="button"
                  onClick={(e) => {
                    setSelectedCategory(cat._id);
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                  }}
                  className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap border transition-colors duration-200 inline-flex items-center gap-1.5 ${
                    selectedCategory === cat._id
                      ? 'bg-wine text-gold border-wine shadow-sm'
                      : 'bg-white text-charcoal border-gold/30 hover:border-burgundy'
                  }`}
                >
                  <span aria-hidden="true">{categoryEmoji(cat.name)}</span>
                  <span>{cat.name}</span>
                  {catQty > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-gold text-wine text-[11px] font-extrabold leading-none">
                      {catQty}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive Chef's Surprise Roulette Card */}
      <AnimatePresence>
        {surpriseDish && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-7xl mx-auto px-4 sm:px-6 pt-5"
          >
            <div className="bg-wine text-ivory rounded-3xl border-2 border-gold/60 p-4 sm:p-5 shadow-luxury flex flex-col sm:flex-row items-center gap-4 justify-between">
              <div className="flex items-center gap-4 min-w-0 w-full sm:w-auto">
                <img
                  src={getStaticDishImage(surpriseDish)}
                  alt={surpriseDish.name}
                  className="w-20 h-20 rounded-2xl object-cover border border-gold/50 shrink-0"
                />
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold text-wine text-[11px] font-extrabold mb-1">
                    <Sparkles className="w-3 h-3" /> Chef&apos;s Surprise Pick
                  </span>
                  <h3 className="font-serif text-xl font-bold text-ivory truncate">
                    {surpriseDish.name}
                  </h3>
                  <p className="text-xs text-ivory/80">
                    {surpriseDish.categoryName} • {formatINR(
                      Array.isArray(surpriseDish.variants) && surpriseDish.variants.length > 0
                        ? surpriseDish.variants[0].price
                        : surpriseDish.price
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                <button
                  type="button"
                  onClick={pickSurpriseDish}
                  className="px-4 py-2 rounded-full border border-gold/60 text-gold hover:bg-gold/15 text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <Dices className="w-3.5 h-3.5" /> Spin Again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const hasVars = Array.isArray(surpriseDish.variants) && surpriseDish.variants.length > 0;
                    addItem({
                      menuItemId: surpriseDish._id,
                      name: surpriseDish.name,
                      categoryName: surpriseDish.categoryName,
                      variantLabel: hasVars ? surpriseDish.variants[0].label : '',
                      price: hasVars ? surpriseDish.variants[0].price : surpriseDish.price,
                      quantity: 1,
                    });
                  }}
                  className="px-5 py-2 rounded-full bg-gold text-wine hover:bg-gold-soft text-xs font-extrabold inline-flex items-center gap-1.5 shadow"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Dish
                </button>
                <button
                  type="button"
                  onClick={() => setSurpriseDish(null)}
                  className="p-2 rounded-full text-ivory/70 hover:text-gold"
                  aria-label="Close Surprise Pick"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Menu Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-8 sm:space-y-12">
        {showPopularSection && (
          <section>
            <div className="flex items-baseline justify-between border-b border-gold/30 pb-2.5 mb-5">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl text-wine font-bold">
                  ⭐ Popular &amp; Must-Try Dishes
                </h2>
                <p className="text-xs text-charcoal/65 mt-0.5">
                  Customer favourites across Sabzi, Paneer, Breads &amp; House Specials
                </p>
              </div>
              <span className="text-xs px-3 py-1 rounded-full bg-gold/25 text-wine font-extrabold">
                Top {popularShowcase.length} Picks
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
              {popularShowcase.map((item) => {
                const hasVars = Array.isArray(item.variants) && item.variants.length > 0;
                const variantQtys = hasVars
                  ? item.variants
                      .map((v) => `${v.label}:${qtyByKey[`item:${item._id}:${v.label}`] || 0}`)
                      .join('|')
                  : '';
                return (
                  <MenuItemCard
                    key={`pop-${item._id}`}
                    item={item}
                    qty={hasVars ? 0 : (qtyByKey[`item:${item._id}:`] || 0)}
                    variantQtys={variantQtys}
                  />
                );
              })}
            </div>
          </section>
        )}

        {groupedByCategory.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-gold/30 p-8">
            <h3 className="font-serif text-3xl text-wine mb-2">No dishes matched your filter</h3>
            <p className="text-sm text-charcoal/70 mb-5">
              Try clearing your search keyword or viewing all categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('ALL');
                setSearchTerm('');
                setOnlyPopular(false);
                setMoodFilter('ALL');
              }}
              className="px-6 py-2.5 rounded-full bg-burgundy text-ivory text-xs font-bold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          groupedByCategory.map(({ category, items: catItems }) => (
            <section
              key={category._id}
              style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 420px' }}
            >
              <div className="flex items-baseline justify-between border-b border-gold/25 pb-2.5 mb-5">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-wine font-bold">
                    <span aria-hidden="true" className="mr-2">{categoryEmoji(category.name)}</span>{category.name}
                  </h2>
                  {category.description && (
                    <p className="text-xs text-charcoal/65 mt-0.5">{category.description}</p>
                  )}
                </div>
                <span className="text-xs px-3 py-1 rounded-full bg-cream text-burgundy font-bold">
                  {catItems.length} {catItems.length === 1 ? 'Item' : 'Items'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
                {catItems.map((item) => {
                  const hasVars = Array.isArray(item.variants) && item.variants.length > 0;
                  const variantQtys = hasVars
                    ? item.variants
                        .map((v) => `${v.label}:${qtyByKey[`item:${item._id}:${v.label}`] || 0}`)
                        .join('|')
                    : '';
                  return (
                    <MenuItemCard
                      key={item._id}
                      item={item}
                      qty={hasVars ? 0 : (qtyByKey[`item:${item._id}:`] || 0)}
                      variantQtys={variantQtys}
                    />
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* Quick Back-to-Top Pill */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          className={`fixed right-4 z-30 w-10 h-10 rounded-full bg-white text-wine border border-gold shadow-lg flex items-center justify-center hover:bg-cream transition-all ${
            totalQuantity > 0 ? 'bottom-24' : 'bottom-6'
          }`}
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Floating Bottom Cart Pill */}
      <AnimatePresence>
        {totalQuantity > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="fixed bottom-4 inset-x-4 z-40 max-w-2xl mx-auto"
          >
            <button
              type="button"
              onClick={onOpenCart}
              className="w-full bg-wine text-ivory rounded-full border border-gold/60 pl-3 pr-5 py-3 shadow-2xl flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span key={totalQuantity} className="kd-pop w-9 h-9 shrink-0 rounded-full bg-gold text-wine flex items-center justify-center font-extrabold text-sm">
                  {totalQuantity}
                </span>
                <span className="text-left min-w-0">
                  <span className="block text-[11px] text-gold font-bold truncate">
                    {mode === 'DINE_IN' && tableInfo
                      ? `Table ${padTableNumber(tableInfo.tableNumber)}`
                      : 'Home Delivery'}
                  </span>
                  <span className="block text-sm font-extrabold">
                    {totalQuantity} {totalQuantity === 1 ? 'dish' : 'dishes'} selected
                  </span>
                </span>
              </span>
              <span className="flex items-center gap-1.5 text-gold text-sm font-extrabold shrink-0">
                <ShoppingBag className="w-4 h-4" /> View Order
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default MenuPage;
