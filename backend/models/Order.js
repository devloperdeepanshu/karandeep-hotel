const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', default: null },
    offer: { type: mongoose.Schema.Types.ObjectId, ref: 'Offer', default: null },
    nameSnapshot: { type: String, required: true, trim: true },
    categorySnapshot: { type: String, trim: true, default: '' },
    variantLabel: { type: String, trim: true, default: '' },
    priceSnapshot: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
    cookingInstructions: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    orderType: {
      type: String,
      enum: ['HOME_DELIVERY', 'DINE_IN'],
      required: true,
    },
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', default: null },
    tableNumber: { type: Number, default: null },
    diningSession: { type: mongoose.Schema.Types.ObjectId, ref: 'DiningSession', default: null },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    customerInfo: {
      name: { type: String, trim: true, default: 'Guest' },
      phone: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      landmark: { type: String, trim: true, default: '' },
      deliveryInstructions: { type: String, trim: true, default: '' },
    },
    items: {
      type: [orderItemSchema],
      validate: [(v) => Array.isArray(v) && v.length > 0, 'Order must contain at least one item'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    discountCode: { type: String, trim: true, default: '' },
    deliveryCharge: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'ONLINE', 'PAY_AT_COUNTER'],
      default: 'CASH',
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'],
      default: 'PENDING',
    },
    paymentReference: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: [
        'New Order',
        'Accepted',
        'Preparing',
        'Ready',
        'Out for Delivery',
        'Completed',
        'Cancelled',
      ],
      default: 'New Order',
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    specialInstructions: { type: String, trim: true, default: '' },
    idempotencyKey: { type: String, trim: true, sparse: true, unique: true },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, orderType: 1, createdAt: -1 });
orderSchema.index({ table: 1, diningSession: 1 });
orderSchema.index({ 'customerInfo.phone': 1 });

module.exports = mongoose.model('Order', orderSchema);
