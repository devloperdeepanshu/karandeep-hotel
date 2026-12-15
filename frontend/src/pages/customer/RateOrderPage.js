import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star,
  Sparkles,
  CheckCircle2,
  ArrowLeft,
  UtensilsCrossed,
  Heart,
} from 'lucide-react';
import api from '../../services/api';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR, padTableNumber } from '../../utils/format';

const QUICK_TAGS = [
  'Authentic Taste',
  'Hot & Fresh',
  'Quick Service',
  'Warm Hospitality',
  'Great Portions',
  'Clean Packaging',
];

const RATING_LABELS = {
  1: 'Needs Attention',
  2: 'Could Be Better',
  3: 'Good Experience',
  4: 'Delicious & Memorable',
  5: 'Exceptional 5-Star Dining!',
};

function RateOrderPage() {
  const { orderNumber } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rating, setRating] = useState(5);
  const [hoveredStar, setHoveredStar] = useState(0);
  const [selectedTags, setSelectedTags] = useState([]);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedReview, setSubmittedReview] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get(`/reviews/order/${encodeURIComponent(orderNumber || '')}`)
      .then(({ data }) => {
        if (!active) return;
        setOrder(data.order);
        if (data.existingReview) {
          setRating(data.existingReview.rating || 5);
          setSelectedTags(data.existingReview.tags || []);
          setComment(data.existingReview.comment || '');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || 'Could not locate this order.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orderNumber]);

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 6)
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post(`/reviews/${encodeURIComponent(orderNumber)}`, {
        rating,
        tags: selectedTags,
        comment,
      });
      setSubmittedReview(data.review);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save your rating right now.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LuxuryLoader label="Preparing your KaranDeep experience card..." />;
  }

  if (error && !order) {
    return (
      <div className="min-h-[70vh] bg-ivory flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-3xl border border-gold/35 p-8 text-center shadow-card">
          <UtensilsCrossed className="w-10 h-10 text-burgundy/50 mx-auto mb-3" />
          <h1 className="font-serif text-2xl font-bold text-wine">Order Not Found</h1>
          <p className="text-sm text-charcoal/70 mt-2">{error}</p>
          <Link
            to="/menu"
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-burgundy text-ivory text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Explore Menu
          </Link>
        </div>
      </div>
    );
  }

  const activeStar = hoveredStar || rating;

  return (
    <div className="min-h-screen bg-ivory py-10 px-4">
      <div className="max-w-xl mx-auto space-y-6">
        <Link
          to={`/track/${order.orderNumber}`}
          className="inline-flex items-center gap-2 text-xs font-bold text-burgundy hover:text-wine"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Order #{order.orderNumber}
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="bg-white rounded-3xl border border-gold/40 shadow-luxury overflow-hidden"
        >
          {/* Header Banner */}
          <div className="bg-wine text-ivory px-6 py-7 text-center relative overflow-hidden">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gold/20 text-gold text-xs font-bold mb-3">
              <Sparkles className="w-3.5 h-3.5" /> KARANDEEP GUEST FEEDBACK
            </div>
            <h1 className="font-serif text-3xl font-bold text-ivory">
              How was your meal, {order.customerInfo?.name?.split(' ')[0] || 'Guest'}?
            </h1>
            <p className="text-xs text-ivory/75 mt-2">
              Order #{order.orderNumber} •{' '}
              {order.orderType === 'DINE_IN'
                ? `Table ${padTableNumber(order.tableNumber)}`
                : 'Home Delivery'}{' '}
              • {formatINR(order.grandTotal)}
            </p>
          </div>

          <AnimatePresence mode="wait">
            {submittedReview ? (
              <motion.div
                key="thank-you"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="p-8 text-center space-y-5"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 18 }}
                  className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto"
                >
                  <CheckCircle2 className="w-9 h-9" />
                </motion.div>

                <div>
                  <h2 className="font-serif text-3xl font-bold text-wine">
                    Thank You for Rating Us!
                  </h2>
                  <p className="text-sm text-charcoal/75 mt-2">
                    Your {submittedReview.rating}-star feedback helps our chefs &amp; hospitality team keep every dish extraordinary.
                  </p>
                </div>

                <div className="flex justify-center gap-2 py-2">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <motion.div
                      key={num}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: num * 0.06 }}
                    >
                      <Star
                        className={`w-8 h-8 ${
                          num <= submittedReview.rating
                            ? 'text-gold fill-gold drop-shadow-sm'
                            : 'text-charcoal/20'
                        }`}
                      />
                    </motion.div>
                  ))}
                </div>

                {submittedReview.tags?.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-2">
                    {submittedReview.tags.map((t) => (
                      <span
                        key={t}
                        className="px-3 py-1 rounded-full bg-cream text-burgundy text-xs font-bold"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}

                <div className="pt-3 flex flex-wrap justify-center gap-3">
                  <Link
                    to="/menu"
                    className="px-6 py-3 rounded-full bg-burgundy text-ivory hover:bg-wine text-xs font-bold transition-colors"
                  >
                    Order Again
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSubmittedReview(null)}
                    className="px-5 py-3 rounded-full border border-gold/50 text-wine hover:bg-cream text-xs font-bold transition-colors"
                  >
                    Edit Rating
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.form
                key="rating-form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onSubmit={handleSubmit}
                className="p-6 sm:p-8 space-y-6"
              >
                {/* Interactive Animated 5-Star Selector */}
                <div className="text-center">
                  <div
                    className="flex items-center justify-center gap-2 sm:gap-3"
                    onMouseLeave={() => setHoveredStar(0)}
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const filled = star <= activeStar;
                      return (
                        <motion.button
                          key={star}
                          type="button"
                          whileHover={{ scale: 1.18, rotate: star === 5 ? 8 : 0 }}
                          whileTap={{ scale: 0.9 }}
                          animate={{
                            scale: filled ? 1.08 : 0.96,
                          }}
                          transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                          onMouseEnter={() => setHoveredStar(star)}
                          onClick={() => setRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className="p-1.5 rounded-full focus:outline-none focus:ring-2 focus:ring-gold"
                        >
                          <Star
                            className={`w-10 h-10 sm:w-12 sm:h-12 transition-colors duration-150 ${
                              filled
                                ? 'text-gold fill-gold drop-shadow'
                                : 'text-charcoal/20 fill-cream/40'
                            }`}
                          />
                        </motion.button>
                      );
                    })}
                  </div>

                  <motion.p
                    key={activeStar}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3 text-sm font-extrabold text-burgundy"
                  >
                    {RATING_LABELS[activeStar]}
                  </motion.p>
                </div>

                {/* Quick Highlight Tags */}
                <div>
                  <p className="text-xs font-extrabold text-charcoal/70 mb-2.5 text-center">
                    What stood out? (Tap any)
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {QUICK_TAGS.map((tag) => {
                      const active = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-colors ${
                            active
                              ? 'bg-burgundy text-ivory border-burgundy'
                              : 'bg-ivory/70 text-charcoal border-gold/40 hover:bg-cream'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dish Preview */}
                {order.items?.length > 0 && (
                  <div className="rounded-2xl bg-ivory/80 border border-gold/25 px-4 py-3 text-xs text-charcoal/75">
                    <span className="font-bold text-wine">Dishes ordered: </span>
                    {order.items.map((it) => `${it.quantity}× ${it.nameSnapshot}`).join(', ')}
                  </div>
                )}

                {/* Comment Box */}
                <div>
                  <label className="block text-xs font-bold text-charcoal/75 mb-1.5">
                    Share a note with our chef (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Tell us which dish you loved or how we can serve you even better..."
                    className="w-full px-4 py-3 rounded-2xl border border-gold/40 bg-ivory/40 text-sm focus:outline-none focus:border-burgundy"
                  />
                </div>

                {error && (
                  <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-full bg-gold text-wine hover:bg-gold-soft font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-60"
                >
                  <Heart className="w-4 h-4 fill-wine" />
                  {submitting ? 'Submitting Rating...' : `Submit ${rating}-Star Rating`}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}

export default RateOrderPage;
