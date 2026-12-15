import React, { useState, useEffect } from 'react';

function LuxuryLoader({ label = 'Preparing your experience...' }) {
  const [slowNotice, setSlowNotice] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSlowNotice(true), 3500);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <div className="relative w-14 h-14 mb-4">
        <div className="absolute inset-0 border-2 border-gold/30 rounded-full" />
        <div className="absolute inset-0 border-2 border-t-burgundy border-r-gold rounded-full animate-spin" />
        <div className="absolute inset-2 bg-wine/5 rounded-full flex items-center justify-center">
          <span className="font-serif text-burgundy font-bold text-lg">K</span>
        </div>
      </div>
      <p className="font-serif text-xl text-wine tracking-wide">{label}</p>
      {slowNotice && (
        <p className="text-xs text-charcoal/65 mt-2 max-w-xs animate-pulse">
          Connecting with KaranDeep kitchen desk — just a moment...
        </p>
      )}
    </div>
  );
}

export default LuxuryLoader;
