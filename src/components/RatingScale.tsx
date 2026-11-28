import { useState } from 'react';
import { Star } from 'lucide-react';

interface RatingScaleProps {
  value: number | null;
  onChange: (value: number) => void;
  error?: string;
  id?: string;
}

const RATINGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export function RatingScale({
  value,
  onChange,
  error,
  id = 'q9_interest_rate',
}: RatingScaleProps) {
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <div id={id} className="space-y-3">
      <div
        className={`grid grid-cols-5 sm:grid-cols-10 gap-2 ${
          error ? 'rounded-xl p-2 -m-2 bg-red-50/40 ring-1 ring-red-400' : ''
        }`}
      >
        {RATINGS.map((rating) => {
          const isSelected = value === rating;
          const isHoverRange = hovered !== null && rating <= hovered;
          const isSelectedRange = value !== null && rating <= value;

          return (
            <button
              key={rating}
              type="button"
              id={`rating-btn-${rating}`}
              onClick={() => onChange(rating)}
              onMouseEnter={() => setHovered(rating)}
              onMouseLeave={() => setHovered(null)}
              aria-pressed={isSelected}
              aria-label={`Rate ${rating} out of 10`}
              className={`group min-h-[52px] flex flex-col items-center justify-center py-2.5 sm:py-3 px-1 rounded-xl transition-transform duration-150 border text-center cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                isSelected
                  ? 'bg-amber-500 border-amber-600 text-white font-bold shadow-md ring-2 ring-amber-400/40 scale-105'
                  : isHoverRange
                  ? 'bg-amber-50 border-amber-400 text-amber-900'
                  : error
                  ? 'bg-white border-red-300 text-neutral-800 hover:bg-amber-50/50'
                  : 'bg-white border-neutral-300 text-neutral-800 hover:bg-amber-50/50 hover:border-neutral-400'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 mb-1 transition-colors ${
                  isSelected
                    ? 'fill-white text-white'
                    : isSelectedRange || isHoverRange
                    ? 'fill-amber-500 text-amber-500'
                    : 'fill-transparent text-neutral-400 group-hover:text-amber-500'
                }`}
              />
              <span className="text-sm sm:text-base font-semibold tabular-nums">
                {rating}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-between items-center gap-2 text-xs text-neutral-600 px-0.5 font-medium">
        <span className="flex items-center gap-1 text-neutral-600">
          <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />1 = Not Interested
        </span>
        {value !== null && (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold border border-amber-300 text-xs tabular-nums">
            Selected: {value} / 10
          </span>
        )}
        <span className="flex items-center gap-1 text-amber-700">
          10 = Very Interested
          <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
        </span>
      </div>

      {error && <p className="text-xs text-red-600 font-medium mt-1">{error}</p>}
    </div>
  );
}
