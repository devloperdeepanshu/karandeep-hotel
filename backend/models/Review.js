const mongoose = require('mongoose');

// Pure text-only verified customer review & rating model
const reviewSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    orderNumber: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
    sessionCode: { type: String, trim: true, default: '' },
    customerName: { type: String, trim: true, default: 'KaranDeep Guest' },
    customerPhone: { type: String, trim: true, default: '' },
    orderType: { type: String, enum: ['DINE_IN', 'HOME_DELIVERY'], default: 'DINE_IN' },
    tableNumber: { type: Number, default: null },
    rating: { type: Number, required: true, min: 1, max: 5 },
    tags: { type: [String], default: [] },
    comment: { type: String, trim: true, default: '', maxlength: 500 },
    source: {
      type: String,
      enum: ['WEB_MINI_PAGE', 'WHATSAPP_POLL'],
      default: 'WEB_MINI_PAGE',
    },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

reviewSchema.index({ isPublished: 1, rating: -1, createdAt: -1 });

module.exports = mongoose.model('Review', reviewSchema);
