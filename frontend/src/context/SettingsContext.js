import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { getSocket } from '../services/socket';

const SettingsContext = createContext(null);

const DEFAULT_SETTINGS = {
  restaurantName: 'KARANDEEP',
  tagline: 'An Experience Beyond Dining.',
  address: 'SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar, Haryana',
  phones: ['01662-270222', '89293-21444'],
  openingHours: '11:00 AM – 11:00 PM (All Days)',
  currency: 'INR',
  currencySymbol: '₹',
  minDeliveryOrder: 0,
  freeDeliveryThreshold: 500,
  deliveryCharge: 40,
  gstEnabled: false,
  gstPercentage: 0,
  upiId: '',
  paymentMethods: { cash: true, upi: true, card: true, online: false },
  socialLinks: { facebook: 'https://facebook.com', instagram: 'https://instagram.com', whatsapp: 'https://wa.me/918929321444' },
  onlineGatewayConfigured: false,
};

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const { data } = await api.get('/settings/public');
      if (data?.settings) {
        setSettings((prev) => ({ ...prev, ...data.settings }));
      }
    } catch (_err) {
      // keep safe defaults
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
    const socket = getSocket();
    const onSettingsUpdated = () => refreshSettings();
    socket.on('settings:updated', onSettingsUpdated);
    return () => {
      socket.off('settings:updated', onSettingsUpdated);
    };
  }, [refreshSettings]);

  return (
    <SettingsContext.Provider value={{ settings, loading, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}

export default SettingsContext;
