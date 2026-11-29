import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface FilterOption {
  value: string;
  label: string;
  dotColor?: string;
}

interface ColumnFilterDropdownProps {
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (nextSelected: string[]) => void;
  align?: 'left' | 'right';
}

export function ColumnFilterDropdown({
  label,
  options,
  selected,
  onChange,
  align = 'left',
}: ColumnFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const toggleValue = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((item) => item !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const hasSelection = selected.length > 0;

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Filter ${label}`}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[13px] font-medium transition-colors ${
          hasSelection || open
            ? 'border-[#2799E8]/70 bg-[#F4FAFF] text-[#171717]'
            : 'border-[#E0E0E0] bg-white text-[#171717] hover:bg-[#F7F8FA]'
        }`}
      >
        <span>{label}</span>
        {hasSelection && (
          <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded bg-[#2799E8] px-1 text-[10px] font-semibold text-white tabular-nums">
            {selected.length}
          </span>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#888888] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#171717]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          aria-label={`${label} options`}
          className={`absolute top-full z-40 mt-2 w-56 overflow-hidden rounded-xl border border-[#E0E0E0] bg-white shadow-[0_12px_32px_rgba(23,23,23,0.12)] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="max-h-60 overflow-y-auto py-1.5">
            {options.map((option) => {
              const checked = selected.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={checked}
                  onClick={() => toggleValue(option.value)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-[13px] text-[#171717] transition-colors hover:bg-[#F7F8FA]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {option.dotColor && (
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: option.dotColor }}
                      />
                    )}
                    <span className="truncate">{option.label}</span>
                  </span>

                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      checked
                        ? 'border-[#2563EB] bg-[#2563EB] text-white'
                        : 'border-[#CCCCCC] bg-white'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[#E0E0E0] p-1.5">
            <button
              type="button"
              disabled={!hasSelection}
              onClick={() => onChange([])}
              className="w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium text-[#888888] transition-colors hover:bg-[#F7F8FA] hover:text-[#171717] disabled:cursor-default disabled:opacity-45 disabled:hover:bg-transparent"
            >
              Clear selection
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
