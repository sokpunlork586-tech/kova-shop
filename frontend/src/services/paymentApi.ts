import type {
  CheckoutOrderResponse,
  CheckoutPayload,
  InitializePaymentResponse,
  PaymentMethodOption,
  PaymentMethodType,
  PaymentStatusResponse,
} from '../types/payment';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://127.0.0.1:8000';

async function parseErrorDetail(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: string; message?: string };
    return data.detail ?? data.message ?? fallback;
  } catch {
    return fallback;
  }
}

async function requestJson<T>(
  path: string,
  fallbackError: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, fallbackError));
  }
  return (await response.json()) as T;
}

export async function fetchPaymentMethods(): Promise<PaymentMethodOption[]> {
  return requestJson<PaymentMethodOption[]>(
    '/api/payment-methods',
    'Unable to load payment methods from database.'
  );
}

export async function createCheckoutOrder(
  payload: CheckoutPayload
): Promise<CheckoutOrderResponse> {
  return requestJson<CheckoutOrderResponse>('/api/checkout', 'Unable to create checkout order.', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function initializePayment(
  paymentReference: string,
  paymentMethod?: PaymentMethodType
): Promise<InitializePaymentResponse> {
  return requestJson<InitializePaymentResponse>(
    '/api/payments/initialize',
    'Unable to initialize payment gateway.',
    {
      method: 'POST',
      body: JSON.stringify({
        payment_reference: paymentReference,
        payment_method: paymentMethod,
      }),
    }
  );
}

export async function fetchPaymentStatus(
  paymentReference: string
): Promise<PaymentStatusResponse> {
  return requestJson<PaymentStatusResponse>(
    `/api/payments/${encodeURIComponent(paymentReference)}/status`,
    'Unable to fetch payment status.'
  );
}

export async function fetchOrderByNumber(orderNumber: string): Promise<PaymentStatusResponse> {
  return requestJson<PaymentStatusResponse>(
    `/api/orders/${encodeURIComponent(orderNumber)}`,
    'Unable to fetch order details.'
  );
}

export async function retryPayment(
  paymentReference: string,
  paymentMethod?: PaymentMethodType
): Promise<InitializePaymentResponse> {
  return requestJson<InitializePaymentResponse>(
    `/api/payments/${encodeURIComponent(paymentReference)}/retry`,
    'Unable to retry payment.',
    {
      method: 'POST',
      body: JSON.stringify({ payment_method: paymentMethod }),
    }
  );
}

export async function simulateSandboxPaymentOutcome(
  paymentReference: string,
  outcome: 'paid' | 'failed' | 'expired' | 'processing',
  reason?: string
): Promise<{ ok: boolean; payment_status: string; order_status: string }> {
  return requestJson<{ ok: boolean; payment_status: string; order_status: string }>(
    '/api/payments/sandbox/complete',
    'Sandbox simulation failed.',
    {
      method: 'POST',
      body: JSON.stringify({
        payment_reference: paymentReference,
        outcome,
        reason,
      }),
    }
  );
}
