import { captureFrontendError } from '../lib/sentry';
import type {
  CheckoutOrderResponse,
  CheckoutPayload,
  InitializePaymentResponse,
  PaymentMethodOption,
  PaymentMethodType,
  PaymentStatusResponse,
} from '../types/payment';

const CONFIGURED_API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API_BASE_URL = CONFIGURED_API_BASE_URL || (isLocalHost ? 'http://127.0.0.1:8000' : '');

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
  if (!API_BASE_URL) {
    throw new Error(
      'Backend API URL is not configured. Set VITE_API_BASE_URL to your FastAPI backend URL and redeploy.'
    );
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
  } catch (error) {
    captureFrontendError(error, { path, stage: 'network' });
    throw error;
  }
  if (!response.ok) {
    const message = await parseErrorDetail(response, fallbackError);
    if (response.status >= 500) {
      captureFrontendError(new Error(message), { path, status: response.status });
    }
    throw new Error(message);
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
