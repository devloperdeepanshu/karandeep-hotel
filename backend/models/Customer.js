const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true, index: true },
    addresses: { type: [String], default: [] },
    totalOrders: { type: Number, default: 0, min: 0 },
    totalSpent: { type: Number, default: 0, min: 0 },
    lastOrderAt: { type: Date, default: null },
  },
  { timestamps: true }
);

customerSchema.index({ totalOrders: -1, totalSpent: -1 });

module.exports = mongoose.model('Customer', customerSchema);
