import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { OrderStatusSummary } from '../types/admin';

interface OrderStatusCardProps {
  data: OrderStatusSummary[];
  onSelectStatus?: (status: OrderStatusSummary['status']) => void;
  isLoading?: boolean;
}

export function OrderStatusCard({
  data,
  onSelectStatus,
  isLoading = false,
}: OrderStatusCardProps) {
  const [hoveredStatus, setHoveredStatus] = useState<string | null>(null);

  const totalOrders = useMemo(
    () => data.reduce((sum, entry) => sum + entry.count, 0),
    [data]
  );

  return (
    <section
      aria-label="Order Status Distribution"
      className="flex flex-col rounded-xl border border-[#E0E0E0] bg-white p-5 shadow-[0_1px_2px_rgba(23,23,23,0.03)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold text-[#171717]">Order Status</h2>
          <p className="mt-0.5 text-[12px] text-[#888888]">
            Fulfillment breakdown across {totalOrders.toLocaleString()} orders
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-5 flex h-[280px] items-center justify-center rounded-lg bg-[#F0F1F5]/60 text-[13px] text-[#888888]">
          Loading order distribution...
        </div>
      ) : (
        <div className="mt-3 flex flex-1 flex-col justify-between">
          <div className="relative h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={2}
                  strokeWidth={0}
                  onMouseEnter={(_, idx) => setHoveredStatus(data[idx]?.status ?? null)}
                  onMouseLeave={() => setHoveredStatus(null)}
                >
                  {data.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={entry.color}
                      opacity={hoveredStatus && hoveredStatus !== entry.status ? 0.55 : 1}
                      className="cursor-pointer transition-opacity"
                      onClick={() => onSelectStatus?.(entry.status)}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E0E0E0',
                    borderRadius: '10px',
                    fontSize: '12px',
                    boxShadow: '0 8px 20px rgba(23,23,23,0.08)',
                  }}
                  formatter={(value, name) => {
                    const count = Number(value ?? 0);
                    const pct = totalOrders > 0 ? ((count / totalOrders) * 100).toFixed(1) : '0';
                    return [`${count.toLocaleString()} (${pct}%)`, String(name)];
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="tabular-nums text-[22px] font-semibold text-[#171717]">
                {totalOrders.toLocaleString()}
              </span>
              <span className="text-[11px] font-medium text-[#888888]">Total Orders</span>
            </div>
          </div>

          <ul className="mt-2 space-y-2 border-t border-[#E0E0E0]/70 pt-3">
            {data.map((entry) => {
              const pct = totalOrders > 0 ? Math.round((entry.count / totalOrders) * 100) : 0;
              return (
                <li key={entry.status}>
                  <button
                    type="button"
                    onClick={() => onSelectStatus?.(entry.status)}
                    onMouseEnter={() => setHoveredStatus(entry.status)}
                    onMouseLeave={() => setHoveredStatus(null)}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-[13px] transition-colors hover:bg-[#F0F1F5]"
                  >
                    <span className="flex items-center gap-2 text-[#171717]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: entry.color }}
                        aria-hidden="true"
                      />
                      <span>{entry.status}</span>
                    </span>
                    <span className="tabular-nums text-[#888888]">
                      <strong className="font-medium text-[#171717]">{entry.count}</strong> · {pct}%
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
