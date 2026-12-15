import React, { useEffect } from 'react';
import { padTableNumber } from '../../utils/format';

// Full-screen welcome shown once per QR scan: a mehrab (pointed arch) draws itself around the table number.
function WelcomeArch({ tableNumber, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1800);
    return () => clearTimeout(t);
  }, [onDone]);

  const arch = 'M20 312 V150 Q20 66 120 14 Q220 66 220 150 V312';
  const arch2 = 'M34 312 V154 Q34 80 120 34 Q206 80 206 154 V312';

  return (
    <div
      role="dialog"
      aria-label={`Welcome to table ${padTableNumber(tableNumber)}`}
      onClick={onDone}
      className="fixed inset-0 z-[70] bg-wine jaali flex flex-col items-center justify-center px-6 text-center cursor-pointer"
    >
      <div className="relative w-[240px] h-[330px]">
        <svg viewBox="0 0 240 330" className="absolute inset-0 w-full h-full" fill="none" aria-hidden="true">
          <path d={arch} pathLength="1" stroke="#C8A66A" strokeWidth="2.5" className="kd-arch-line" />
          <path d={arch2} pathLength="1" stroke="#C8A66A" strokeOpacity=".55" strokeWidth="1.2" className="kd-arch-line kd-arch-line-2" />
          <line x1="8" y1="316" x2="232" y2="316" stroke="#C8A66A" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-10">
          <p className="kd-rise text-gold/90 text-sm font-semibold" style={{ animationDelay: '.15s' }}>
            Aapka table
          </p>
          <p
            className="kd-rise font-serif font-bold text-gold-shine leading-none"
            style={{ fontSize: '96px', animationDelay: '.25s' }}
          >
            {padTableNumber(tableNumber)}
          </p>
        </div>
      </div>

      <h1 className="kd-rise font-serif text-2xl sm:text-3xl text-ivory font-bold mt-6" style={{ animationDelay: '.35s' }}>
        KaranDeep mein swagat hai
      </h1>
      <p className="kd-rise text-ivory/80 text-sm mt-1.5" style={{ animationDelay: '.45s' }}>
        100% pure veg • Defence Colony, Hisar
      </p>
      <button
        type="button"
        onClick={onDone}
        className="kd-rise mt-8 px-8 py-3 rounded-full bg-gold text-wine text-base font-extrabold shadow-luxury"
        style={{ animationDelay: '.55s' }}
      >
        Menu dekhein
      </button>
    </div>
  );
}

export default WelcomeArch;
