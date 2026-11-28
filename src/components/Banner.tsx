import { useState } from 'react';

export function Banner() {
  const [imageError, setImageError] = useState(false);

  return (
    <header className="w-full max-w-3xl mx-auto px-3 sm:px-6 pt-3 sm:pt-6 pb-0">
      <div className="w-full bg-black rounded-2xl overflow-hidden shadow-sm py-2.5 sm:py-4 flex justify-center items-center select-none">
        <div className="w-full flex justify-center items-center px-3 sm:px-6">
          {imageError ? (
            <div className="h-[100px] sm:h-[140px] flex flex-col items-center justify-center text-center">
              <span className="font-display text-3xl sm:text-4xl font-bold tracking-widest text-amber-400">
                MASTER
              </span>
              <span className="font-display text-lg sm:text-xl font-bold tracking-[0.35em] text-amber-300 mt-1">
                COACH
              </span>
            </div>
          ) : (
            <img
              src="/monkhood-banner.png"
              alt="Monkhood Master Coach"
              referrerPolicy="no-referrer"
              fetchPriority="high"
              decoding="async"
              onError={() => setImageError(true)}
              className="h-[100px] sm:h-[140px] w-auto max-w-full object-contain block select-none rounded-xl pointer-events-none"
              loading="eager"
              draggable={false}
            />
          )}
        </div>
      </div>
    </header>
  );
}
