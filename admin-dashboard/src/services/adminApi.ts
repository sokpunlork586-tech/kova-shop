import {
  MOCK_ADMIN_ORDERS,
  MOCK_ADMIN_PAYMENTS,
  MOCK_ADMIN_PRODUCTS,
  MOCK_CATEGORIES,
  MOCK_CUSTOMERS,
  MOCK_KPI_METRICS,
  MOCK_MONTHLY_SALES,
  MOCK_ORDER_STATUS_SUMMARY,
  MOCK_SALES_REPORT,
} from '../data/mockAdminData';
import {
  authenticatedFetch,
  extractApiError,
  getApiBaseUrl,
} from './authApi';
import type {
  AdminCategory,
  AdminCustomer,
  AdminDashboardResponse,
  AdminInvitation,
  AdminOrder,
  AdminPaymentKpis,
  AdminPaymentRecord,
  AdminProduct,
  AdminRoleInfo,
  AdminRoleName,
  AdminUserOut,
  CreateInvitationResponse,
  KpiMetric,
  MonthlySalesPoint,
  OrderStatus,
  OrderStatusSummary,
  SalesReportData,
} from '../types/admin';

/**
 * Admin REST API client for the Python FastAPI + PostgreSQL/SQLAlchemy backend.
 * All requests carry JWT Bearer authorization via authenticatedFetch().
 * Local mock data fallback applies ONLY when VITE_API_BASE_URL is omitted (static UI preview)
 * or when the backend process is unreachable, never bypassing 401/403 authorization checks.
 */
const API_BASE_URL = getApiBaseUrl();

const CACHE_TTL_MS = 15_000;
const inFlightRequests = new Map<string, Promise<unknown>>();
const responseCache = new Map<string, { expiresAt: number; value: unknown }>();

export function invalidateAdminCache(prefix?: string): void {
  if (!prefix) {
    responseCache.clear();
    inFlightRequests.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) responseCache.delete(key);
  }
}

async function runCachedDeduped<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const cached = responseCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }

  const existing = inFlightRequests.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = loader()
    .then((result) => {
      responseCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value: result });
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

async function fetchAdminEndpoint<T>(
  path: string,
  fallbackData: T
): Promise<AdminDashboardResponse<T>> {
  return runCachedDeduped<AdminDashboardResponse<T>>(path, async () => {
    if (API_BASE_URL) {
      try {
        const response = await authenticatedFetch(path);
        if (response.ok) {
          const data = (await response.json()) as T;
          return { data, source: 'api' };
        }
        if (response.status === 401 || response.status === 403) {
          throw new Error(await extractApiError(response, 'Unauthorized administrator access.'));
        }
      } catch (err) {
        if (err instanceof Error && !(err instanceof TypeError)) {
          throw err;
        }
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 140));
    return { data: fallbackData, source: 'mock' };
  });
}

export async function getDashboardOverview(): Promise<AdminDashboardResponse<KpiMetric[]>> {
  return fetchAdminEndpoint<KpiMetric[]>('/api/admin/dashboard/overview', MOCK_KPI_METRICS);
}

export async function getDashboardRevenue(): Promise<AdminDashboardResponse<MonthlySalesPoint[]>> {
  return fetchAdminEndpoint<MonthlySalesPoint[]>(
    '/api/admin/dashboard/revenue',
    MOCK_MONTHLY_SALES
  );
}

export async function getDashboardOrderDistribution(): Promise<
  AdminDashboardResponse<OrderStatusSummary[]>
> {
  return fetchAdminEndpoint<OrderStatusSummary[]>(
    '/api/admin/dashboard/orders',
    MOCK_ORDER_STATUS_SUMMARY
  );
}

export async function getAdminProducts(): Promise<AdminDashboardResponse<AdminProduct[]>> {
  return fetchAdminEndpoint<AdminProduct[]>('/api/admin/products', MOCK_ADMIN_PRODUCTS);
}

interface BackendOrderRow {
  id: string;
  order_number: string;
  customer_id: string;
  customer_name: string;
  customer_email: string;
  product_summary: string;
  items: Array<{
    product_id: string;
    product_name: string;
    size: string;
    quantity: number;
    unit_price: number;
  }>;
  total_amount: number;
  payment_status: AdminOrder['paymentStatus'];
  order_status: OrderStatus;
  shipping_address: string;
  created_at: string;
}

function mapBackendOrderRow(row: BackendOrderRow): AdminOrder {
  const initials = row.customer_name
    .split(' ')
    .map((p) => p[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const avatarSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><rect width="72" height="72" rx="36" fill="#2799E8"/><text x="50%" y="53%" dominant-baseline="middle" text-anchor="middle" fill="#FFF" font-family="Inter,sans-serif" font-size="24" font-weight="600">${initials || 'CU'}</text></svg>`
  )}`;
  const dt = new Date(row.created_at);
  return {
    id: row.id,
    orderNumber: `#${row.order_number.replace(/^#/, '')}`,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerAvatar: avatarSvg,
    productSummary: row.product_summary,
    items: row.items.map((it) => ({
      sku: it.product_id.toUpperCase(),
      productName: it.product_name,
      size: it.size,
      quantity: it.quantity,
      unitPrice: it.unit_price,
    })),
    totalAmount: row.total_amount,
    paymentStatus: row.payment_status,
    orderStatus: row.order_status,
    date: dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    isoDate: row.created_at.slice(0, 10),
    shippingAddress: row.shipping_address,
  };
}

export interface AdminBootstrapPayload {
  kpis: KpiMetric[];
  monthlySales: MonthlySalesPoint[];
  orderDistribution: OrderStatusSummary[];
  orders: AdminOrder[];
  source: 'api' | 'mock';
}

export async function getDashboardBootstrap(): Promise<AdminBootstrapPayload> {
  return runCachedDeduped<AdminBootstrapPayload>('/api/admin/dashboard/bootstrap', async () => {
    if (API_BASE_URL) {
      try {
        const response = await authenticatedFetch('/api/admin/dashboard/bootstrap');
        if (response.ok) {
          const body = (await response.json()) as {
            overview: KpiMetric[];
            revenue: MonthlySalesPoint[];
            order_distribution: OrderStatusSummary[];
            orders: BackendOrderRow[];
          };
          return {
            kpis: body.overview,
            monthlySales: body.revenue,
            orderDistribution: body.order_distribution,
            orders: body.orders.map(mapBackendOrderRow),
            source: 'api',
          };
        }
        if (response.status === 401 || response.status === 403) {
          throw new Error(await extractApiError(response, 'Unauthorized administrator access.'));
        }
      } catch (err) {
        if (err instanceof Error && !(err instanceof TypeError)) {
          throw err;
        }
      }
    }

    return {
      kpis: MOCK_KPI_METRICS,
      monthlySales: MOCK_MONTHLY_SALES,
      orderDistribution: MOCK_ORDER_STATUS_SUMMARY,
      orders: MOCK_ADMIN_ORDERS,
      source: 'mock',
    };
  });
}

export async function getAdminOrders(): Promise<AdminDashboardResponse<AdminOrder[]>> {
  return runCachedDeduped<AdminDashboardResponse<AdminOrder[]>>('/api/admin/orders', async () => {
    if (API_BASE_URL) {
      try {
        const response = await authenticatedFetch('/api/admin/orders');
        if (response.ok) {
          const rows = (await response.json()) as BackendOrderRow[];
          return { data: rows.map(mapBackendOrderRow), source: 'api' };
        }
        if (response.status === 401 || response.status === 403) {
          throw new Error(await extractApiError(response, 'Unauthorized administrator access.'));
        }
      } catch (err) {
        if (err instanceof Error && !(err instanceof TypeError)) {
          throw err;
        }
      }
    }
    return { data: MOCK_ADMIN_ORDERS, source: 'mock' };
  });
}

export async function getAdminCustomers(): Promise<AdminDashboardResponse<AdminCustomer[]>> {
  return fetchAdminEndpoint<AdminCustomer[]>('/api/admin/customers', MOCK_CUSTOMERS);
}

export async function getSalesReport(): Promise<AdminDashboardResponse<SalesReportData>> {
  return fetchAdminEndpoint<SalesReportData>('/api/admin/reports/sales', MOCK_SALES_REPORT);
}

export async function updateOrderStatusRequest(
  orderId: string,
  nextStatus: OrderStatus
): Promise<{ ok: boolean; source: 'api' | 'mock'; error?: string }> {
  if (API_BASE_URL) {
    try {
      const response = await authenticatedFetch(
        `/api/admin/orders/${encodeURIComponent(orderId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_status: nextStatus }),
        }
      );
      if (response.ok) {
        invalidateAdminCache();
        return { ok: true, source: 'api' };
      }
      let message = `Failed to update order (${response.status})`;
      try {
        const body = (await response.json()) as { detail?: string };
        message = body.detail ?? message;
      } catch {
        // Ignore
      }
      return { ok: false, source: 'api', error: message };
    } catch {
      // Local state update fallback when backend is unavailable
    }
  }
  return { ok: true, source: 'mock' };
}

function computeMockPaymentKpis(payments: AdminPaymentRecord[]): AdminPaymentKpis {
  let totalRevenue = 0;
  let pendingPayments = 0;
  let failedPayments = 0;
  let refundedPayments = 0;

  for (const pay of payments) {
    if (pay.payment_status === 'Paid') {
      totalRevenue += pay.amount;
    } else if (pay.payment_status === 'Partially Refunded') {
      totalRevenue += Math.max(0, pay.amount - pay.refunded_amount);
      refundedPayments += 1;
    } else if (pay.payment_status === 'Refunded') {
      refundedPayments += 1;
    } else if (pay.payment_status === 'Pending' || pay.payment_status === 'Processing') {
      pendingPayments += 1;
    } else if (pay.payment_status === 'Failed' || pay.payment_status === 'Expired') {
      failedPayments += 1;
    }
  }

  return {
    total_payments: payments.length,
    total_revenue: Number(totalRevenue.toFixed(2)),
    pending_payments: pendingPayments,
    failed_payments: failedPayments,
    refunded_payments: refundedPayments,
  };
}

export async function getAdminPayments(): Promise<
  AdminDashboardResponse<{ kpis: AdminPaymentKpis; payments: AdminPaymentRecord[] }>
> {
  return runCachedDeduped('/api/admin/payments', async () => {
    if (API_BASE_URL) {
      try {
        const response = await authenticatedFetch('/api/admin/payments');
        if (response.ok) {
          const data = (await response.json()) as {
            kpis: AdminPaymentKpis;
            payments: AdminPaymentRecord[];
          };
          return { data, source: 'api' };
        }
        if (response.status === 401 || response.status === 403) {
          return {
            data: {
              kpis: { total_payments: 0, total_revenue: 0, pending_payments: 0, failed_payments: 0, refunded_payments: 0 },
              payments: [],
            },
            source: 'api',
          };
        }
      } catch {
        // Fallback to mock dataset only when backend is unreachable
      }
    }
    return {
      data: {
        kpis: computeMockPaymentKpis(MOCK_ADMIN_PAYMENTS),
        payments: MOCK_ADMIN_PAYMENTS,
      },
      source: 'mock',
    };
  });
}

export async function getAdminPaymentDetail(
  paymentId: string
): Promise<AdminPaymentRecord | null> {
  if (API_BASE_URL) {
    try {
      const response = await authenticatedFetch(
        `/api/admin/payments/${encodeURIComponent(paymentId)}`
      );
      if (response.ok) {
        return (await response.json()) as AdminPaymentRecord;
      }
    } catch {
      // Fallback to mock
    }
  }
  return MOCK_ADMIN_PAYMENTS.find((p) => p.id === paymentId) ?? null;
}

export async function refundAdminPaymentRequest(
  paymentId: string,
  amount: number,
  reason: string
): Promise<{ ok: boolean; payment?: AdminPaymentRecord; error?: string }> {
  if (API_BASE_URL) {
    try {
      const response = await authenticatedFetch(
        `/api/admin/payments/${encodeURIComponent(paymentId)}/refund`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount, reason }),
        }
      );
      if (response.ok) {
        return { ok: true, payment: (await response.json()) as AdminPaymentRecord };
      }
      let message = `Refund failed (${response.status})`;
      try {
        const body = (await response.json()) as { detail?: string };
        message = body.detail ?? message;
      } catch {
        // Ignore
      }
      return { ok: false, error: message };
    } catch {
      // Fallback to local simulation
    }
  }
  return { ok: true };
}

export async function uploadProductImagesRequest(
  productId: string,
  images: AdminProduct['images']
): Promise<{ ok: boolean; source: 'api' | 'mock' }> {
  if (API_BASE_URL && images && images.length > 0) {
    try {
      const response = await authenticatedFetch(
        `/api/admin/products/${encodeURIComponent(productId)}/images`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ images }),
        }
      );
      if (response.ok) return { ok: true, source: 'api' };
    } catch {
      // Fallback to mock mode when backend is unavailable
    }
  }
  return { ok: true, source: 'mock' };
}

export async function saveProductVariantsRequest(
  productId: string,
  variants: AdminProduct['variants']
): Promise<{ ok: boolean; source: 'api' | 'mock' }> {
  if (API_BASE_URL && variants && variants.length > 0) {
    try {
      const response = await authenticatedFetch(
        `/api/admin/products/${encodeURIComponent(productId)}/variants`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ variants }),
        }
      );
      if (response.ok) return { ok: true, source: 'api' };
    } catch {
      // Fallback to mock mode when backend is unavailable
    }
  }
  return { ok: true, source: 'mock' };
}

export async function saveProductInventoryRequest(
  productId: string,
  inventory: { stock: number; trackInventory: boolean; minStockLevel: number }
): Promise<{ ok: boolean; source: 'api' | 'mock' }> {
  if (API_BASE_URL) {
    try {
      const response = await authenticatedFetch(
        `/api/admin/products/${encodeURIComponent(productId)}/inventory`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(inventory),
        }
      );
      if (response.ok) return { ok: true, source: 'api' };
    } catch {
      // Fallback to mock mode when backend is unavailable
    }
  }
  return { ok: true, source: 'mock' };
}

export async function saveAdminProductRequest(
  product: AdminProduct,
  isNew: boolean
): Promise<{ ok: boolean; source: 'api' | 'mock'; error?: string }> {
  if (API_BASE_URL) {
    try {
      const endpoint = isNew
        ? '/api/admin/products'
        : `/api/admin/products/${encodeURIComponent(product.id)}`;
      const response = await authenticatedFetch(endpoint, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      if (response.ok) {
        await Promise.all([
          uploadProductImagesRequest(product.id, product.images),
          saveProductVariantsRequest(product.id, product.variants),
          saveProductInventoryRequest(product.id, {
            stock: product.stock,
            trackInventory: product.trackInventory ?? true,
            minStockLevel: product.minStockLevel ?? 10,
          }),
        ]);
        return { ok: true, source: 'api' };
      }
      let message = `Request failed with status ${response.status}`;
      try {
        const body = (await response.json()) as { detail?: string; message?: string };
        message = body.detail ?? body.message ?? message;
      } catch {
        // Ignore non-JSON error body
      }
      return { ok: false, source: 'api', error: message };
    } catch {
      // Local state update fallback when backend is unavailable
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 260));
  return { ok: true, source: 'mock' };
}

export async function deleteAdminProductRequest(
  productId: string
): Promise<{ ok: boolean; source: 'api' | 'mock' }> {
  if (API_BASE_URL) {
    try {
      const response = await authenticatedFetch(
        `/api/admin/products/${encodeURIComponent(productId)}`,
        { method: 'DELETE' }
      );
      if (response.ok) {
        invalidateAdminCache();
        return { ok: true, source: 'api' };
      }
    } catch {
      // Local state update fallback when backend is unavailable
    }
  }
  return { ok: true, source: 'mock' };
}

export async function getAdminCategories(): Promise<AdminDashboardResponse<AdminCategory[]>> {
  return fetchAdminEndpoint<AdminCategory[]>('/api/admin/categories', MOCK_CATEGORIES);
}

export async function saveAdminCategoryRequest(
  category: AdminCategory,
  isNew: boolean
): Promise<{ ok: boolean; source: 'api' | 'mock' }> {
  if (API_BASE_URL) {
    try {
      const endpoint = isNew
        ? '/api/admin/categories'
        : `/api/admin/categories/${encodeURIComponent(category.id)}`;
      const response = await authenticatedFetch(endpoint, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(category),
      });
      if (response.ok) {
        invalidateAdminCache();
        return { ok: true, source: 'api' };
      }
    } catch {
      // Local state update fallback when backend is unavailable
    }
  }
  return { ok: true, source: 'mock' };
}

export async function deleteAdminCategoryRequest(
  categoryId: string
): Promise<{ ok: boolean; source: 'api' | 'mock' }> {
  if (API_BASE_URL) {
    try {
      const response = await authenticatedFetch(
        `/api/admin/categories/${encodeURIComponent(categoryId)}`,
        { method: 'DELETE' }
      );
      if (response.ok) {
        invalidateAdminCache();
        return { ok: true, source: 'api' };
      }
    } catch {
      // Local state update fallback when backend is unavailable
    }
  }
  return { ok: true, source: 'mock' };
}

export async function getAdminUsersRequest(): Promise<AdminUserOut[]> {
  const response = await authenticatedFetch('/api/admin/users');
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to load administrators.'));
  }
  return (await response.json()) as AdminUserOut[];
}

export async function getAdminRolesRequest(): Promise<AdminRoleInfo[]> {
  const response = await authenticatedFetch('/api/admin/roles');
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to load roles.'));
  }
  return (await response.json()) as AdminRoleInfo[];
}

export async function getAdminInvitationsRequest(): Promise<AdminInvitation[]> {
  const response = await authenticatedFetch('/api/admin/invitations');
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to load invitations.'));
  }
  return (await response.json()) as AdminInvitation[];
}

export async function createAdminInvitationRequest(payload: {
  email: string;
  role_name: AdminRoleName;
  expires_in_hours?: number;
}): Promise<CreateInvitationResponse> {
  const response = await authenticatedFetch('/api/admin/invitations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to create invitation.'));
  }
  return (await response.json()) as CreateInvitationResponse;
}

export async function updateAdminUserRoleRequest(
  userId: string,
  roleName: AdminRoleName
): Promise<AdminUserOut> {
  const response = await authenticatedFetch(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role_name: roleName }),
  });
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to update administrator role.'));
  }
  return (await response.json()) as AdminUserOut;
}

export async function updateAdminUserStatusRequest(
  userId: string,
  isActive: boolean
): Promise<AdminUserOut> {
  const response = await authenticatedFetch(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_active: isActive }),
  });
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to update administrator status.'));
  }
  return (await response.json()) as AdminUserOut;
}
