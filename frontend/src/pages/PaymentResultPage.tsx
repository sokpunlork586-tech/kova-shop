import {
  AlertCircle,
  Check,
  Clock,
  CreditCard,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchPaymentStatus,
  retryPayment,
  simulateSandboxPaymentOutcome,
} from '../services/paymentApi';
import type {
  OrderItemSummary,
  PaymentMethodType,
  PaymentStatusResponse,
} from '../types/payment';

export type PaymentViewMode = 'success' | 'failed' | 'pending' | 'sandbox';

interface PaymentResultPageProps {
  mode: PaymentViewMode;
  paymentReference: string;
  onNavigatePaymentView: (mode: PaymentViewMode, paymentRef: string) => void;
  onContinueShopping: () => void;
  onBackToOrders: () => void;
}

function formatMethodLabel(method: PaymentMethodType | string): string {
  if (method === 'aba_payway') return 'ABA PayWay';
  if (method === 'khqr') return 'KHQR (ABA Pay / Bakong)';
  if (method === 'cod') return 'Cash on Delivery';
  return method;
}

function OrderItemsBreakdown({ items }: { items: OrderItemSummary[] }) {
  return (
    <div className="mt-6 border-t border-[#202020]/10 pt-5">
      <h2 className="text-[14px] font-medium text-[#202020]">Order Items</h2>
      <ul className="mt-3 divide-y divide-[#202020]/8">
        {items.map((item, idx) => (
          <li
            key={`${item.product_id}-${idx}`}
            className="flex items-center justify-between gap-4 py-2.5 text-[13px]"
          >
            <div>
              <p className="font-medium text-[#202020]">{item.product_name}</p>
              <p className="text-[12px] text-[#888888]">
                {item.color_name} · Size {item.size} · Qty {item.quantity}
              </p>
            </div>
            <span className="tabular-nums font-medium text-[#202020]">
              ${item.line_total.toFixed(2)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PaymentResultPage({
  mode,
  paymentReference,
  onNavigatePaymentView,
  onContinueShopping,
  onBackToOrders,
}: PaymentResultPageProps) {
  const [statusData, setStatusData] = useState<PaymentStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [statusCheckError, setStatusCheckError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [showOrderDetails, setShowOrderDetails] = useState(false);
  const [retryMethod, setRetryMethod] = useState<PaymentMethodType>('aba_payway');
  const navigateRef = useRef(onNavigatePaymentView);

  useEffect(() => {
    navigateRef.current = onNavigatePaymentView;
  }, [onNavigatePaymentView]);

  const loadAuthoritativeStatus = useCallback(
    async (isManualRefresh = false) => {
      if (!paymentReference) {
        setStatusData(null);
        setErrorMessage('Missing payment reference.');
        setLoading(false);
        return;
      }

      if (isManualRefresh) {
        setCheckingStatus(true);
        setStatusCheckError('');
      } else {
        setLoading(true);
        setStatusData(null);
        setErrorMessage('');
        setLastCheckedAt(null);
        setStatusCheckError('');
      }

      try {
        const data = await fetchPaymentStatus(paymentReference);
        setStatusData(data);
        setRetryMethod(data.payment_method);

        if (isManualRefresh) {
          setLastCheckedAt(
            new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        }

        // Never trust URL path alone: synchronize view with authoritative backend status
        if (mode === 'success' && data.payment_status !== 'Paid') {
          if (data.payment_status === 'Failed' || data.payment_status === 'Expired') {
            navigateRef.current('failed', data.payment_reference);
            return;
          }
          navigateRef.current('pending', data.payment_reference);
          return;
        }
        if (mode === 'pending' && data.payment_status === 'Paid') {
          navigateRef.current('success', data.payment_reference);
          return;
        }
        if (
          mode === 'pending' &&
          (data.payment_status === 'Failed' || data.payment_status === 'Expired')
        ) {
          navigateRef.current('failed', data.payment_reference);
          return;
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to retrieve payment status from server.';
        if (isManualRefresh) {
          setStatusCheckError(msg);
        } else {
          setErrorMessage(msg);
        }
      } finally {
        if (isManualRefresh) {
          setCheckingStatus(false);
        } else {
          setLoading(false);
        }
      }
    },
    [paymentReference, mode]
  );

  useEffect(() => {
    void loadAuthoritativeStatus(false);
  }, [loadAuthoritativeStatus]);

  const handleSandboxOutcome = async (
    outcome: 'paid' | 'failed' | 'expired' | 'processing',
    reason?: string
  ) => {
    if (!statusData || actionBusy) return;
    setActionBusy(true);
    setErrorMessage('');
    try {
      await simulateSandboxPaymentOutcome(statusData.payment_reference, outcome, reason);
      if (outcome === 'paid') {
        onNavigatePaymentView('success', statusData.payment_reference);
      } else if (outcome === 'failed' || outcome === 'expired') {
        onNavigatePaymentView('failed', statusData.payment_reference);
      } else {
        onNavigatePaymentView('pending', statusData.payment_reference);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Sandbox simulation failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRetryPayment = async (overrideMethod?: PaymentMethodType) => {
    if (!statusData || actionBusy) return;
    setActionBusy(true);
    setErrorMessage('');
    setStatusCheckError('');
    const targetMethod = overrideMethod ?? retryMethod;
    try {
      const next = await retryPayment(statusData.payment_reference, targetMethod);
      if (next.checkout_url && next.checkout_url.startsWith('http') && !next.sandbox_mode) {
        window.location.href = next.checkout_url;
        return;
      }
      if (next.payment_method === 'cod') {
        onNavigatePaymentView('pending', next.payment_reference);
      } else {
        onNavigatePaymentView('sandbox', next.payment_reference);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to initialize payment retry.';
      if (mode === 'pending') {
        setStatusCheckError(msg);
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex max-w-[680px] flex-col items-center justify-center px-4 py-24 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#202020]" />
        <p className="mt-4 text-[14px] text-[#888888]">
          Verifying payment status with server...
        </p>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="mx-auto max-w-[680px] px-4 py-16">
        <div className="border border-[#202020]/12 bg-white p-8">
          <div className="flex h-11 w-11 items-center justify-center bg-[#8B3A32]/10 text-[#8B3A32]">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h1 className="mt-5 text-[22px] font-medium text-[#202020]">
            Payment Session Not Found
          </h1>
          <p className="mt-2 text-[14px] text-[#888888]">
            {errorMessage} This payment reference may have expired or been cleared during a local
            server reset.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onContinueShopping}
              className="h-11 bg-[#202020] px-6 text-[14px] font-medium text-white hover:bg-[#353535]"
            >
              Return to Store
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!statusData) return null;

  // ABA PayWay / KHQR Sandbox Checkout Simulator
  if (mode === 'sandbox') {
    return (
      <div className="mx-auto max-w-[640px] px-4 py-12 sm:px-6 lg:py-16">
        <div className="border border-[#202020]/15 bg-white p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3 border-b border-[#202020]/10 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center bg-[#005D7E] text-white">
                {statusData.payment_method === 'khqr' ? (
                  <QrCode className="h-4 w-4" />
                ) : (
                  <CreditCard className="h-4 w-4" />
                )}
              </div>
              <div>
                <h1 className="text-[16px] font-semibold text-[#202020]">
                  ABA PayWay Sandbox Gateway
                </h1>
                <p className="text-[12px] text-[#888888]">
                  {formatMethodLabel(statusData.payment_method)} · Signed Webhook Simulation
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 border border-[#202020]/15 bg-[#F5F5F5] px-2.5 py-1 text-[11px] font-medium text-[#202020]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#005D7E]" />
              Sandbox
            </span>
          </div>

          <div className="mt-5 space-y-2.5 bg-[#FAFAFA] p-4 text-[13px]">
            <div className="flex justify-between">
              <span className="text-[#888888]">Order ID</span>
              <span className="font-medium text-[#202020]">#{statusData.order_number}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#888888]">Transaction ID</span>
              <span className="font-mono text-[12px] text-[#202020]">
                {statusData.transaction_id}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#888888]">Payment Reference</span>
              <span className="font-mono text-[12px] text-[#202020]">
                {statusData.payment_reference}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#202020]/10 pt-2.5 text-[15px] font-medium">
              <span className="text-[#202020]">Amount Due</span>
              <span className="tabular-nums text-[#202020]">
                ${statusData.amount.toFixed(2)} {statusData.currency}
              </span>
            </div>
          </div>

          {statusData.payment_method === 'khqr' && statusData.qr_payload && (
            <div className="mt-5 border border-[#202020]/12 bg-[#FAFAFA] p-5 text-center">
              <div className="mx-auto flex h-28 w-28 items-center justify-center border border-[#202020]/15 bg-white">
                <QrCode className="h-20 w-20 text-[#202020]" strokeWidth={1.25} />
              </div>
              <p className="mt-3 text-[12px] font-medium text-[#202020]">
                Scan KHQR with ABA Mobile (Sandbox Payload)
              </p>
              <p className="mt-1 truncate font-mono text-[10px] text-[#888888]">
                {statusData.qr_payload}
              </p>
            </div>
          )}

          {errorMessage && (
            <p className="mt-4 text-[12px] font-medium text-[#8B3A32]">{errorMessage}</p>
          )}

          <div className="mt-6 space-y-2.5">
            <p className="text-[12px] text-[#888888]">
              Select a gateway callback outcome to test server-side signature verification & order sync:
            </p>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => void handleSandboxOutcome('paid')}
              className="flex h-11 w-full items-center justify-center gap-2 bg-[#202020] text-[14px] font-medium text-white transition-colors hover:bg-[#353535] disabled:opacity-60"
            >
              {actionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Approve & Pay ${statusData.amount.toFixed(2)}</span>
            </button>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() =>
                  void handleSandboxOutcome('failed', 'Card authorization declined in sandbox')
                }
                className="h-10 border border-[#202020]/20 bg-white text-[13px] font-medium text-[#8B3A32] hover:bg-[#F5F5F5] disabled:opacity-60"
              >
                Simulate Failed
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleSandboxOutcome('expired')}
                className="h-10 border border-[#202020]/20 bg-white text-[13px] font-medium text-[#202020] hover:bg-[#F5F5F5] disabled:opacity-60"
              >
                Simulate Expired
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleSandboxOutcome('processing')}
                className="h-10 border border-[#202020]/20 bg-white text-[13px] font-medium text-[#202020] hover:bg-[#F5F5F5] disabled:opacity-60"
              >
                Keep Pending
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SUCCESS PAGE
  if (mode === 'success') {
    const paidDate = statusData.paid_at
      ? new Date(statusData.paid_at).toLocaleString()
      : new Date(statusData.created_at).toLocaleString();

    return (
      <div className="mx-auto max-w-[760px] px-4 py-14 sm:px-6 lg:py-20">
        <div className="border border-[#202020]/12 bg-white p-6 sm:p-10">
          <div className="flex h-11 w-11 items-center justify-center bg-[#2D8A5E] text-white">
            <Check className="h-5 w-5" />
          </div>
          <p className="mt-5 text-[12px] text-[#888888]">
            Order #{statusData.order_number} · Status: {statusData.order_status}
          </p>
          <h1 className="mt-2 text-[26px] font-medium tracking-[-0.02em] text-[#202020]">
            Payment Successful
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#202020]/75">
            Thank you, {statusData.customer_name}. Your payment has been verified by our server and
            your order is confirmed.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 border border-[#202020]/10 bg-[#FAFAFA] p-4 text-[13px] sm:grid-cols-2">
            <div>
              <span className="text-[11px] text-[#888888]">Order ID</span>
              <p className="mt-0.5 font-medium text-[#202020]">#{statusData.order_number}</p>
            </div>
            <div>
              <span className="text-[11px] text-[#888888]">Transaction ID</span>
              <p className="mt-0.5 font-mono text-[12px] text-[#202020]">
                {statusData.transaction_id}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-[#888888]">Amount Paid</span>
              <p className="mt-0.5 tabular-nums font-medium text-[#202020]">
                ${statusData.amount.toFixed(2)} {statusData.currency}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-[#888888]">Payment Date</span>
              <p className="mt-0.5 text-[#202020]">{paidDate}</p>
            </div>
          </div>

          {showOrderDetails && <OrderItemsBreakdown items={statusData.items} />}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowOrderDetails((v) => !v)}
              className="h-11 bg-[#202020] px-6 text-[14px] font-medium text-white transition-colors hover:bg-[#353535]"
            >
              {showOrderDetails ? 'Hide Order Details' : 'View Order'}
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="h-11 border border-[#202020]/20 bg-white px-6 text-[14px] font-medium text-[#202020] transition-colors hover:bg-[#F5F5F5]"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  // FAILED / EXPIRED PAGE
  if (mode === 'failed') {
    const isExpired = statusData.payment_status === 'Expired';
    return (
      <div className="mx-auto max-w-[680px] px-4 py-14 sm:px-6 lg:py-20">
        <div className="border border-[#202020]/12 bg-white p-6 sm:p-10">
          <div className="flex h-11 w-11 items-center justify-center bg-[#8B3A32] text-white">
            <XCircle className="h-5 w-5" />
          </div>
          <p className="mt-5 text-[12px] text-[#888888]">
            Order #{statusData.order_number} · Payment {statusData.payment_status}
          </p>
          <h1 className="mt-2 text-[26px] font-medium tracking-[-0.02em] text-[#202020]">
            {isExpired ? 'Payment Session Expired' : 'Payment Failed'}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#202020]/75">
            {statusData.failure_reason ??
              'Your payment could not be completed. Your order has not been charged or confirmed.'}
          </p>

          <div className="mt-6 border border-[#202020]/10 bg-[#FAFAFA] p-4 text-[13px]">
            <div className="flex justify-between">
              <span className="text-[#888888]">Amount Due</span>
              <span className="tabular-nums font-medium text-[#202020]">
                ${statusData.amount.toFixed(2)} {statusData.currency}
              </span>
            </div>
            <div className="mt-3">
              <label
                htmlFor="retry-payment-method"
                className="block text-[12px] font-medium text-[#202020]"
              >
                Choose Payment Method to Retry
              </label>
              <select
                id="retry-payment-method"
                value={retryMethod}
                onChange={(e) => setRetryMethod(e.target.value as PaymentMethodType)}
                className="mt-1.5 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
              >
                <option value="aba_payway">ABA PayWay (Card / ABA Mobile)</option>
                <option value="khqr">KHQR (ABA Pay / Bakong)</option>
                <option value="cod">Cash on Delivery</option>
              </select>
            </div>
          </div>

          {errorMessage && (
            <p className="mt-4 text-[12px] font-medium text-[#8B3A32]">{errorMessage}</p>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => void handleRetryPayment()}
              className="inline-flex h-11 items-center gap-2 bg-[#202020] px-6 text-[14px] font-medium text-white transition-colors hover:bg-[#353535] disabled:opacity-60"
            >
              {actionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Retry Payment</span>
            </button>
            <button
              type="button"
              onClick={onBackToOrders}
              className="h-11 border border-[#202020]/20 bg-white px-6 text-[14px] font-medium text-[#202020] transition-colors hover:bg-[#F5F5F5]"
            >
              Back to Orders
            </button>
          </div>
        </div>
      </div>
    );
  }

  // PENDING / PROCESSING PAGE
  const isCod = statusData.payment_method === 'cod';
  return (
    <div className="mx-auto max-w-[680px] px-4 py-14 sm:px-6 lg:py-20">
      <div className="border border-[#202020]/12 bg-white p-6 sm:p-10">
        <div className="flex h-11 w-11 items-center justify-center bg-[#C9A38F] text-[#202020]">
          <Clock className="h-5 w-5" />
        </div>
        <p className="mt-5 text-[12px] text-[#888888]">
          Order #{statusData.order_number} · Payment: {statusData.payment_status} · Order:{' '}
          {statusData.order_status}
        </p>
        <h1 className="mt-2 text-[26px] font-medium tracking-[-0.02em] text-[#202020]">
          {isCod ? 'Cash on Delivery Order Placed' : 'Payment Processing'}
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[#202020]/75">
          {isCod
            ? 'Your Cash on Delivery order has been registered and awaits courier confirmation. You will pay in cash upon delivery.'
            : 'We are awaiting confirmation from ABA PayWay. Click below to verify the latest status.'}
        </p>

        <div className="mt-6 space-y-2 border border-[#202020]/10 bg-[#FAFAFA] p-4 text-[13px]">
          <div className="flex justify-between">
            <span className="text-[#888888]">Order ID</span>
            <span className="font-medium text-[#202020]">#{statusData.order_number}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#888888]">Order Status</span>
            <span className="font-medium text-[#202020]">{statusData.order_status}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#888888]">Payment Reference</span>
            <span className="font-mono text-[12px] text-[#202020]">
              {statusData.payment_reference}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#888888]">Method</span>
            <span className="text-[#202020]">{formatMethodLabel(statusData.payment_method)}</span>
          </div>
          <div className="flex justify-between border-t border-[#202020]/10 pt-2 font-medium">
            <span className="text-[#202020]">Amount</span>
            <span className="tabular-nums text-[#202020]">
              ${statusData.amount.toFixed(2)} {statusData.currency}
            </span>
          </div>
        </div>

        {lastCheckedAt && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 border border-[#202020]/15 bg-[#FAFAFA] px-4 py-3 text-[13px] text-[#202020]"
          >
            <p className="font-medium">
              Status verified with server at {lastCheckedAt}: Payment is{' '}
              <span className="underline underline-offset-4">{statusData.payment_status}</span> · Order
              is <span className="underline underline-offset-4">{statusData.order_status}</span>
            </p>
            <p className="mt-1 text-[12px] text-[#888888]">
              {isCod
                ? 'Cash on Delivery orders remain Pending until courier payment collection or administrator confirmation in Admin.'
                : 'Still awaiting payment confirmation from ABA PayWay. Complete payment or check again in a moment.'}
            </p>
          </div>
        )}

        {statusCheckError && (
          <p role="alert" className="mt-4 text-[12px] font-medium text-[#8B3A32]">
            {statusCheckError}
          </p>
        )}

        {showOrderDetails && <OrderItemsBreakdown items={statusData.items} />}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={checkingStatus || actionBusy}
            onClick={() => void loadAuthoritativeStatus(true)}
            className="inline-flex h-11 items-center gap-2 bg-[#202020] px-6 text-[14px] font-medium text-white transition-colors hover:bg-[#353535] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${checkingStatus ? 'animate-spin' : ''}`} />
            <span>{checkingStatus ? 'Checking Status...' : 'Check Payment Status'}</span>
          </button>
          {!isCod ? (
            <button
              type="button"
              onClick={() => onNavigatePaymentView('sandbox', statusData.payment_reference)}
              className="h-11 border border-[#202020]/20 bg-white px-6 text-[14px] font-medium text-[#202020] transition-colors hover:bg-[#F5F5F5]"
            >
              Open Gateway Checkout
            </button>
          ) : (
            <button
              type="button"
              disabled={actionBusy || checkingStatus}
              onClick={() => void handleRetryPayment('aba_payway')}
              className="h-11 border border-[#202020]/20 bg-white px-6 text-[14px] font-medium text-[#202020] transition-colors hover:bg-[#F5F5F5] disabled:opacity-60"
            >
              {actionBusy ? 'Switching...' : 'Pay Online Instead'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowOrderDetails((v) => !v)}
            className="h-11 border border-[#202020]/20 bg-white px-5 text-[14px] font-medium text-[#202020] transition-colors hover:bg-[#F5F5F5]"
          >
            {showOrderDetails ? 'Hide Order Details' : 'View Order'}
          </button>
          <button
            type="button"
            onClick={onContinueShopping}
            className="h-11 border border-[#202020]/20 bg-white px-5 text-[14px] font-medium text-[#202020] transition-colors hover:bg-[#F5F5F5]"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}
