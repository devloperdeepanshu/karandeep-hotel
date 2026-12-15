import React, { useEffect } from 'react';
import { padTableNumber } from '../../utils/format';

// Snappy full-screen royal welcome shown immediately on QR scan (with zero double-loader lag).
function WelcomeArch({ tableNumber = null, loading = false, onDone }) {
  useEffect(() => {
    if (loading || !tableNumber) return undefined;
    const t = setTimeout(onDone, 1450);
    return () => clearTimeout(t);
  }, [loading, tableNumber, onDone]);

  const arch = 'M20 312 V150 Q20 66 120 14 Q220 66 220 150 V312';
  const arch2 = 'M34 312 V154 Q34 80 120 34 Q206 80 206 154 V312';

  return (
    <div
      role="dialog"
      aria-label={tableNumber ? `Welcome to table ${padTableNumber(tableNumber)}` : 'Welcome to KaranDeep'}
      onClick={loading ? undefined : onDone}
      className="fixed inset-0 z-[70] bg-wine jaali flex flex-col items-center justify-center px-6 text-center cursor-pointer"
    >
      <div className="relative w-[220px] h-[290px] sm:w-[240px] sm:h-[310px]">
        <svg viewBox="0 0 240 330" className="absolute inset-0 w-full h-full" fill="none" aria-hidden="true">
          <path d={arch} pathLength="1" stroke="#C8A66A" strokeWidth="2.5" className="kd-arch-line" />
          <path d={arch2} pathLength="1" stroke="#C8A66A" strokeOpacity=".55" strokeWidth="1.2" className="kd-arch-line kd-arch-line-2" />
          <line x1="8" y1="316" x2="232" y2="316" stroke="#C8A66A" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-8">
          <p className="text-gold/95 text-sm font-bold tracking-wide">
            {loading || !tableNumber ? 'Verifying your table' : 'Aapka table'}
          </p>
          {loading || !tableNumber ? (
            <div className="mt-4 w-12 h-12 rounded-full border-2 border-gold/30 border-t-gold animate-spin" />
          ) : (
            <p
              className="kd-pop font-serif font-bold text-gold-shine leading-none mt-1"
              style={{ fontSize: '92px' }}
            >
              {padTableNumber(tableNumber)}
            </p>
          )}
        </div>
      </div>

      <h1 className="font-serif text-2xl sm:text-3xl text-ivory font-bold mt-4">
        KaranDeep mein swagat hai
      </h1>
      <p className="text-ivory/80 text-sm mt-1">
        100% pure veg • Defence Colony, Hisar
      </p>
      {!loading && tableNumber && (
        <button
          type="button"
          onClick={onDone}
          className="mt-6 px-8 py-3 rounded-full bg-gold text-wine hover:bg-gold-soft text-base font-extrabold shadow-luxury transition-colors"
        >
          Menu dekhein
        </button>
      )}
    </div>
  );
}

export default WelcomeArch;
