import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  UtensilsCrossed,
  Truck,
  QrCode,
  Sparkles,
  MapPin,
  Phone,
  Clock,
  ArrowRight,
  Star,
  Plus,
  MessageCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useOrderingMode } from '../../context/OrderingModeContext';
import { useSettings } from '../../context/SettingsContext';
import MenuItemCard from '../../components/customer/MenuItemCard';
import { formatINR } from '../../utils/format';

const CRAVING_CATEGORIES = [
  { name: 'Main Course', img: '/images/dishes/dal.jpg' },
  { name: 'Paneer Special', img: '/images/dishes/paneer.jpg' },
  { name: 'Breads / Roti', img: '/images/dishes/roti-naan.jpg' },
  { name: 'KaranDeep Special', img: '/images/dishes/tikka.jpg' },
  { name: 'Sizzlers', img: '/images/dishes/sizzler.jpg' },
  { name: 'South Indian', img: '/images/dishes/dosa.jpg' },
  { name: 'Chinese', img: '/images/dishes/noodles.jpg' },
  { name: 'Pizza Corner', img: '/images/dishes/pizza.jpg' },
  { name: 'Chaat Counter', img: '/images/dishes/chaat.jpg' },
  { name: 'Drinks / Beverages', img: '/images/dishes/beverages.jpg' },
];

function HomePage() {
  const [popularItems, setPopularItems] = useState([]);
  const [specialItems, setSpecialItems] = useState([]);
  const [offers, setOffers] = useState([]);
  const [guestReviews, setGuestReviews] = useState({ averageRating: 0, totalReviews: 0, reviews: [] });
  const [addedToast, setAddedToast] = useState('');
  const { qtyByKey, addItem } = useCart();
  const { switchToHomeDelivery, mode, tableInfo } = useOrderingMode();
  const { settings } = useSettings();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.get('/menu'), api.get('/reviews/public')]).then(
      ([menuRes, reviewRes]) => {
        if (!active) return;
        if (menuRes.status === 'fulfilled') {
          const data = menuRes.value.data || {};
          const all = data.items || [];
          setPopularItems(all.filter((i) => i.isPopular && i.isAvailable).slice(0, 6));
          setSpecialItems(all.filter((i) => i.isSpecial && i.isAvailable).slice(0, 6));
          setOffers(data.offers || []);
        }
        if (reviewRes.status === 'fulfilled') {
          const rData = reviewRes.value.data || {};
          setGuestReviews({
            averageRating: rData.averageRating || 0,
            totalReviews: rData.totalReviews || 0,
            reviews: rData.reviews || [],
          });
        }
      }
    );
    return () => {
      active = false;
    };
  }, []);

  function handleStartDeliveryOrder() {
    switchToHomeDelivery();
    navigate('/menu');
  }

  function showAddedToast(label) {
    setAddedToast(label);
    setTimeout(() => setAddedToast(''), 2200);
  }

  function handleAddOffer(offer) {
    if (!offer.isOrderableItem || offer.price == null) return;
    addItem({
      offerId: offer._id,
      name: offer.title,
      categoryName: 'Special Thali & Offers',
      price: offer.price,
      quantity: 1,
    });
    showAddedToast(`${offer.title} added to order`);
  }

  const hospitalityPillars = [
    {
      title: 'Freshly Cooked to Order',
      subtitle: '100% Pure-Veg Kitchen',
      detail:
        'Every curry, tandoori roti, dosa, and sizzler is prepared fresh when your order reaches our kitchen — never pre-heated.',
    },
    {
      title: 'Royal Thalis & Tandoor Craft',
      subtitle: 'Authentic North Indian Heritage',
      detail:
        'From slow-simmered Dal Makhani and Shahi Paneer to crisp stuffed kulchas and seasonal Sarson Ka Saag with Makki Ki Roti.',
    },
    {
      title: 'Instant Table QR & WhatsApp Bills',
      subtitle: 'Effortless Dining & Delivery',
      detail:
        'Scan your table QR to order right from your seat, track live kitchen status, and receive your Order ID & final bill on WhatsApp.',
    },
  ];

  return (
    <div className="bg-ivory">
      {addedToast && (
        <div className="fixed bottom-5 right-5 z-50 px-5 py-3 rounded-full bg-wine text-gold border border-gold/60 shadow-2xl text-xs font-extrabold flex items-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{addedToast} ✓</span>
        </div>
      )}

      {/* 1. WARM ROUNDED HERO SECTION */}
      <section className="relative min-h-[82vh] flex items-center bg-wine text-ivory overflow-hidden rounded-b-[2.5rem] shadow-luxury">
        <img
          src="/images/hero-dining.jpg"
          alt="KaranDeep Luxury Dining Interior"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-wine via-wine/85 to-wine/50" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14 w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="lg:col-span-7 max-w-2xl"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-burgundy/70 px-4 py-1.5 mb-5">
              <span className="w-2 h-2 rounded-full bg-gold" />
              <span className="text-xs font-bold text-gold">
                Defence Colony • Hisar, Haryana
              </span>
            </div>

            <h1 className="font-serif text-5xl sm:text-7xl font-bold text-ivory leading-tight">
              {settings.restaurantName || 'KaranDeep'}
            </h1>
            <p className="font-serif italic text-2xl sm:text-3xl text-gold mt-2 mb-4">
              {settings.tagline || 'An Experience Beyond Dining.'}
            </p>
            <p className="text-base sm:text-lg text-ivory/90 leading-relaxed max-w-xl mb-8">
              Fresh pure-veg North Indian curries, royal thalis, tandoori platters, and instant WhatsApp order &amp; bill updates — dine in with your table QR or order home delivery across Hisar.
            </p>

            <div className="flex flex-wrap gap-3.5">
              <button
                type="button"
                onClick={handleStartDeliveryOrder}
                className="px-7 py-3.5 rounded-full bg-gold text-wine hover:bg-gold-soft font-extrabold text-sm flex items-center gap-2 transition-all shadow-lg"
              >
                <Truck className="w-4 h-4" />
                <span>Order Food</span>
              </button>

              <Link
                to="/menu"
                className="px-7 py-3.5 rounded-full border-2 border-gold text-ivory hover:bg-gold/15 font-extrabold text-sm flex items-center gap-2 transition-all"
              >
                <UtensilsCrossed className="w-4 h-4 text-gold" />
                <span>Explore Menu</span>
              </Link>
            </div>

            {/* Cute Mode Cards */}
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
              <div className="rounded-2xl border border-gold/30 bg-wine/75 p-4">
                <div className="flex items-center gap-2 text-gold text-sm font-bold mb-1">
                  <Truck className="w-4 h-4" /> Free Home Delivery
                </div>
                <p className="text-xs text-ivory/85 leading-relaxed">
                  Zero delivery fee across Hisar on orders of{' '}
                  <strong className="text-gold">{formatINR(settings.freeDeliveryThreshold || 500)}</strong> or more.
                </p>
              </div>
              <div className="rounded-2xl border border-gold/30 bg-wine/75 p-4">
                <div className="flex items-center gap-2 text-gold text-sm font-bold mb-1">
                  <QrCode className="w-4 h-4" /> Instant Table QR + WhatsApp
                </div>
                <p className="text-xs text-ivory/85 leading-relaxed">
                  {mode === 'DINE_IN' && tableInfo
                    ? `Linked to Table ${String(tableInfo.tableNumber).padStart(2, '0')}! Order seamlessly.`
                    : 'Scan your table QR to order & get instant Order ID + final bill on WhatsApp.'}
                </p>
              </div>
            </div>
          </motion.div>

          {/* Desktop Right-Side Culinary Showcase Card */}
          <div className="hidden lg:block lg:col-span-5">
            <div className="rounded-3xl border-2 border-gold/45 bg-wine/90 p-5 shadow-2xl space-y-4">
              <div className="relative rounded-2xl overflow-hidden h-56 border border-gold/30">
                <img
                  src="/images/dishes/thali.jpg"
                  alt="KaranDeep Royal Thali & Pure-Veg Kitchen"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-wine/90 border border-gold/50 text-gold text-[11px] font-extrabold">
                  100% Pure Veg Kitchen
                </div>
                {guestReviews.totalReviews > 0 && (
                  <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-gold text-wine text-xs font-extrabold inline-flex items-center gap-1 shadow">
                    <Star className="w-3.5 h-3.5 fill-wine" />
                    {guestReviews.averageRating} ({guestReviews.totalReviews})
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-gold">Freshly Cooked to Order</p>
                  <p className="font-serif text-xl font-bold text-ivory">
                    Royal Thalis, Sizzlers &amp; Tandoor
                  </p>
                </div>
                <Link
                  to="/track"
                  className="px-4 py-2 rounded-full border border-gold/55 text-gold hover:bg-gold hover:text-wine text-xs font-extrabold shrink-0 transition-colors"
                >
                  Track Order
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* QUICK VISUAL CRAVING STRIP */}
      <section className="pt-10 pb-2 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-serif text-2xl sm:text-3xl text-wine font-bold">
            Explore by Craving
          </h2>
          <Link to="/menu" className="text-xs font-extrabold text-burgundy hover:text-wine">
            See All 17 Categories →
          </Link>
        </div>
        <div className="flex gap-3.5 overflow-x-auto pb-3 scrollbar-hide">
          {CRAVING_CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              to={`/menu?cat=${encodeURIComponent(cat.name)}`}
              className="group shrink-0 w-28 sm:w-32 bg-white rounded-2xl border border-gold/30 hover:border-burgundy p-2 text-center shadow-sm transition-all"
            >
              <div className="w-full h-20 rounded-xl overflow-hidden bg-cream mb-2">
                <img
                  src={cat.img}
                  alt={cat.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
              </div>
              <p className="text-xs font-extrabold text-wine leading-tight truncate px-1">
                {cat.name}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 2. SPECIAL THALIS & OFFERS */}
      {offers.length > 0 && (
        <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="inline-block px-4 py-1 rounded-full bg-cream text-burgundy text-xs font-extrabold mb-2">
              Curated Offerings
            </span>
            <h2 className="font-serif text-4xl sm:text-5xl text-wine font-bold">
              Royal Thalis &amp; House Offers
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {offers.map((offer) => (
              <div
                key={offer._id}
                className="bg-white rounded-3xl border border-gold/35 p-6 flex flex-col justify-between shadow-card hover:border-burgundy/50 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-burgundy text-ivory">
                      {offer.badgeText || offer.offerType}
                    </span>
                    {offer.price != null && (
                      <span className="text-2xl font-extrabold text-wine">
                        {formatINR(offer.price)}
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-wine mb-1">
                    {offer.title}
                  </h3>
                  {offer.subtitle && (
                    <p className="text-xs text-burgundy font-bold mb-2">{offer.subtitle}</p>
                  )}
                  <p className="text-sm text-charcoal/75 leading-relaxed">{offer.description}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-cream">
                  {offer.isOrderableItem && offer.price != null ? (() => {
                    const offerQty = qtyByKey[`offer:${offer._id}:`] || 0;
                    return (
                      <button
                        type="button"
                        onClick={() => handleAddOffer(offer)}
                        className="w-full py-2.5 rounded-full bg-burgundy text-ivory hover:bg-wine text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{offerQty > 0 ? `In Order (${offerQty}) • Add More` : 'Add to Order'}</span>
                      </button>
                    );
                  })() : (
                    <button
                      type="button"
                      onClick={handleStartDeliveryOrder}
                      className="w-full py-2.5 rounded-full border-2 border-burgundy text-burgundy hover:bg-burgundy hover:text-ivory text-xs font-extrabold transition-colors"
                    >
                      Order Delivery Now
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. POPULAR DISHES */}
      {popularItems.length > 0 && (
        <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <span className="inline-block px-3.5 py-1 rounded-full bg-cream text-burgundy text-xs font-extrabold mb-2">
                Guest Favourites
              </span>
              <h2 className="font-serif text-4xl text-wine font-bold">
                Most Loved Dishes
              </h2>
            </div>
            <Link
              to="/menu"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-cream text-burgundy hover:bg-burgundy hover:text-ivory text-xs font-extrabold transition-colors self-start sm:self-auto"
            >
              <span>View Complete Menu</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {popularItems.map((item) => {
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
      )}

      {/* 4. KARANDEEP SPECIAL SECTION */}
      {specialItems.length > 0 && (
        <section className="py-16 my-8 bg-wine text-ivory rounded-[2.5rem] mx-2 sm:mx-6 shadow-luxury">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gold/20 text-gold text-xs font-bold mb-2">
                  <Sparkles className="w-3.5 h-3.5" /> Chef&apos;s Signatures
                </div>
                <h2 className="font-serif text-4xl text-ivory font-bold">
                  KaranDeep Specialities
                </h2>
              </div>
              <Link
                to="/menu"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gold text-wine hover:bg-gold-soft text-xs font-extrabold transition-colors self-start sm:self-auto"
              >
                <span>Order Signatures</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {specialItems.map((item) => (
                <div
                  key={item._id}
                  className="rounded-3xl border border-gold/30 bg-burgundy/55 p-6 flex flex-col justify-between hover:border-gold transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <span className="text-xs font-bold text-gold bg-wine/60 px-3 py-1 rounded-full">
                        {item.categoryName}
                      </span>
                      <span className="text-2xl text-gold font-extrabold">
                        {formatINR(item.price)}
                      </span>
                    </div>
                    <h3 className="text-xl text-ivory font-bold">{item.name}</h3>
                    {item.description && (
                      <p className="text-sm text-ivory/80 mt-2 leading-relaxed">{item.description}</p>
                    )}
                  </div>
                  {(() => {
                    const specQty = qtyByKey[`item:${item._id}:`] || 0;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          addItem({
                            menuItemId: item._id,
                            name: item.name,
                            categoryName: item.categoryName,
                            price: item.price,
                            quantity: 1,
                          });
                          showAddedToast(`${item.name} added to order`);
                        }}
                        className="mt-5 w-full py-2.5 rounded-full bg-gold text-wine hover:bg-gold-soft text-xs font-extrabold transition-colors"
                      >
                        {specQty > 0 ? `✓ In Order (${specQty}) • +1 More` : '+ Add to Order'}
                      </button>
                    );
                  })()}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. DINING EXPERIENCE */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="rounded-3xl border-2 border-gold/40 p-2 bg-white shadow-luxury overflow-hidden">
            <img
              src="/images/dining-experience.jpg"
              alt="Fine Dining Table Experience at KaranDeep"
              loading="lazy"
              decoding="async"
              className="w-full h-[360px] sm:h-[420px] object-cover rounded-2xl"
            />
          </div>

          <div className="space-y-5">
            <span className="inline-block px-4 py-1 rounded-full bg-cream text-burgundy text-xs font-extrabold">
              Crafted Hospitality
            </span>
            <h2 className="font-serif text-4xl sm:text-5xl text-wine font-bold leading-tight">
              The Art of Warm Pure-Veg Dining
            </h2>
            <p className="text-base text-charcoal/80 leading-relaxed">
              Every dish at KaranDeep is prepared fresh to order — from creamy Dal Makhani and Shahi Paneer to crisp tandoori rotis and aromatic Handi Biryani. Plus, receive your Order ID and itemized bill straight on WhatsApp!
            </p>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="bg-white rounded-2xl border border-gold/30 p-4">
                <p className="font-serif text-3xl text-burgundy font-bold">17+</p>
                <p className="text-xs text-charcoal/70 font-bold mt-0.5">Culinary Categories</p>
              </div>
              <div className="bg-white rounded-2xl border border-gold/30 p-4">
                <p className="font-serif text-3xl text-burgundy font-bold">100%</p>
                <p className="text-xs text-charcoal/70 font-bold mt-0.5">Fresh Pure-Veg Kitchen</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. THE KARANDEEP STANDARD & VERIFIED GUEST RATINGS */}
      <section className="py-14 bg-cream/70 border-y border-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          {guestReviews.reviews.length > 0 && (
            <div>
              <div className="text-center max-w-xl mx-auto mb-8">
                <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-white text-burgundy text-xs font-extrabold mb-2 border border-gold/30">
                  <Star className="w-3.5 h-3.5 text-gold fill-gold" />
                  {guestReviews.averageRating} / 5 • {guestReviews.totalReviews} Verified Guest Ratings
                </span>
                <h2 className="font-serif text-4xl text-wine font-bold">Loved by Our Guests</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {guestReviews.reviews.slice(0, 6).map((rev) => (
                  <div key={rev._id} className="bg-white rounded-3xl border border-gold/30 p-6 shadow-card flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex gap-0.5 text-gold">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`w-4 h-4 ${
                                n <= rev.rating ? 'fill-gold text-gold' : 'text-charcoal/20'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cream text-burgundy">
                          {rev.orderType === 'DINE_IN'
                            ? `Table ${String(rev.tableNumber || 1).padStart(2, '0')}`
                            : 'Home Delivery'}
                        </span>
                      </div>

                      {rev.tags?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {rev.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-ivory text-wine border border-gold/25"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {rev.comment ? (
                        <p className="text-sm text-charcoal/85 leading-relaxed italic">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                      ) : (
                        <p className="text-sm text-charcoal/70 leading-relaxed">
                          Rated {rev.rating} out of 5 stars after dining with KaranDeep.
                        </p>
                      )}
                    </div>

                    <p className="mt-4 pt-3 border-t border-cream text-xs font-extrabold text-wine">
                      {rev.customerName || 'KaranDeep Guest'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="text-center max-w-xl mx-auto mb-10">
              <span className="inline-block px-4 py-1 rounded-full bg-white text-burgundy text-xs font-extrabold mb-2">
                Our Promise
              </span>
              <h2 className="font-serif text-4xl text-wine font-bold">The KaranDeep Standard</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {hospitalityPillars.map((pillar) => (
                <div key={pillar.title} className="bg-white rounded-3xl border border-gold/30 p-6 shadow-card">
                  <div className="flex gap-1 text-gold mb-3">
                    <Star className="w-4 h-4 fill-gold" />
                    <Star className="w-4 h-4 fill-gold" />
                    <Star className="w-4 h-4 fill-gold" />
                  </div>
                  <h3 className="font-serif text-xl font-bold text-wine mb-1">{pillar.title}</h3>
                  <p className="text-xs font-bold text-burgundy mb-3">{pillar.subtitle}</p>
                  <p className="text-sm text-charcoal/80 leading-relaxed">{pillar.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. LOCATION & CONTACT */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-wine text-ivory rounded-3xl border border-gold/40 p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center shadow-luxury">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full bg-gold/20 text-gold text-xs font-bold mb-3">
              Visit KaranDeep
            </span>
            <h2 className="font-serif text-4xl text-ivory font-bold mb-6">
              Hisar&apos;s Premier Dining Destination
            </h2>
            <div className="space-y-4 text-sm text-ivory/90">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-ivory">Address</p>
                  <p>{settings.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-ivory">Reservations &amp; Delivery Desk</p>
                  <p>{(settings.phones || ['01662-270222', '89293-21444']).join(' • ')}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-ivory">Dining Hours</p>
                  <p>{settings.openingHours}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-burgundy/65 rounded-3xl border border-gold/30 p-7 space-y-4">
            <h3 className="font-serif text-2xl text-gold font-bold flex items-center gap-2">
              <MessageCircle className="w-5 h-5" /> Ready to Order?
            </h3>
            <p className="text-sm text-ivory/85 leading-relaxed">
              Order for doorstep delivery across Hisar (free on ₹{settings.freeDeliveryThreshold || 500}+) or scan your table QR to receive live Order ID &amp; final bill on WhatsApp!
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={handleStartDeliveryOrder}
                className="px-6 py-3 rounded-full bg-gold text-wine hover:bg-gold-soft text-xs font-extrabold transition-colors"
              >
                Order Home Delivery
              </button>
              <Link
                to="/track"
                className="px-6 py-3 rounded-full border border-gold/60 text-ivory hover:bg-gold/10 text-xs font-extrabold transition-colors"
              >
                Track Existing Order
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default HomePage;
