const mongoose = require('mongoose');

const variantSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

// Pure text-only menu item schema (no images stored in database)
const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuCategory', required: true },
    categoryName: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    variants: { type: [variantSchema], default: [] },
    unitLabel: { type: String, trim: true, default: '' },
    // Short static path (/images/dishes/...) or external URL only — base64 data URIs rejected
    imageUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (v) => !v || !v.startsWith('data:'),
        message: 'Base64 images cannot be stored in database; use a static path or image URL.',
      },
    },
    isVeg: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    isPopular: { type: Boolean, default: false },
    isRecommended: { type: Boolean, default: false },
    isSpecial: { type: Boolean, default: false },
    needsVerification: { type: Boolean, default: false },
    verificationNote: { type: String, trim: true, default: '' },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

menuItemSchema.index({ category: 1, displayOrder: 1 });
menuItemSchema.index({ isAvailable: 1, isPopular: 1, isSpecial: 1 });
menuItemSchema.index({ name: 'text', description: 'text', categoryName: 'text' });

module.exports = mongoose.model('MenuItem', menuItemSchema);
