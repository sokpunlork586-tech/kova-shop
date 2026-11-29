import { Info, TrendingDown, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import type { KpiMetric } from '../types/admin';

interface KpiCardProps {
  metric: KpiMetric;
}

export function KpiCard({ metric }: KpiCardProps) {
  const [showInfo, setShowInfo] = useState(false);
  const isPositive = metric.changePercent >= 0;

  return (
    <article className="relative rounded-xl border border-[#E0E0E0] bg-white p-5 shadow-[0_1px_2px_rgba(23,23,23,0.03)] transition-shadow hover:shadow-[0_4px_12px_rgba(23,23,23,0.05)]">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium text-[#888888]">{metric.label}</span>
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowInfo((prev) => !prev)}
            onBlur={() => setShowInfo(false)}
            aria-label={`About ${metric.label}`}
            aria-expanded={showInfo}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#888888] transition-colors hover:bg-[#F0F1F5] hover:text-[#171717] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2799E8]"
          >
            <Info className="h-4 w-4" strokeWidth={1.75} />
          </button>
          {showInfo && (
            <div
              role="tooltip"
              className="absolute right-0 top-7 z-20 w-56 rounded-lg border border-[#E0E0E0] bg-white p-3 text-[12px] leading-relaxed text-[#171717] shadow-lg"
            >
              {metric.description}
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-3">
        <p className="tabular-nums text-[28px] font-semibold leading-tight tracking-[-0.02em] text-[#171717]">
          {metric.formattedValue}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium tabular-nums ${
            isPositive
              ? 'bg-[#4DBB85]/14 text-[#2D8A5E]'
              : 'bg-[#E66B6B]/14 text-[#C24141]'
          }`}
        >
          {isPositive ? (
            <TrendingUp className="h-3 w-3" strokeWidth={2} />
          ) : (
            <TrendingDown className="h-3 w-3" strokeWidth={2} />
          )}
          {isPositive ? '+' : ''}
          {metric.changePercent}%
        </span>
        <span className="text-[#888888]">{metric.comparisonLabel}</span>
      </div>
    </article>
  );
}
