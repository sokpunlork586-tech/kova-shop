import { ArrowUpDown, ChevronLeft, ChevronRight, Download, Eye, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AdminOrder, OrderStatus } from '../types/admin';
import { OrderStatusBadge } from './StatusBadge';

interface CustomerActivityTableProps {
  orders: AdminOrder[];
  onViewOrder: (order: AdminOrder) => void;
  externalSearch?: string;
  initialStatusFilter?: OrderStatus | 'All';
  isLoading?: boolean;
}

type SortField = 'date' | 'price';
type SortDirection = 'asc' | 'desc';

const PAGE_SIZE = 5;

export function CustomerActivityTable({
  orders,
  onViewOrder,
  externalSearch = '',
  initialStatusFilter = 'All',
  isLoading = false,
}: CustomerActivityTableProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'All'>(initialStatusFilter);
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);

  const effectiveQuery = (search || externalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    let list = [...orders];

    if (statusFilter !== 'All') {
      list = list.filter((order) => order.orderStatus === statusFilter);
    }

    if (effectiveQuery) {
      list = list.filter(
        (order) =>
          order.orderNumber.toLowerCase().includes(effectiveQuery) ||
          order.customerName.toLowerCase().includes(effectiveQuery) ||
          order.customerEmail.toLowerCase().includes(effectiveQuery) ||
          order.productSummary.toLowerCase().includes(effectiveQuery)
      );
    }

    list.sort((a, b) => {
      const cmp =
        sortField === 'price'
          ? a.totalAmount - b.totalAmount
          : a.isoDate.localeCompare(b.isoDate);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [orders, statusFilter, effectiveQuery, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, safePage]);

  const allVisibleSelected =
    paginatedOrders.length > 0 && paginatedOrders.every((item) => selectedIds.includes(item.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(paginatedOrders.map((item) => item.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...paginatedOrders.map((item) => item.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const handleExportSelected = () => {
    const rows = orders.filter((o) => selectedIds.includes(o.id));
    if (rows.length === 0) return;
    const csv = [
      ['Order ID', 'Customer', 'Product', 'Order Status', 'Price', 'Date'].join(','),
      ...rows.map((r) =>
        [
          r.orderNumber,
          `"${r.customerName}"`,
          `"${r.productSummary}"`,
          r.orderStatus,
          r.totalAmount.toFixed(2),
          `"${r.date}"`,
        ].join(',')
      ),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kova-customer-activity.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Customer Activity"
      className="rounded-xl border border-[#E0E0E0] bg-white shadow-[0_1px_2px_rgba(23,23,23,0.03)]"
    >
      <div className="flex flex-col gap-3 border-b border-[#E0E0E0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[16px] font-semibold text-[#171717]">Customer Activity</h2>
          <p className="mt-0.5 text-[12px] text-[#888888]">
            Recent customer orders, fulfillment statuses, and transaction totals
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={handleExportSelected}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2799E8]/40 bg-[#E8F4FC] px-3 text-[12px] font-medium text-[#2799E8] transition-colors hover:bg-[#2799E8] hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Export ({selectedIds.length})
            </button>
          )}

          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888888]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter activity..."
              aria-label="Filter customer activity"
              className="h-9 w-full rounded-lg border border-[#E0E0E0] bg-white pl-8 pr-3 text-[13px] text-[#171717] placeholder:text-[#888888] focus:border-[#2799E8] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as OrderStatus | 'All');
              setPage(1);
            }}
            aria-label="Filter by order status"
            className="h-9 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] font-medium text-[#171717] focus:border-[#2799E8] focus:outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Processing">Processing</option>
            <option value="Pending">Pending</option>
            <option value="Shipped">Shipped</option>
            <option value="Delivered">Delivered</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-[13px] text-[#888888]">
          Loading customer activity...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-[14px] font-medium text-[#171717]">No matching customer orders</p>
          <p className="mt-1 text-[12px] text-[#888888]">
            Try clearing your search term or status filter.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E0E0E0] bg-[#F0F1F5]/55 text-[12px] font-medium text-[#888888]">
                  <th className="w-10 px-5 py-3">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      aria-label="Select all visible orders"
                      className="h-4 w-4 rounded border-[#E0E0E0] accent-[#2799E8]"
                    />
                  </th>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Order Status</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('price')}
                      className="inline-flex items-center gap-1 font-medium text-[#888888] hover:text-[#171717]"
                    >
                      <span>Price</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('date')}
                      className="inline-flex items-center gap-1 font-medium text-[#888888] hover:text-[#171717]"
                    >
                      <span>Date</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E0E0]/80 text-[13px] text-[#171717]">
                {paginatedOrders.map((order) => {
                  const isChecked = selectedIds.includes(order.id);
                  return (
                    <tr
                      key={order.id}
                      className={`transition-colors hover:bg-[#F0F1F5]/45 ${
                        isChecked ? 'bg-[#E8F4FC]/40' : ''
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(order.id)}
                          aria-label={`Select order ${order.orderNumber}`}
                          className="h-4 w-4 rounded border-[#E0E0E0] accent-[#2799E8]"
                        />
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#171717]">
                        <button
                          type="button"
                          onClick={() => onViewOrder(order)}
                          className="hover:text-[#2799E8] hover:underline"
                        >
                          Order {order.orderNumber}
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={order.customerAvatar}
                            alt={order.customerName}
                            className="h-8 w-8 shrink-0 rounded-full object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#171717]">
                              {order.customerName}
                            </p>
                            <p className="truncate text-[11px] text-[#888888]">
                              {order.customerEmail}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[#171717]">{order.productSummary}</td>
                      <td className="px-4 py-3.5">
                        <OrderStatusBadge status={order.orderStatus} />
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-medium text-[#171717]">
                        ${order.totalAmount.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-[#888888] whitespace-nowrap">{order.date}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onViewOrder(order)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E0E0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#171717] transition-colors hover:border-[#2799E8] hover:text-[#2799E8]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#171717] transition-colors hover:bg-[#F0F1F5] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setPage(pageNum)}
                  className={`h-8 min-w-[32px] rounded-lg px-2 text-[12px] font-medium transition-colors ${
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#171717] transition-colors hover:bg-[#F0F1F5] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
