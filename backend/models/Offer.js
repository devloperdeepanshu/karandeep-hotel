const mongoose = require('mongoose');

const offerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true, default: '' },
    badgeText: { type: String, trim: true, default: 'Special Offer' },
    price: { type: Number, default: null, min: 0 },
    description: { type: String, trim: true, default: '' },
    offerType: {
      type: String,
      enum: ['THALI', 'SEASONAL', 'DELIVERY', 'DISCOUNT'],
      default: 'THALI',
    },
    discountType: {
      type: String,
      enum: ['NONE', 'PERCENT', 'FLAT'],
      default: 'NONE',
    },
    discountValue: { type: Number, default: 0, min: 0 },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    code: { type: String, trim: true, uppercase: true, default: '' },
    isOrderableItem: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

offerSchema.index({ isActive: 1, displayOrder: 1 });

module.exports = mongoose.model('Offer', offerSchema);
