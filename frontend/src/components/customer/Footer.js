import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Clock, Facebook, Instagram, MessageCircle, ShieldCheck } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';

function Footer() {
  const { settings } = useSettings();

  return (
    <footer className="bg-wine text-ivory border-t border-gold/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-2xl border border-gold/60 bg-burgundy flex items-center justify-center">
              <span className="font-serif text-gold text-2xl font-bold">K</span>
            </div>
            <div>
              <h3 className="font-serif text-2xl text-ivory font-bold">
                {settings.restaurantName || 'KaranDeep'}
              </h3>
              <p className="text-xs text-gold font-semibold">
                {settings.tagline || 'An Experience Beyond Dining.'}
              </p>
            </div>
          </div>
          <p className="text-sm text-ivory/80 leading-relaxed max-w-sm">
            A warm fine-dining destination in Hisar celebrating authentic North Indian flavors, royal thalis, sizzling platters, and heartfelt hospitality.
          </p>
        </div>

        <div className="space-y-3 text-sm">
          <h4 className="font-serif text-lg text-gold mb-2">Visit &amp; Contact</h4>
          <div className="flex items-start gap-2.5 text-ivory/85">
            <MapPin className="w-4 h-4 text-gold mt-0.5 shrink-0" />
            <span>{settings.address}</span>
          </div>
          <div className="flex items-start gap-2.5 text-ivory/85">
            <Phone className="w-4 h-4 text-gold mt-0.5 shrink-0" />
            <span>{(settings.phones || ['01662-270222', '89293-21444']).join('  •  ')}</span>
          </div>
          <div className="flex items-start gap-2.5 text-ivory/85">
            <Clock className="w-4 h-4 text-gold mt-0.5 shrink-0" />
            <span>{settings.openingHours}</span>
          </div>
        </div>

        <div className="space-y-4">
          <h4 className="font-serif text-lg text-gold">Explore &amp; Connect</h4>
          <div className="flex flex-wrap gap-2.5 text-sm">
            <Link to="/menu" className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-gold hover:text-wine transition-colors font-semibold">
              Digital Menu
            </Link>
            <Link to="/checkout" className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-gold hover:text-wine transition-colors font-semibold">
              Checkout
            </Link>
            <Link to="/track" className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-gold hover:text-wine transition-colors font-semibold">
              Track Order
            </Link>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-burgundy border border-gold/40 text-gold hover:bg-gold hover:text-wine transition-colors font-semibold"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Admin
            </Link>
          </div>
          <div className="flex items-center gap-3 pt-1">
            {settings.socialLinks?.facebook && settings.socialLinks.facebook !== 'https://facebook.com' && (
              <a
                href={settings.socialLinks.facebook}
                target="_blank"
                rel="noreferrer"
                className="w-10 h-10 rounded-full border border-gold/40 flex items-center justify-center text-gold hover:bg-gold hover:text-wine transition-colors"
                aria-label="Facebook"
              >
                <Facebook className="w-4 h-4" />
              </a>
            )}
            {settings.socialLinks?.instagram && settings.socialLinks.instagram !== 'https://instagram.com' && (
              <a
                href={settings.socialLinks.instagram}
                target="_blank"
                rel="noreferrer"
                className="w-10 h-10 rounded-full border border-gold/40 flex items-center justify-center text-gold hover:bg-gold hover:text-wine transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
            )}
            <a
              href={settings.socialLinks?.whatsapp || 'https://wa.me/918929321444'}
              target="_blank"
              rel="noreferrer"
              className="w-10 h-10 rounded-full border border-gold/40 flex items-center justify-center text-gold hover:bg-gold hover:text-wine transition-colors"
              aria-label="WhatsApp"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-gold/15 py-4 px-4 text-center text-xs text-ivory/65">
        © {new Date().getFullYear()} {settings.restaurantName || 'KARANDEEP'} • SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar, Haryana.
      </div>
    </footer>
  );
}

export default Footer;
