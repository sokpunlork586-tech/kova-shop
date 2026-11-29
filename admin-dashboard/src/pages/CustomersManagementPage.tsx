import { Eye, Mail, Phone, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { OrderStatusBadge } from '../components/StatusBadge';
import type { AdminCustomer, AdminOrder } from '../types/admin';

interface CustomersManagementPageProps {
  customers: AdminCustomer[];
  orders: AdminOrder[];
  externalSearch: string;
  isLoading: boolean;
  onViewOrder: (order: AdminOrder) => void;
}

export function CustomersManagementPage({
  customers,
  orders,
  externalSearch,
  isLoading,
  onViewOrder,
}: CustomersManagementPageProps) {
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'All' | AdminCustomer['segment']>('All');
  const [selectedCustomer, setSelectedCustomer] = useState<AdminCustomer | null>(null);

  const query = (search || externalSearch).trim().toLowerCase();

  const filteredCustomers = useMemo(() => {
    return customers.filter((customer) => {
      if (segmentFilter !== 'All' && customer.segment !== segmentFilter) return false;
      if (query) {
        return (
          customer.name.toLowerCase().includes(query) ||
          customer.email.toLowerCase().includes(query) ||
          customer.phone.toLowerCase().includes(query) ||
          customer.location.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [customers, segmentFilter, query]);

  const selectedCustomerOrders = useMemo(() => {
    if (!selectedCustomer) return [];
    return orders.filter(
      (o) =>
        o.customerId === selectedCustomer.id ||
        o.customerEmail.toLowerCase() === selectedCustomer.email.toLowerCase()
    );
  }, [selectedCustomer, orders]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
          Customers
        </h1>
        <p className="mt-0.5 text-[13px] text-[#888888]">
          View customer directory, lifetime spend, and complete order history
        </p>
      </div>

      <div className="rounded-xl border border-[#E0E0E0] bg-white shadow-[0_1px_2px_rgba(23,23,23,0.03)]">
        <div className="flex flex-col gap-3 border-b border-[#E0E0E0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(['All', 'VIP', 'Returning', 'New'] as const).map((seg) => (
              <button
                key={seg}
                type="button"
                onClick={() => setSegmentFilter(seg)}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  segmentFilter === seg
                    ? 'bg-[#E8F4FC] text-[#2799E8]'
                    : 'text-[#888888] hover:bg-[#F0F1F5] hover:text-[#171717]'
                }`}
              >
                {seg}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888888]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone..."
              aria-label="Search customers"
              className="h-9 w-full rounded-lg border border-[#E0E0E0] bg-white pl-8 pr-3 text-[13px] text-[#171717] placeholder:text-[#888888] focus:border-[#2799E8] focus:outline-none"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-[13px] text-[#888888]">Loading customers...</div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-[14px] font-medium text-[#171717]">No matching customers</p>
            <p className="mt-1 text-[12px] text-[#888888]">
              Adjust your search query or segment filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E0E0E0] bg-[#F0F1F5]/55 text-[12px] font-medium text-[#888888]">
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Total Orders</th>
                  <th className="px-4 py-3">Total Spending</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E0E0]/80 text-[13px] text-[#171717]">
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="transition-colors hover:bg-[#F0F1F5]/45">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={customer.avatar}
                          alt={customer.name}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                        <div>
                          <p className="font-medium text-[#171717]">{customer.name}</p>
                          <p className="text-[11px] text-[#888888]">
                            {customer.segment} · {customer.location}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#171717]">{customer.email}</td>
                    <td className="px-4 py-3.5 tabular-nums text-[#888888]">{customer.phone}</td>
                    <td className="px-4 py-3.5 tabular-nums font-medium text-[#171717]">
                      {customer.totalOrders}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums font-medium text-[#171717]">
                      ${customer.totalSpending.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-[#888888] whitespace-nowrap">
                      {customer.registeredAt}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(customer)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E0E0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#171717] hover:border-[#2799E8] hover:text-[#2799E8]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Profile</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Details & Order History Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-modal-title"
          onClick={() => setSelectedCustomer(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E0E0E0] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E0E0E0] px-6 py-4">
              <div className="flex items-center gap-3">
                <img
                  src={selectedCustomer.avatar}
                  alt={selectedCustomer.name}
                  className="h-11 w-11 rounded-full object-cover"
                />
                <div>
                  <h2
                    id="customer-modal-title"
                    className="text-[16px] font-semibold text-[#171717]"
                  >
                    {selectedCustomer.name}
                  </h2>
                  <p className="text-[12px] text-[#888888]">
                    {selectedCustomer.segment} Customer · Joined {selectedCustomer.registeredAt}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Close customer profile"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#888888] hover:bg-[#F0F1F5] hover:text-[#171717]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-5 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E0E0E0] bg-[#F0F1F5]/45 p-4 text-[13px] sm:grid-cols-2">
                <div className="flex items-center gap-2 text-[#171717]">
                  <Mail className="h-4 w-4 text-[#888888]" />
                  <span>{selectedCustomer.email}</span>
                </div>
                <div className="flex items-center gap-2 text-[#171717]">
                  <Phone className="h-4 w-4 text-[#888888]" />
                  <span>{selectedCustomer.phone}</span>
                </div>
                <div>
                  <span className="text-[11px] text-[#888888]">Total Orders</span>
                  <p className="tabular-nums font-semibold text-[#171717]">
                    {selectedCustomer.totalOrders}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#888888]">Lifetime Spending</span>
                  <p className="tabular-nums font-semibold text-[#171717]">
                    ${selectedCustomer.totalSpending.toFixed(2)}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-[13px] font-semibold text-[#171717]">Order History</h3>
                {selectedCustomerOrders.length === 0 ? (
                  <p className="mt-2 text-[13px] text-[#888888]">
                    No recent orders loaded for this customer in the current batch.
                  </p>
                ) : (
                  <div className="mt-2 divide-y divide-[#E0E0E0] rounded-xl border border-[#E0E0E0]">
                    {selectedCustomerOrders.map((order) => (
                      <div
                        key={order.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCustomer(null);
                              onViewOrder(order);
                            }}
                            className="font-medium text-[#171717] hover:text-[#2799E8] hover:underline"
                          >
                            Order {order.orderNumber}
                          </button>
                          <p className="text-[12px] text-[#888888]">
                            {order.productSummary} · {order.date}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <OrderStatusBadge status={order.orderStatus} />
                          <span className="tabular-nums font-semibold text-[#171717]">
                            ${order.totalAmount.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
