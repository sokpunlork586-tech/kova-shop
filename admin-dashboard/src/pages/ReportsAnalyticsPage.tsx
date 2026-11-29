import { FileOutput } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SalesAnalyticsCard } from '../components/SalesAnalyticsCard';
import type { MonthlySalesPoint, SalesReportData } from '../types/admin';

interface ReportsAnalyticsPageProps {
  mode: 'reports' | 'analytics';
  monthlySales: MonthlySalesPoint[];
  reportData: SalesReportData | null;
  isLoading: boolean;
}

export function ReportsAnalyticsPage({
  mode,
  monthlySales,
  reportData,
  isLoading,
}: ReportsAnalyticsPageProps) {
  const handleExportCsv = () => {
    if (!reportData) return;
    const rows = [
      ['Section', 'Label', 'Units / Orders', 'Revenue ($)'].join(','),
      ...monthlySales.map((m) =>
        ['Monthly Revenue', m.month, String(m.orders), m.revenue.toFixed(2)].join(',')
      ),
      ...reportData.bestSellingProducts.map((p) =>
        ['Best Seller', `"${p.name} (${p.sku})"`, String(p.unitsSold), p.revenue.toFixed(2)].join(',')
      ),
    ];

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kova-sales-report-${mode}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
            {mode === 'reports' ? 'Reports & Sales Summary' : 'Storefront Analytics'}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#888888]">
            Monthly revenue, daily order cadence, top-selling essentials, and customer growth
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!reportData}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2799E8] px-4 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#1E87D1] disabled:opacity-50"
        >
          <FileOutput className="h-4 w-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {isLoading || !reportData ? (
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-10 text-center text-[13px] text-[#888888]">
          Loading sales reports...
        </div>
      ) : (
        <>
          {/* Summary Metric Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-[#E0E0E0] bg-white p-5">
              <span className="text-[12px] font-medium text-[#888888]">Annual Revenue</span>
              <p className="mt-2 tabular-nums text-[24px] font-semibold text-[#171717]">
                ${reportData.totalRevenue.toLocaleString()}
              </p>
              <span className="mt-1 inline-block text-[12px] font-medium text-[#4DBB85]">
                +21.4% year-over-year
              </span>
            </div>
            <div className="rounded-xl border border-[#E0E0E0] bg-white p-5">
              <span className="text-[12px] font-medium text-[#888888]">Total Orders Processed</span>
              <p className="mt-2 tabular-nums text-[24px] font-semibold text-[#171717]">
                {reportData.totalOrders.toLocaleString()}
              </p>
              <span className="mt-1 inline-block text-[12px] font-medium text-[#4DBB85]">
                98.2% fulfillment rate
              </span>
            </div>
            <div className="rounded-xl border border-[#E0E0E0] bg-white p-5">
              <span className="text-[12px] font-medium text-[#888888]">Store Conversion Rate</span>
              <p className="mt-2 tabular-nums text-[24px] font-semibold text-[#171717]">
                {reportData.conversionRate}%
              </p>
              <span className="mt-1 inline-block text-[12px] text-[#888888]">
                Organic & direct sessions
              </span>
            </div>
            <div className="rounded-xl border border-[#E0E0E0] bg-white p-5">
              <span className="text-[12px] font-medium text-[#888888]">
                Returning Customer Rate
              </span>
              <p className="mt-2 tabular-nums text-[24px] font-semibold text-[#171717]">
                {reportData.returningCustomerRate}%
              </p>
              <span className="mt-1 inline-block text-[12px] font-medium text-[#2799E8]">
                Strong repeat retention
              </span>
            </div>
          </div>

          <SalesAnalyticsCard data={monthlySales} />

          {/* Daily Orders & Customer Growth */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-[#E0E0E0] bg-white p-5">
              <h2 className="text-[16px] font-semibold text-[#171717]">Daily Orders (This Week)</h2>
              <p className="mt-0.5 text-[12px] text-[#888888]">
                Order volume and daily revenue momentum
              </p>
              <div className="mt-4 h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={reportData.dailyOrders}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} stroke="#ECEEF2" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="day"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#888888', fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#888888', fontSize: 12 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E0E0E0',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="orders" fill="#2799E8" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-[#E0E0E0] bg-white p-5">
              <h2 className="text-[16px] font-semibold text-[#171717]">Customer Growth</h2>
              <p className="mt-0.5 text-[12px] text-[#888888]">
                Cumulative active customer base over the past 6 months
              </p>
              <div className="mt-4 h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={reportData.customerGrowth}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="kovaGrowthGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4DBB85" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#4DBB85" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="#ECEEF2" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#888888', fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#888888', fontSize: 12 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E0E0E0',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="totalCustomers"
                      stroke="#4DBB85"
                      strokeWidth={2.5}
                      fill="url(#kovaGrowthGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Best-Selling Products Table */}
          <section className="rounded-xl border border-[#E0E0E0] bg-white shadow-[0_1px_2px_rgba(23,23,23,0.03)]">
            <div className="border-b border-[#E0E0E0] px-5 py-4">
              <h2 className="text-[16px] font-semibold text-[#171717]">Best-Selling Products</h2>
              <p className="mt-0.5 text-[12px] text-[#888888]">
                Top performers ranked by total revenue
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E0E0E0] bg-[#F0F1F5]/55 text-[12px] font-medium text-[#888888]">
                    <th className="px-5 py-3">Product</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Units Sold</th>
                    <th className="px-5 py-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E0E0]/80 text-[13px] text-[#171717]">
                  {reportData.bestSellingProducts.map((item) => (
                    <tr key={item.sku} className="hover:bg-[#F0F1F5]/45">
                      <td className="px-5 py-3.5 font-medium">{item.name}</td>
                      <td className="px-4 py-3.5 font-mono text-[12px] text-[#888888]">
                        {item.sku}
                      </td>
                      <td className="px-4 py-3.5">{item.category}</td>
                      <td className="px-4 py-3.5 tabular-nums">{item.unitsSold}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums font-semibold">
                        ${item.revenue.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
