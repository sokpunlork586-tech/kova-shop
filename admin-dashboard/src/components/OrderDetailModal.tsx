import { X } from 'lucide-react';
import { useEffect } from 'react';
import type { AdminOrder, OrderStatus } from '../types/admin';
import { OrderStatusBadge, PaymentStatusBadge } from './StatusBadge';

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Pending Payment',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Completed',
  'Cancelled',
  'Returned',
];

interface OrderDetailModalProps {
  order: AdminOrder | null;
  onClose: () => void;
  onUpdateStatus?: (orderId: string, nextStatus: OrderStatus) => void;
}

export function OrderDetailModal({ order, onClose, onUpdateStatus }: OrderDetailModalProps) {
  useEffect(() => {
    if (!order) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-order-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E0E0E0] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E0E0E0] px-6 py-4">
          <div>
            <h2 id="admin-order-modal-title" className="text-[16px] font-semibold text-[#171717]">
              Order {order.orderNumber}
            </h2>
            <p className="mt-0.5 text-[12px] text-[#888888]">Placed on {order.date}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#888888] transition-colors hover:bg-[#F0F1F5] hover:text-[#171717]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E0E0E0] bg-[#F0F1F5]/50 p-4">
            <div className="flex items-center gap-3">
              <img
                src={order.customerAvatar}
                alt={order.customerName}
                className="h-10 w-10 rounded-full object-cover"
              />
              <div>
                <p className="text-[14px] font-semibold text-[#171717]">{order.customerName}</p>
                <p className="text-[12px] text-[#888888]">{order.customerEmail}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <PaymentStatusBadge status={order.paymentStatus} />
              <OrderStatusBadge status={order.orderStatus} />
            </div>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#888888]">
              Shipping Destination
            </h3>
            <p className="mt-1.5 text-[13px] text-[#171717]">{order.shippingAddress}</p>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#888888]">
              Order Items
            </h3>
            <div className="mt-2 divide-y divide-[#E0E0E0] rounded-xl border border-[#E0E0E0]">
              {order.items.map((item) => (
                <div
                  key={`${item.sku}-${item.size}`}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-[13px]"
                >
                  <div>
                    <p className="font-medium text-[#171717]">{item.productName}</p>
                    <p className="text-[12px] text-[#888888]">
                      SKU: {item.sku} · Size {item.size} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="tabular-nums font-medium text-[#171717]">
                    ${(item.unitPrice * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between bg-[#F0F1F5]/50 px-4 py-3 text-[13px] font-semibold text-[#171717]">
                <span>Total Amount</span>
                <span className="tabular-nums">${order.totalAmount.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {onUpdateStatus && (
            <div className="flex flex-col gap-2 border-t border-[#E0E0E0] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <label
                htmlFor="modal-order-status"
                className="text-[13px] font-medium text-[#171717]"
              >
                Update Fulfillment Status
              </label>
              <select
                id="modal-order-status"
                value={order.orderStatus}
                onChange={(e) => onUpdateStatus(order.id, e.target.value as OrderStatus)}
                className="h-9 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] font-medium text-[#171717] focus:border-[#2799E8] focus:outline-none"
              >
                {ALL_ORDER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
