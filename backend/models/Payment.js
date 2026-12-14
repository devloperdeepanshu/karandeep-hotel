const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    diningSession: { type: mongoose.Schema.Types.ObjectId, ref: 'DiningSession', default: null },
    amount: { type: Number, required: true, min: 0 },
    method: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'ONLINE'],
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'FAILED', 'REFUNDED'],
      default: 'PENDING',
    },
    transactionRef: { type: String, trim: true, default: '' },
    verifiedByAdmin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    notes: { type: String, trim: true, default: '' },
    paidAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

paymentSchema.index({ order: 1 });
paymentSchema.index({ diningSession: 1 });
paymentSchema.index({ paidAt: -1, method: 1, status: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
