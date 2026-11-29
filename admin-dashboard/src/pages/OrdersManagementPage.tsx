import { ChevronLeft, ChevronRight, Eye, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/StatusBadge';
import type { AdminOrder, OrderStatus, PaymentStatus } from '../types/admin';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending Payment',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Completed',
  'Cancelled',
  'Returned',
];

const PAGE_SIZE = 7;

interface OrdersManagementPageProps {
  orders: AdminOrder[];
  externalSearch: string;
  initialStatusFilter?: OrderStatus | 'All';
  isLoading: boolean;
  onViewOrder: (order: AdminOrder) => void;
  onUpdateOrderStatus: (orderId: string, nextStatus: OrderStatus) => void;
}

export function OrdersManagementPage({
  orders,
  externalSearch,
  initialStatusFilter = 'All',
  isLoading,
  onViewOrder,
  onUpdateOrderStatus,
}: OrdersManagementPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'All'>(initialStatusFilter);
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | 'All'>('All');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
    setPage(1);
  }, [initialStatusFilter]);

  const query = (search || externalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (statusFilter !== 'All' && order.orderStatus !== statusFilter) return false;
      if (paymentFilter !== 'All' && order.paymentStatus !== paymentFilter) return false;
      if (query) {
        return (
          order.orderNumber.toLowerCase().includes(query) ||
          order.customerName.toLowerCase().includes(query) ||
          order.customerEmail.toLowerCase().includes(query) ||
          order.productSummary.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [orders, statusFilter, paymentFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, safePage]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">Orders</h1>
        <p className="mt-0.5 text-[13px] text-[#888888]">
          Track fulfillment progress, payment status, and update order workflows
        </p>
      </div>

      <div className="rounded-xl border border-[#E0E0E0] bg-white shadow-[0_1px_2px_rgba(23,23,23,0.03)]">
        <div className="flex flex-col gap-3 border-b border-[#E0E0E0] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {([
              'All',
              'Pending Payment',
              'Confirmed',
              'Processing',
              'Shipped',
              'Delivered',
              'Cancelled',
            ] as const).map(
              (status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setStatusFilter(status);
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                    statusFilter === status
                      ? 'bg-[#E8F4FC] text-[#2799E8]'
                      : 'text-[#888888] hover:bg-[#F0F1F5] hover:text-[#171717]'
                  }`}
                >
                  {status}
                </button>
              )
            )}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888888]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search order ID, customer..."
                aria-label="Search orders"
                className="h-9 w-full rounded-lg border border-[#E0E0E0] bg-white pl-8 pr-3 text-[13px] text-[#171717] placeholder:text-[#888888] focus:border-[#2799E8] focus:outline-none"
              />
            </div>

            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value as PaymentStatus | 'All');
                setPage(1);
              }}
              aria-label="Filter by payment status"
              className="h-9 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] font-medium text-[#171717] focus:border-[#2799E8] focus:outline-none"
            >
              <option value="All">All Payments</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
              <option value="Failed">Failed</option>
              <option value="Expired">Expired</option>
              <option value="Refunded">Refunded</option>
              <option value="Partially Refunded">Partially Refunded</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-[13px] text-[#888888]">Loading orders...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-[14px] font-medium text-[#171717]">No orders found</p>
            <p className="mt-1 text-[12px] text-[#888888]">
              Try resetting your order or payment filters.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E0E0E0] bg-[#F0F1F5]/55 text-[12px] font-medium text-[#888888]">
                    <th className="px-5 py-3">Order ID</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Order Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E0E0]/80 text-[13px] text-[#171717]">
                  {paginatedOrders.map((order) => (
                    <tr key={order.id} className="transition-colors hover:bg-[#F0F1F5]/45">
                      <td className="px-5 py-3.5 font-medium">
                        <button
                          type="button"
                          onClick={() => onViewOrder(order)}
                          className="text-[#171717] hover:text-[#2799E8] hover:underline"
                        >
                          Order {order.orderNumber}
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={order.customerAvatar}
                            alt={order.customerName}
                            className="h-8 w-8 rounded-full object-cover"
                          />
                          <div>
                            <p className="font-medium text-[#171717]">{order.customerName}</p>
                            <p className="text-[11px] text-[#888888]">{order.customerEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[#888888] whitespace-nowrap">{order.date}</td>
                      <td className="px-4 py-3.5 text-[#171717]">{order.productSummary}</td>
                      <td className="px-4 py-3.5 tabular-nums font-medium text-[#171717]">
                        ${order.totalAmount.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5">
                        <PaymentStatusBadge status={order.paymentStatus} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <OrderStatusBadge status={order.orderStatus} />
                          <select
                            value={order.orderStatus}
                            onChange={(e) =>
                              onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                            }
                            aria-label={`Change status for order ${order.orderNumber}`}
                            className="h-7 rounded-md border border-[#E0E0E0] bg-white px-2 text-[11px] font-medium text-[#171717] focus:border-[#2799E8] focus:outline-none"
                          >
                            {ORDER_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onViewOrder(order)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E0E0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#171717] hover:border-[#2799E8] hover:text-[#2799E8]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Details</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E0E0E0] px-5 py-3.5 text-[12px] text-[#888888] sm:flex-row">
              <span className="tabular-nums">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredOrders.length)} of {filteredOrders.length}{' '}
                orders
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#171717] hover:bg-[#F0F1F5] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setPage(pageNum)}
                    className={`h-8 min-w-[32px] rounded-lg px-2 text-[12px] font-medium ${
                      pageNum === safePage
                        ? 'bg-[#2799E8] text-white'
                        : 'border border-[#E0E0E0] bg-white text-[#171717] hover:bg-[#F0F1F5]'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next page"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#171717] hover:bg-[#F0F1F5] disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
