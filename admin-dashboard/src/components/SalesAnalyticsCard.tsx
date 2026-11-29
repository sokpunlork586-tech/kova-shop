import { ArrowUpDown, Calendar, Filter } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthlySalesPoint } from '../types/admin';

type DateRangeOption = 'all' | 'h1' | 'h2' | 'q4';
type SalesSortOption = 'chronological' | 'highest' | 'lowest';
type SalesFilterOption = 'all' | 'above-target' | 'high-volume';

interface SalesAnalyticsCardProps {
  data: MonthlySalesPoint[];
  isLoading?: boolean;
}

export function SalesAnalyticsCard({ data, isLoading = false }: SalesAnalyticsCardProps) {
  const [dateRange, setDateRange] = useState<DateRangeOption>('all');
  const [sortBy, setSortBy] = useState<SalesSortOption>('chronological');
  const [filterBy, setFilterBy] = useState<SalesFilterOption>('all');

  const chartData = useMemo(() => {
    let list = [...data];

    if (dateRange === 'h1') {
      list = list.filter((item) => item.monthIndex <= 6);
    } else if (dateRange === 'h2') {
      list = list.filter((item) => item.monthIndex >= 7);
    } else if (dateRange === 'q4') {
      list = list.filter((item) => item.monthIndex >= 10);
    }

    if (filterBy === 'above-target') {
      list = list.filter((item) => item.revenue >= item.target);
    } else if (filterBy === 'high-volume') {
      list = list.filter((item) => item.revenue >= 17000);
    }

    if (sortBy === 'highest') {
      list.sort((a, b) => b.revenue - a.revenue);
    } else if (sortBy === 'lowest') {
      list.sort((a, b) => a.revenue - b.revenue);
    } else {
      list.sort((a, b) => a.monthIndex - b.monthIndex);
    }

    return list;
  }, [data, dateRange, sortBy, filterBy]);

  const totalVisibleRevenue = useMemo(
    () => chartData.reduce((sum, point) => sum + point.revenue, 0),
    [chartData]
  );

  return (
    <section
      aria-label="Sales Analytics"
      className="flex flex-col rounded-xl border border-[#E0E0E0] bg-white p-5 shadow-[0_1px_2px_rgba(23,23,23,0.03)]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[16px] font-semibold text-[#171717]">Sales Analytics</h2>
          <p className="mt-0.5 text-[12px] text-[#888888]">
            Monthly gross revenue ·{' '}
            <span className="font-medium text-[#171717] tabular-nums">
              ${totalVisibleRevenue.toLocaleString()}
            </span>{' '}
            across {chartData.length} {chartData.length === 1 ? 'month' : 'months'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative inline-flex items-center">
            <span className="sr-only">Filter months</span>
            <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#888888]" />
            <select
              value={filterBy}
              onChange={(e) => setFilterBy(e.target.value as SalesFilterOption)}
              aria-label="Filter monthly sales"
              className="h-8 appearance-none rounded-lg border border-[#E0E0E0] bg-white pl-8 pr-7 text-[12px] font-medium text-[#171717] transition-colors hover:border-[#2799E8]/60 focus:border-[#2799E8] focus:outline-none"
            >
              <option value="all">Filter: All Months</option>
              <option value="above-target">Beat Target</option>
              <option value="high-volume">$17k+ Months</option>
            </select>
          </label>

          <label className="relative inline-flex items-center">
            <span className="sr-only">Sort months</span>
            <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#888888]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SalesSortOption)}
              aria-label="Sort monthly sales"
              className="h-8 appearance-none rounded-lg border border-[#E0E0E0] bg-white pl-8 pr-7 text-[12px] font-medium text-[#171717] transition-colors hover:border-[#2799E8]/60 focus:border-[#2799E8] focus:outline-none"
            >
              <option value="chronological">Sort: Jan–Dec</option>
              <option value="highest">Highest Sales</option>
              <option value="lowest">Lowest Sales</option>
            </select>
          </label>

          <label className="relative inline-flex items-center">
            <span className="sr-only">Select date range</span>
            <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#888888]" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeOption)}
              aria-label="Select date range"
              className="h-8 appearance-none rounded-lg border border-[#E0E0E0] bg-white pl-8 pr-7 text-[12px] font-medium text-[#171717] transition-colors hover:border-[#2799E8]/60 focus:border-[#2799E8] focus:outline-none"
            >
              <option value="all">2026 Full Year</option>
              <option value="h1">H1 (Jan – Jun)</option>
              <option value="h2">H2 (Jul – Dec)</option>
              <option value="q4">Q4 (Oct – Dec)</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mt-5 h-[280px] w-full">
        {isLoading ? (
          <div className="flex h-full items-center justify-center rounded-lg bg-[#F0F1F5]/60 text-[13px] text-[#888888]">
            Loading sales analytics...
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#E0E0E0] text-center">
            <p className="text-[13px] font-medium text-[#171717]">No months match these filters</p>
            <button
              type="button"
              onClick={() => {
                setDateRange('all');
                setFilterBy('all');
                setSortBy('chronological');
              }}
              className="text-[12px] font-medium text-[#2799E8] hover:underline"
            >
              Reset chart filters
            </button>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="kovaSalesBarGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2799E8" stopOpacity={1} />
                  <stop offset="100%" stopColor="#8FD0FA" stopOpacity={0.85} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#ECEEF2" strokeDasharray="3 3" />
              <XAxis
                dataKey="shortMonth"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#888888', fontSize: 12 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#888888', fontSize: 12 }}
                tickFormatter={(value: number) => `$${Math.round(value / 1000)}k`}
              />
              <Tooltip
                cursor={{ fill: '#E8F4FC', opacity: 0.65 }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E0E0E0',
                  borderRadius: '10px',
                  fontSize: '12px',
                  boxShadow: '0 8px 20px rgba(23,23,23,0.08)',
                }}
                formatter={(value) => [`$${Number(value ?? 0).toLocaleString()}`, 'Revenue']}
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.month ? String(payload[0].payload.month) : ''
                }
              />
              <Bar
                dataKey="revenue"
                fill="url(#kovaSalesBarGradient)"
                radius={[6, 6, 0, 0]}
                maxBarSize={34}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
