import { Check } from 'lucide-react';

export interface RadioOption {
  label: string;
  value: string;
}

interface RadioGroupProps {
  name: string;
  options: (string | RadioOption)[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  columns?: 1 | 2 | 4;
  id?: string;
}

export function RadioGroup({
  name,
  options,
  value,
  onChange,
  error,
  columns = 1,
  id,
}: RadioGroupProps) {
  const normalizedOptions: RadioOption[] = options.map((opt) =>
    typeof opt === 'string' ? { label: opt, value: opt } : opt
  );

  const gridClass =
    columns === 4
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5'
      : columns === 2
      ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
      : 'flex flex-col gap-2.5';

  return (
    <div id={id || `group-${name}`} className="space-y-2">
      <div
        className={`${gridClass} ${
          error ? 'rounded-xl p-2 -m-2 bg-red-50/40 ring-1 ring-red-400' : ''
        }`}
        role="radiogroup"
        aria-label={name}
        aria-required="true"
        aria-invalid={Boolean(error)}
      >
        {normalizedOptions.map((option, index) => {
          const isSelected = value === option.value;
          const inputId = `${name}-opt-${index}`;

          return (
            <label
              key={option.value}
              htmlFor={inputId}
              id={`label-${inputId}`}
              className={`relative flex items-center justify-between min-h-[48px] px-3.5 py-3 sm:p-4 rounded-xl cursor-pointer border text-left transition-colors duration-150 select-none active:scale-[0.99] ${
                isSelected
                  ? 'bg-amber-50/70 border-amber-600 shadow-sm ring-1 ring-amber-500'
                  : error
                  ? 'bg-white border-red-300 text-neutral-800 hover:bg-neutral-50'
                  : 'bg-white border-neutral-300 text-neutral-800 hover:bg-neutral-50 hover:border-neutral-400'
              }`}
            >
              <div className="flex items-center gap-3 pr-2 min-w-0">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 border transition-colors ${
                    isSelected
                      ? 'bg-amber-600 border-amber-600 text-white shadow-sm'
                      : 'border-neutral-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
                <span
                  className={`text-[15px] sm:text-base leading-snug break-words ${
                    isSelected ? 'text-neutral-950 font-semibold' : 'text-neutral-800'
                  }`}
                >
                  {option.label}
                </span>
              </div>
              <input
                type="radio"
                id={inputId}
                name={name}
                value={option.value}
                checked={isSelected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
            </label>
          );
        })}
      </div>
      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
    </div>
  );
}
