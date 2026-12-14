const mongoose = require('mongoose');

const diningSessionSchema = new mongoose.Schema(
  {
    sessionCode: { type: String, required: true, unique: true, index: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
    tableNumber: { type: Number, required: true },
    status: {
      type: String,
      enum: ['Active', 'Bill Requested', 'Closed'],
      default: 'Active',
    },
    openedAt: { type: Date, default: Date.now },
    closedAt: { type: Date, default: null },
    orders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Order' }],
    totalAmount: { type: Number, default: 0, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PARTIAL', 'PAID'],
      default: 'PENDING',
    },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

diningSessionSchema.index({ table: 1, status: 1 });
diningSessionSchema.index({ tableNumber: 1, status: 1 });

module.exports = mongoose.model('DiningSession', diningSessionSchema);
