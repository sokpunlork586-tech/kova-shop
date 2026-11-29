import { CustomerActivityTable } from '../components/CustomerActivityTable';
import { KpiCard } from '../components/KpiCard';
import { OrderStatusCard } from '../components/OrderStatusCard';
import { SalesAnalyticsCard } from '../components/SalesAnalyticsCard';
import type {
  AdminOrder,
  KpiMetric,
  MonthlySalesPoint,
  OrderStatusSummary,
} from '../types/admin';

interface DashboardOverviewPageProps {
  kpis: KpiMetric[];
  monthlySales: MonthlySalesPoint[];
  orderDistribution: OrderStatusSummary[];
  orders: AdminOrder[];
  isLoading: boolean;
  globalSearch: string;
  onViewOrder: (order: AdminOrder) => void;
  onFilterOrdersByStatus: (status: OrderStatusSummary['status']) => void;
}

export function DashboardOverviewPage({
  kpis,
  monthlySales,
  orderDistribution,
  orders,
  isLoading,
  globalSearch,
  onViewOrder,
  onFilterOrdersByStatus,
}: DashboardOverviewPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
            Dashboard
          </h1>
          <p className="mt-0.5 text-[13px] text-[#888888]">
            Store performance, revenue trends, and recent customer orders
          </p>
        </div>
      </div>

      {/* 4 Primary KPI Cards */}
      <section
        aria-label="Key Performance Indicators"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {isLoading && kpis.length === 0
          ? [1, 2, 3, 4].map((slot) => (
              <div
                key={slot}
                className="h-[132px] animate-pulse rounded-xl border border-[#E0E0E0] bg-white p-5"
              >
                <div className="h-3.5 w-24 rounded bg-[#F0F1F5]" />
                <div className="mt-4 h-7 w-28 rounded bg-[#F0F1F5]" />
                <div className="mt-4 h-3 w-36 rounded bg-[#F0F1F5]" />
              </div>
            ))
          : kpis.map((metric) => <KpiCard key={metric.id} metric={metric} />)}
      </section>

      {/* Sales Analytics + Order Status Distribution */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <SalesAnalyticsCard data={monthlySales} isLoading={isLoading} />
        </div>
        <div className="xl:col-span-4">
          <OrderStatusCard
            data={orderDistribution}
            isLoading={isLoading}
            onSelectStatus={onFilterOrdersByStatus}
          />
        </div>
      </div>

      {/* Full-Width Customer Activity Table */}
      <CustomerActivityTable
        orders={orders}
        isLoading={isLoading}
        externalSearch={globalSearch}
        onViewOrder={onViewOrder}
      />
    </div>
  );
}
