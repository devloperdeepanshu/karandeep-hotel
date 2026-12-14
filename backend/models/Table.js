const mongoose = require('mongoose');

// Pure text-only table schema (QR images are generated on demand from qrToken, never stored in DB)
const tableSchema = new mongoose.Schema(
  {
    tableNumber: { type: Number, required: true, unique: true, min: 1 },
    displayName: { type: String, required: true, trim: true },
    seatingCapacity: { type: Number, default: 4, min: 1 },
    qrToken: { type: String, required: true, unique: true, index: true },
    qrSignature: { type: String, required: true },
    qrVersion: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['Available', 'Occupied', 'Order Pending', 'Order Preparing', 'Bill Requested'],
      default: 'Available',
    },
    currentSession: { type: mongoose.Schema.Types.ObjectId, ref: 'DiningSession', default: null },
  },
  { timestamps: true }
);

tableSchema.index({ tableNumber: 1, isActive: 1 });

module.exports = mongoose.model('Table', tableSchema);
