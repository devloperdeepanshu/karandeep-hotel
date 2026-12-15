const express = require('express');
const Review = require('../models/Review');
const Order = require('../models/Order');
const { requireAdminAuth, requireRoles } = require('../middleware/auth');

const router = express.Router();

// PUBLIC: Verified published reviews & average score
router.get('/public', async (_req, res) => {
  try {
    const [stats, reviews] = await Promise.all([
      Review.aggregate([
        { $match: { isPublished: true } },
        {
          $group: {
            _id: null,
            averageRating: { $avg: '$rating' },
            totalReviews: { $sum: 1 },
          },
        },
      ]),
      Review.find({ isPublished: true, rating: { $gte: 4 } })
        .sort({ createdAt: -1 })
        .limit(9)
        .select('customerName orderType tableNumber rating tags comment createdAt')
        .lean(),
    ]);

    const agg = stats[0] || { averageRating: 0, totalReviews: 0 };
    return res.json({
      averageRating: agg.averageRating ? Math.round(agg.averageRating * 10) / 10 : 0,
      totalReviews: agg.totalReviews || 0,
      reviews,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load reviews', error: err.message });
  }
});

// PUBLIC: Load order details for /rate/:orderNumber mini-page
router.get('/order/:orderNumber', async (req, res) => {
  try {
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const order = await Order.findOne({ orderNumber })
      .select('orderNumber orderType tableNumber customerInfo.name items grandTotal createdAt status')
      .lean();
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    const existingReview = await Review.findOne({ orderNumber }).lean();
    return res.json({ order, existingReview });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load order for rating', error: err.message });
  }
});

// PUBLIC: Submit star rating from /rate/:orderNumber
router.post('/:orderNumber', async (req, res) => {
  try {
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim().slice(0, 500);
    const tags = Array.isArray(req.body?.tags)
      ? req.body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
      : [];

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Please choose a rating between 1 and 5 stars' });
    }

    const order = await Order.findOne({ orderNumber }).lean();
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const review = await Review.findOneAndUpdate(
      { orderNumber },
      {
        $set: {
          order: order._id,
          orderNumber: order.orderNumber,
          customerName: order.customerInfo?.name || 'KaranDeep Guest',
          customerPhone: order.customerInfo?.phone || '',
          orderType: order.orderType,
          tableNumber: order.tableNumber,
          rating,
          tags,
          comment,
          source: 'WEB_MINI_PAGE',
          isPublished: true,
        },
      },
      { new: true, upsert: true, runValidators: true }
    );

    const io = req.app.get('io');
    if (io) io.to('admin').emit('review:new', review);

    return res.status(201).json({ review });
  } catch (err) {
    return res.status(500).json({ message: 'Could not save rating', error: err.message });
  }
});

// ADMIN: List all reviews
router.get('/', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (_req, res) => {
  try {
    const reviews = await Review.find().sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ reviews });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load admin reviews', error: err.message });
  }
});

// ADMIN: Toggle publish visibility
router.patch('/:id', requireAdminAuth, requireRoles('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { isPublished: Boolean(req.body?.isPublished) },
      { new: true }
    );
    if (!review) return res.status(404).json({ message: 'Review not found' });
    return res.json({ review });
  } catch (err) {
    return res.status(400).json({ message: 'Could not update review', error: err.message });
  }
});

module.exports = router;
