const mongoose = require('mongoose');

const restaurantSettingsSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, default: 'PRIMARY', unique: true },
    restaurantName: { type: String, default: 'KARANDEEP', trim: true },
    tagline: { type: String, default: 'An Experience Beyond Dining.', trim: true },
    address: {
      type: String,
      default: 'SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar, Haryana',
      trim: true,
    },
    phones: { type: [String], default: ['01662-270222', '89293-21444'] },
    openingHours: { type: String, default: '11:00 AM – 11:00 PM (All Days)', trim: true },
    currency: { type: String, default: 'INR' },
    currencySymbol: { type: String, default: '₹' },
    minDeliveryOrder: { type: Number, default: 0, min: 0 },
    freeDeliveryThreshold: { type: Number, default: 500, min: 0 },
    deliveryCharge: { type: Number, default: 40, min: 0 },
    gstEnabled: { type: Boolean, default: false },
    gstPercentage: { type: Number, default: 0, min: 0, max: 28 },
    gstNumber: { type: String, default: '', trim: true },
    invoiceHeaderNote: { type: String, default: 'Fine Pure-Veg Dining & Hospitality', trim: true },
    invoiceFooterNote: {
      type: String,
      default: 'Thank you for dining with KaranDeep. We look forward to serving you again.',
      trim: true,
    },
    upiId: { type: String, default: '', trim: true },
    paymentMethods: {
      cash: { type: Boolean, default: true },
      upi: { type: Boolean, default: true },
      card: { type: Boolean, default: true },
      online: { type: Boolean, default: false },
    },
    soundNotificationEnabled: { type: Boolean, default: true },
    whatsappAutoOrderEnabled: { type: Boolean, default: true },
    whatsappAutoBillEnabled: { type: Boolean, default: true },
    socialLinks: {
      facebook: { type: String, default: 'https://facebook.com', trim: true },
      instagram: { type: String, default: 'https://instagram.com', trim: true },
      whatsapp: { type: String, default: 'https://wa.me/918929321444', trim: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RestaurantSettings', restaurantSettingsSchema);
