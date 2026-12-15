import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag, Menu, X, MapPin, UtensilsCrossed, Truck, Search } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useOrderingMode } from '../../context/OrderingModeContext';
import { useSettings } from '../../context/SettingsContext';
import { formatINR, padTableNumber } from '../../utils/format';

function Navbar({ onOpenCart }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { totalQuantity } = useCart();
  const { mode, tableInfo } = useOrderingMode();
  const { settings } = useSettings();
  const location = useLocation();

  const isDineIn = mode === 'DINE_IN' && Boolean(tableInfo);
  const navLinks = [
    { to: '/', label: 'Home' },
    { to: isDineIn ? '/dine-in' : '/menu', label: 'Menu' },
    { to: '/track', label: 'Track Order' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-wine text-ivory border-b border-gold/25 shadow-md">
      {/* Top mode strip */}
      <div className="bg-burgundy/90 border-b border-gold/15 px-4 py-1.5 text-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 text-ivory/95 truncate">
            {mode === 'DINE_IN' && tableInfo ? (
              <>
                <UtensilsCrossed className="w-3.5 h-3.5 text-gold shrink-0" />
                <span className="font-semibold">
                  Dining at <strong className="text-gold">Table {padTableNumber(tableInfo.tableNumber)}</strong>
                </span>
              </>
            ) : (
              <>
                <Truck className="w-3.5 h-3.5 text-gold shrink-0" />
                <span className="font-medium">
                  Free Home Delivery on orders above{' '}
                  <strong className="text-gold">{formatINR(settings.freeDeliveryThreshold || 500)}</strong>
                </span>
              </>
            )}
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-ivory/85 font-medium">
            <MapPin className="w-3.5 h-3.5 text-gold" />
            <span>Defence Colony, Hisar</span>
          </div>
        </div>
      </div>

      {/* Main Nav */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-2xl border border-gold/60 bg-burgundy flex items-center justify-center shadow-inner">
            <span className="font-serif text-gold text-xl font-bold">K</span>
          </div>
          <div>
            <span className="font-serif text-xl sm:text-2xl font-bold text-ivory group-hover:text-gold transition-colors block leading-none">
              {settings.restaurantName || 'KaranDeep'}
            </span>
            <span className="text-[11px] font-semibold text-gold/90 block mt-0.5">
              Hisar • Fine Dining
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-7">
          {navLinks.map((link) => {
            const active = location.pathname === link.to || (isDineIn && link.label === 'Menu' && location.pathname === '/menu');
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`text-sm font-bold px-3.5 py-1.5 rounded-full transition-colors ${
                  active
                    ? 'bg-gold/20 text-gold'
                    : 'text-ivory/85 hover:text-gold hover:bg-white/5'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          {mode === 'DINE_IN' && tableInfo && (
            <Link
              to={`/dine-in?tableToken=${encodeURIComponent(
                sessionStorage.getItem('karandeep_ordering_mode_v1')
                  ? JSON.parse(sessionStorage.getItem('karandeep_ordering_mode_v1')).tableToken
                  : ''
              )}`}
              className="text-xs font-bold px-3.5 py-1.5 rounded-full border border-gold/60 text-gold bg-burgundy/70"
            >
              Table {padTableNumber(tableInfo.tableNumber)}
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenCart}
            className="flex items-center gap-2 bg-gold text-wine hover:bg-gold-soft px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold transition-colors shadow"
            aria-label="Open Cart"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{totalQuantity}</span>
            {totalQuantity > 0 && (
              <span className="hidden sm:inline border-l border-wine/30 pl-2">
                {totalQuantity === 1 ? '1 Dish' : `${totalQuantity} Dishes`}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl text-ivory hover:text-gold border border-gold/30"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-wine border-t border-gold/20 px-4 py-4 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              onClick={() => setMobileOpen(false)}
              className="block px-4 py-2.5 rounded-xl text-sm font-bold text-ivory hover:bg-burgundy/50 hover:text-gold"
            >
              {link.label}
            </Link>
          ))}
          <Link
            to={isDineIn ? '/dine-in' : '/menu'}
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm text-gold font-bold bg-burgundy/40"
          >
            <Search className="w-4 h-4" /> {isDineIn ? 'Back to Table Menu' : 'Browse Full Menu'}
          </Link>
        </div>
      )}
    </header>
  );
}

export default Navbar;
