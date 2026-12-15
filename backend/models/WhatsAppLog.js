const mongoose = require('mongoose');

// Pure text-only audit log for automatic WhatsApp order & bill messages
const whatsappLogSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, trim: true },
    eventType: {
      type: String,
      enum: ['ORDER_CONFIRMATION', 'ORDER_BILL', 'SESSION_BILL', 'RATING_POLL', 'MANUAL_TEST'],
      required: true,
    },
    orderNumber: { type: String, trim: true, default: '' },
    sessionCode: { type: String, trim: true, default: '' },
    messagePreview: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['SENT', 'SKIPPED_NOT_CONNECTED', 'FAILED'],
      required: true,
    },
    errorReason: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

whatsappLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('WhatsAppLog', whatsappLogSchema);
