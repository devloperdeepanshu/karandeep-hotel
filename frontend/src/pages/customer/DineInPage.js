import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { UtensilsCrossed, Receipt, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import api from '../../services/api';
import { useOrderingMode } from '../../context/OrderingModeContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import MenuPage from './MenuPage';
import { formatINR, formatTimeOnly, padTableNumber } from '../../utils/format';

function DineInPage({ onOpenCart }) {
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('tableToken');
  const {
    tableToken,
    tableInfo,
    activeSession,
    sessionOrders,
    resolvingTable,
    tableError,
    resolveTableToken,
    refreshTableSession,
  } = useOrderingMode();

  const [billFeedback, setBillFeedback] = useState('');
  const [requestingBill, setRequestingBill] = useState(false);

  useEffect(() => {
    if (urlToken) {
      resolveTableToken(urlToken);
    }
  }, [urlToken, resolveTableToken]);

  async function handleRequestBill() {
    if (!tableToken || !activeSession) return;
    setRequestingBill(true);
    setBillFeedback('');
    try {
      const { data } = await api.post('/sessions/request-bill', { tableToken });
      setBillFeedback(data.message || 'Bill requested. Our staff will be right with you.');
      await refreshTableSession();
    } catch (err) {
      setBillFeedback(err.response?.data?.message || 'Could not request bill.');
    } finally {
      setRequestingBill(false);
    }
  }

  if (resolvingTable) {
    return (
      <div className="min-h-[70vh] bg-ivory flex items-center justify-center">
        <LuxuryLoader label="Identifying your dining table..." />
      </div>
    );
  }

  if (!urlToken && !tableInfo) {
    return (
      <div className="min-h-[75vh] bg-ivory flex items-center justify-center px-4">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-gold/40 p-8 text-center shadow-luxury">
          <AlertCircle className="w-12 h-12 text-burgundy mx-auto mb-4" />
          <h1 className="font-serif text-3xl text-wine font-bold mb-2">Scan Your Table QR Code</h1>
          <p className="text-sm text-charcoal/75 leading-relaxed mb-6">
            Each table at KaranDeep has a dedicated QR code. Scan the QR placed on your table to unlock dine-in ordering, or browse our Home Delivery menu instead.
          </p>
          <Link
            to="/menu"
            className="inline-block px-6 py-3 rounded-full bg-burgundy text-ivory text-xs font-extrabold"
          >
            Browse Menu
          </Link>
        </div>
      </div>
    );
  }

  if (tableError || !tableInfo) {
    return (
      <div className="min-h-[75vh] bg-ivory flex items-center justify-center px-4">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-red-200 p-8 text-center shadow-card">
          <AlertCircle className="w-12 h-12 text-red-700 mx-auto mb-4" />
          <h1 className="font-serif text-3xl text-wine font-bold mb-2">Table QR Verification Issue</h1>
          <p className="text-sm text-charcoal/80 mb-6">{tableError || 'Invalid table QR code.'}</p>
          <Link
            to="/"
            className="inline-block px-6 py-3 rounded-full bg-burgundy text-ivory text-xs font-extrabold"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  const padded = padTableNumber(tableInfo.tableNumber);

  return (
    <div className="bg-ivory">
      <section className="bg-gradient-to-br from-wine via-burgundy to-wine text-ivory border-b-2 border-gold px-4 sm:px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gold/20 border border-gold/50 text-gold text-xs font-bold mb-3">
                <CheckCircle2 className="w-3.5 h-3.5" /> Table Verified Automatically
              </div>
              <h1 className="font-serif text-3xl sm:text-5xl text-ivory font-bold">
                Welcome to KaranDeep
              </h1>
              <p className="font-serif text-2xl sm:text-3xl text-gold mt-1">
                You are dining at Table {padded}
              </p>
              <p className="text-xs sm:text-sm text-ivory/85 mt-2">
                Add as many rounds as you like — share your WhatsApp number at checkout to get your Order ID &amp; final bill automatically!
              </p>
            </div>

            {activeSession && (
              <div className="bg-wine/85 rounded-3xl border border-gold/50 p-5 min-w-[260px]">
                <div className="flex items-center justify-between text-xs font-bold text-gold mb-1">
                  <span>Active Table Session</span>
                  <span>{activeSession.status}</span>
                </div>
                <p className="text-3xl font-extrabold text-ivory">
                  {formatINR(activeSession.totalAmount)}
                </p>
                <p className="text-xs text-ivory/80 mt-0.5">
                  {sessionOrders.length} {sessionOrders.length === 1 ? 'order' : 'orders'} placed so far
                </p>
                <button
                  type="button"
                  onClick={handleRequestBill}
                  disabled={requestingBill || activeSession.status === 'Bill Requested'}
                  className="mt-4 w-full py-2.5 rounded-full bg-gold text-wine hover:bg-gold-soft disabled:opacity-60 text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>
                    {activeSession.status === 'Bill Requested'
                      ? 'Bill Requested'
                      : requestingBill
                      ? 'Requesting...'
                      : 'Request Table Bill'}
                  </span>
                </button>
                {billFeedback && (
                  <p className="text-xs text-gold mt-2 font-medium">{billFeedback}</p>
                )}
              </div>
            )}
          </div>

          {sessionOrders.length > 0 && (
            <div className="mt-6 pt-5 border-t border-gold/25">
              <div className="flex items-center gap-2 text-xs text-gold font-bold mb-3">
                <UtensilsCrossed className="w-3.5 h-3.5" /> Your Orders at Table {padded}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {sessionOrders.map((ord) => (
                  <Link
                    key={ord._id}
                    to={`/track/${ord.orderNumber}`}
                    className="bg-wine/75 rounded-2xl border border-gold/30 hover:border-gold p-3.5 flex items-center justify-between transition-colors"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-gold">{ord.orderNumber}</p>
                      <p className="text-xs text-ivory/90 mt-0.5">
                        {ord.items.length} items • {formatINR(ord.grandTotal)}
                      </p>
                      <p className="text-[11px] text-ivory/70 mt-0.5">
                        {formatTimeOnly(ord.createdAt)} • <strong className="text-ivory">{ord.status}</strong>
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-gold" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <MenuPage onOpenCart={onOpenCart} />
    </div>
  );
}

export default DineInPage;
