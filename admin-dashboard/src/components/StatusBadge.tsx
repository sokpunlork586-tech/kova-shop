import type { AdminProduct, OrderStatus, PaymentStatus } from '../types/admin';

const ORDER_STATUS_STYLES: Record<OrderStatus, { bg: string; text: string; dot: string }> = {
  Completed: { bg: 'bg-[#4DBB85]/12', text: 'text-[#2D8A5E]', dot: 'bg-[#4DBB85]' },
  Delivered: { bg: 'bg-[#4DBB85]/12', text: 'text-[#2D8A5E]', dot: 'bg-[#4DBB85]' },
  Processing: { bg: 'bg-[#2799E8]/12', text: 'text-[#1876BA]', dot: 'bg-[#2799E8]' },
  Confirmed: { bg: 'bg-[#2799E8]/12', text: 'text-[#1876BA]', dot: 'bg-[#2799E8]' },
  'Pending Payment': { bg: 'bg-[#F2B84B]/16', text: 'text-[#B27B14]', dot: 'bg-[#F2B84B]' },
  Pending: { bg: 'bg-[#F2B84B]/16', text: 'text-[#B27B14]', dot: 'bg-[#F2B84B]' },
  Shipped: { bg: 'bg-[#8B5CF6]/12', text: 'text-[#6D3FD6]', dot: 'bg-[#8B5CF6]' },
  Cancelled: { bg: 'bg-[#E66B6B]/12', text: 'text-[#C24141]', dot: 'bg-[#E66B6B]' },
  Returned: { bg: 'bg-[#E66B6B]/12', text: 'text-[#C24141]', dot: 'bg-[#E66B6B]' },
};

const STOCK_STATUS_STYLES: Record<AdminProduct['status'], string> = {
  'In Stock': 'bg-[#4DBB85]/12 text-[#2D8A5E]',
  'Low Stock': 'bg-[#F2B84B]/16 text-[#B27B14]',
  'Out of Stock': 'bg-[#E66B6B]/12 text-[#C24141]',
};

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  Paid: 'bg-[#4DBB85]/12 text-[#2D8A5E]',
  Processing: 'bg-[#2799E8]/12 text-[#1876BA]',
  Pending: 'bg-[#F2B84B]/16 text-[#B27B14]',
  Failed: 'bg-[#E66B6B]/12 text-[#C24141]',
  Expired: 'bg-[#888888]/15 text-[#666666]',
  Refunded: 'bg-[#E66B6B]/12 text-[#C24141]',
  'Partially Refunded': 'bg-[#8B5CF6]/12 text-[#6D3FD6]',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const style = ORDER_STATUS_STYLES[status] ?? ORDER_STATUS_STYLES.Pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium whitespace-nowrap ${style.bg} ${style.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {status}
    </span>
  );
}

export function StockStatusBadge({ status }: { status: AdminProduct['status'] }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-medium whitespace-nowrap ${STOCK_STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-medium whitespace-nowrap ${
        PAYMENT_STATUS_STYLES[status] ?? PAYMENT_STATUS_STYLES.Pending
      }`}
    >
      {status}
    </span>
  );
}
