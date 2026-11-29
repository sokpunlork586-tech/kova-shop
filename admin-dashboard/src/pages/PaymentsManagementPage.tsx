import {
  CheckCircle2,
  Download,
  Eye,
  ExternalLink,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/StatusBadge';
import { getAdminPaymentDetail } from '../services/adminApi';
import type {
  AdminPaymentKpis,
  AdminPaymentRecord,
  PaymentStatus,
} from '../types/admin';

interface PaymentsManagementPageProps {
  kpis: AdminPaymentKpis;
  payments: AdminPaymentRecord[];
  externalSearch: string;
  isLoading: boolean;
  onViewOrderById: (orderId: string) => void;
  onRefundPayment: (
    paymentId: string,
    amount: number,
    reason: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

const ALL_PAYMENT_STATUSES: PaymentStatus[] = [
  'Pending',
  'Processing',
  'Paid',
  'Failed',
  'Expired',
  'Refunded',
  'Partially Refunded',
];

function formatMethod(method: string): string {
  if (method === 'aba_payway') return 'ABA PayWay';
  if (method === 'khqr') return 'KHQR';
  if (method === 'cod') return 'Cash on Delivery';
  return method;
}

export function PaymentsManagementPage({
  kpis,
  payments,
  externalSearch,
  isLoading,
  onViewOrderById,
  onRefundPayment,
}: PaymentsManagementPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | PaymentStatus>('All');
  const [methodFilter, setMethodFilter] = useState<'All' | 'aba_payway' | 'khqr' | 'cod'>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [detailPayment, setDetailPayment] = useState<AdminPaymentRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [refundTarget, setRefundTarget] = useState<AdminPaymentRecord | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundError, setRefundError] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const query = (search || externalSearch).trim().toLowerCase();

  const filteredPayments = useMemo(() => {
    return payments.filter((pay) => {
      if (statusFilter !== 'All' && pay.payment_status !== statusFilter) return false;
      if (methodFilter !== 'All' && pay.payment_method !== methodFilter) return false;
      const isoDate = pay.created_at.slice(0, 10);
      if (dateFrom && isoDate < dateFrom) return false;
      if (dateTo && isoDate > dateTo) return false;
      if (query) {
        const hay = [
          pay.payment_reference,
          pay.transaction_id,
          pay.order_number,
          pay.customer_name,
          pay.customer_email,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [payments, statusFilter, methodFilter, dateFrom, dateTo, query]);

  const handleOpenDetail = async (payment: AdminPaymentRecord) => {
    setDetailPayment(payment);
    setDetailLoading(true);
    const full = await getAdminPaymentDetail(payment.id);
    if (full) {
      setDetailPayment(full);
    }
    setDetailLoading(false);
  };

  const handleOpenRefund = (payment: AdminPaymentRecord) => {
    const remaining = Math.max(0, payment.amount - payment.refunded_amount);
    setRefundTarget(payment);
    setRefundAmount(remaining.toFixed(2));
    setRefundReason('');
    setRefundError('');
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget || refundBusy) return;
    const amt = Number(refundAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setRefundError('Refund amount must be greater than $0.00.');
      return;
    }
    if (refundReason.trim().length < 3) {
      setRefundError('Please enter a refund reason.');
      return;
    }

    setRefundBusy(true);
    setRefundError('');
    const result = await onRefundPayment(refundTarget.id, amt, refundReason.trim());
    setRefundBusy(false);
    if (!result.ok) {
      setRefundError(result.error ?? 'Refund request failed.');
      return;
    }
    setToast(`Refund of $${amt.toFixed(2)} recorded for ${refundTarget.payment_reference}.`);
    setRefundTarget(null);
    window.setTimeout(() => setToast(null), 4000);
  };

  const handleExportCsv = () => {
    const rows = [
      [
        'Payment ID',
        'Order ID',
        'Customer',
        'Payment Method',
        'Transaction ID',
        'Amount',
        'Refunded',
        'Payment Status',
        'Payment Date',
      ].join(','),
      ...filteredPayments.map((p) =>
        [
          p.payment_reference,
          p.order_number,
          `"${p.customer_name}"`,
          formatMethod(p.payment_method),
          p.transaction_id,
          p.amount.toFixed(2),
          p.refunded_amount.toFixed(2),
          p.payment_status,
          p.paid_at ?? p.created_at,
        ].join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kova-payments-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
            Payments
          </h1>
          <p className="mt-0.5 text-[13px] text-[#888888]">
            Verified gateway transactions, ABA PayWay webhooks, and refund tracking
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#E0E0E0] bg-white px-4 text-[13px] font-medium text-[#171717] transition-colors hover:bg-[#F0F1F5]"
        >
          <Download className="h-4 w-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#4DBB85]/40 bg-white px-4 py-3 text-[13px] text-[#2D8A5E] shadow-sm"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#4DBB85]" />
            <span className="font-medium">{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded p-1 text-[#888888] hover:bg-[#F0F1F5]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 5 Payment KPI Cards */}
      <section
        aria-label="Payment KPIs"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
      >
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-4">
          <span className="text-[12px] font-medium text-[#888888]">Total Payments</span>
          <p className="mt-2 tabular-nums text-[24px] font-semibold text-[#171717]">
            {kpis.total_payments}
          </p>
        </div>
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-4">
          <span className="text-[12px] font-medium text-[#888888]">Total Revenue</span>
          <p className="mt-2 tabular-nums text-[24px] font-semibold text-[#2D8A5E]">
            ${kpis.total_revenue.toFixed(2)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-4">
          <span className="text-[12px] font-medium text-[#888888]">Pending Payments</span>
          <p className="mt-2 tabular-nums text-[24px] font-semibold text-[#B27B14]">
            {kpis.pending_payments}
          </p>
        </div>
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-4">
          <span className="text-[12px] font-medium text-[#888888]">Failed Payments</span>
          <p className="mt-2 tabular-nums text-[24px] font-semibold text-[#C24141]">
            {kpis.failed_payments}
          </p>
        </div>
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-4">
          <span className="text-[12px] font-medium text-[#888888]">Refunded Payments</span>
          <p className="mt-2 tabular-nums text-[24px] font-semibold text-[#171717]">
            {kpis.refunded_payments}
          </p>
        </div>
      </section>

      {/* Filters & Table */}
      <div className="rounded-xl border border-[#E0E0E0] bg-white shadow-[0_1px_2px_rgba(23,23,23,0.03)]">
        <div className="flex flex-col gap-3 border-b border-[#E0E0E0] px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative w-full xl:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888888]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search payment ID, txn, order..."
              aria-label="Search payments"
              className="h-9 w-full rounded-lg border border-[#E0E0E0] bg-white pl-8 pr-3 text-[13px] text-[#171717] placeholder:text-[#888888] focus:border-[#2799E8] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | PaymentStatus)}
              aria-label="Filter by payment status"
              className="h-9 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[12px] font-medium text-[#171717] focus:border-[#2799E8] focus:outline-none"
            >
              <option value="All">Status: All</option>
              {ALL_PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={methodFilter}
              onChange={(e) =>
                setMethodFilter(e.target.value as 'All' | 'aba_payway' | 'khqr' | 'cod')
              }
              aria-label="Filter by payment method"
              className="h-9 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[12px] font-medium text-[#171717] focus:border-[#2799E8] focus:outline-none"
            >
              <option value="All">Method: All</option>
              <option value="aba_payway">ABA PayWay</option>
              <option value="khqr">KHQR</option>
              <option value="cod">Cash on Delivery</option>
            </select>

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="h-9 rounded-lg border border-[#E0E0E0] bg-white px-2.5 text-[12px] text-[#171717] focus:border-[#2799E8] focus:outline-none"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="h-9 rounded-lg border border-[#E0E0E0] bg-white px-2.5 text-[12px] text-[#171717] focus:border-[#2799E8] focus:outline-none"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-[13px] text-[#888888]">Loading payments...</div>
        ) : filteredPayments.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-[14px] font-medium text-[#171717]">No matching payments</p>
            <p className="mt-1 text-[12px] text-[#888888]">
              Adjust your search term or date/status filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E0E0E0] bg-[#F0F1F5]/55 text-[12px] font-medium text-[#888888]">
                  <th className="px-5 py-3">Payment ID</th>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Payment Status</th>
                  <th className="px-4 py-3">Payment Date</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E0E0]/80 text-[13px] text-[#171717]">
                {filteredPayments.map((payment) => {
                  const canRefund =
                    payment.payment_status === 'Paid' ||
                    payment.payment_status === 'Partially Refunded';
                  const displayDate = new Date(
                    payment.paid_at ?? payment.created_at
                  ).toLocaleDateString('en-US', {
                    month: 'short',
                    day: '2-digit',
                    year: 'numeric',
                  });

                  return (
                    <tr key={payment.id} className="transition-colors hover:bg-[#F0F1F5]/45">
                      <td className="px-5 py-3.5 font-mono text-[12px] font-medium text-[#171717]">
                        {payment.payment_reference}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => onViewOrderById(payment.order_id)}
                          className="font-medium text-[#2799E8] hover:underline"
                        >
                          {payment.order_number.startsWith('#')
                            ? payment.order_number
                            : `#${payment.order_number}`}
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#171717]">{payment.customer_name}</p>
                        <p className="text-[11px] text-[#888888]">{payment.customer_email}</p>
                      </td>
                      <td className="px-4 py-3.5 text-[#171717]">
                        {formatMethod(payment.payment_method)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[12px] text-[#888888]">
                        {payment.transaction_id}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-medium text-[#171717]">
                        ${payment.amount.toFixed(2)}
                        {payment.refunded_amount > 0 && (
                          <span className="block text-[11px] text-[#C24141]">
                            -${payment.refunded_amount.toFixed(2)} refunded
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <PaymentStatusBadge status={payment.payment_status} />
                      </td>
                      <td className="px-4 py-3.5 text-[#888888] whitespace-nowrap">
                        {displayDate}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleOpenDetail(payment)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E0E0E0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#171717] hover:border-[#2799E8] hover:text-[#2799E8]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Details</span>
                          </button>
                          {canRefund && (
                            <button
                              type="button"
                              onClick={() => handleOpenRefund(payment)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E0E0E0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#C24141] hover:border-[#E66B6B]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Refund</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Details & Audit Log Modal */}
      {detailPayment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailPayment(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E0E0E0] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E0E0E0] px-6 py-4">
              <div>
                <h2 className="text-[16px] font-semibold text-[#171717]">
                  Payment {detailPayment.payment_reference}
                </h2>
                <p className="text-[12px] text-[#888888]">
                  Transaction {detailPayment.transaction_id} · {formatMethod(detailPayment.payment_method)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailPayment(null)}
                aria-label="Close payment details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#888888] hover:bg-[#F0F1F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-5 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E0E0E0] bg-[#F0F1F5]/50 p-4 text-[13px]">
                <div>
                  <span className="text-[11px] text-[#888888]">Payment Status</span>
                  <div className="mt-1">
                    <PaymentStatusBadge status={detailPayment.payment_status} />
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-[#888888]">Order Status</span>
                  <div className="mt-1">
                    <OrderStatusBadge status={detailPayment.order_status} />
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-[#888888]">Amount</span>
                  <p className="mt-0.5 tabular-nums font-semibold text-[#171717]">
                    ${detailPayment.amount.toFixed(2)} {detailPayment.currency}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#888888]">Related Order</span>
                  <button
                    type="button"
                    onClick={() => {
                      const oid = detailPayment.order_id;
                      setDetailPayment(null);
                      onViewOrderById(oid);
                    }}
                    className="mt-0.5 flex items-center gap-1 font-medium text-[#2799E8] hover:underline"
                  >
                    <span>
                      {detailPayment.order_number.startsWith('#')
                        ? detailPayment.order_number
                        : `#${detailPayment.order_number}`}
                    </span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {detailPayment.failure_reason && (
                <div className="rounded-lg border border-[#E66B6B]/40 bg-[#E66B6B]/10 px-4 py-3 text-[12px] text-[#C24141]">
                  Failure reason: {detailPayment.failure_reason}
                </div>
              )}

              <div className="flex items-center gap-2 rounded-lg border border-[#E0E0E0] bg-[#F0F1F5]/40 px-3.5 py-2.5 text-[12px] text-[#888888]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#2799E8]" />
                <span>
                  Payment statuses are updated exclusively by verified gateway callbacks or server-side transaction checks.
                </span>
              </div>

              <div>
                <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#888888]">
                  Gateway Event Log
                </h3>
                {detailLoading ? (
                  <p className="mt-2 text-[12px] text-[#888888]">Loading audit events...</p>
                ) : !detailPayment.events || detailPayment.events.length === 0 ? (
                  <p className="mt-2 text-[12px] text-[#888888]">No events logged yet.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-[#E0E0E0] rounded-xl border border-[#E0E0E0]">
                    {detailPayment.events.map((evt) => (
                      <li key={evt.id} className="px-4 py-3 text-[12px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#171717]">
                            {evt.event_type}
                          </span>
                          <span className="text-[#888888]">
                            {new Date(evt.processed_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 truncate font-mono text-[11px] text-[#888888]">
                          {evt.event_payload}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setRefundTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E0E0E0] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-[16px] font-semibold text-[#171717]">
              Issue Refund · {refundTarget.payment_reference}
            </h2>
            <p className="mt-1 text-[12px] text-[#888888]">
              Remaining refundable balance: $
              {(refundTarget.amount - refundTarget.refunded_amount).toFixed(2)}
            </p>

            <form onSubmit={handleConfirmRefund} className="mt-4 space-y-4">
              {refundError && (
                <p className="rounded-lg bg-[#E66B6B]/12 px-3 py-2 text-[12px] font-medium text-[#C24141]">
                  {refundError}
                </p>
              )}

              <div>
                <label className="block text-[12px] font-medium text-[#171717]">
                  Refund Amount ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] tabular-nums focus:border-[#2799E8] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#171717]">Reason</label>
                <input
                  type="text"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="e.g. Returned size M crewneck"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRefundTarget(null)}
                  className="h-9 rounded-lg border border-[#E0E0E0] px-4 text-[13px] font-medium text-[#171717] hover:bg-[#F0F1F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={refundBusy}
                  className="h-9 rounded-lg bg-[#E66B6B] px-4 text-[13px] font-medium text-white hover:bg-[#D15555] disabled:opacity-60"
                >
                  {refundBusy ? 'Processing...' : 'Confirm Refund'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
