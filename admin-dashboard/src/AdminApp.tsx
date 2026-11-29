import { useCallback, useEffect, useState } from 'react';
import type { ProductSubRoute } from './App';
import { AdminLayout } from './components/AdminLayout';
import { OrderDetailModal } from './components/OrderDetailModal';
import { useAuth } from './context/AuthContext';
import { MOCK_NOTIFICATIONS } from './data/mockAdminData';
import { CustomersManagementPage } from './pages/CustomersManagementPage';
import { CategoriesManagementPage } from './pages/CategoriesManagementPage';
import { DashboardOverviewPage } from './pages/DashboardOverviewPage';
import { OrdersManagementPage } from './pages/OrdersManagementPage';
import { PaymentsManagementPage } from './pages/PaymentsManagementPage';
import { ProductsManagementPage } from './pages/ProductsManagementPage';
import { ReportsAnalyticsPage } from './pages/ReportsAnalyticsPage';
import { SecondaryAdminPages } from './pages/SecondaryAdminPages';
import { TeamManagementPage } from './pages/TeamManagementPage';
import { NewProduct } from './pages/admin/products/NewProduct';
import {
  deleteAdminCategoryRequest,
  deleteAdminProductRequest,
  getAdminCategories,
  getAdminCustomers,
  getAdminPayments,
  getAdminProducts,
  getDashboardBootstrap,
  getSalesReport,
  invalidateAdminCache,
  refundAdminPaymentRequest,
  saveAdminCategoryRequest,
  saveAdminProductRequest,
  updateOrderStatusRequest,
} from './services/adminApi';
import type {
  AdminCategory,
  AdminCustomer,
  AdminNotification,
  AdminOrder,
  AdminPaymentKpis,
  AdminPaymentRecord,
  AdminProduct,
  AdminRouteSection,
  KpiMetric,
  MonthlySalesPoint,
  OrderStatus,
  OrderStatusSummary,
  SalesReportData,
} from './types/admin';

interface AdminAppProps {
  activeSection: AdminRouteSection;
  productSubRoute: ProductSubRoute;
  onNavigateSection: (section: AdminRouteSection) => void;
  onNavigateProductSubRoute: (subRoute: ProductSubRoute) => void;
  onExitToStorefront: () => void;
}

export function AdminApp({
  activeSection,
  productSubRoute,
  onNavigateSection,
  onNavigateProductSubRoute,
  onExitToStorefront,
}: AdminAppProps) {
  const [globalSearch, setGlobalSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [kpis, setKpis] = useState<KpiMetric[]>([]);
  const [monthlySales, setMonthlySales] = useState<MonthlySalesPoint[]>([]);
  const [orderDistribution, setOrderDistribution] = useState<OrderStatusSummary[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [payments, setPayments] = useState<AdminPaymentRecord[]>([]);
  const [paymentKpis, setPaymentKpis] = useState<AdminPaymentKpis>({
    total_payments: 0,
    total_revenue: 0,
    pending_payments: 0,
    failed_payments: 0,
    refunded_payments: 0,
  });
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [reportData, setReportData] = useState<SalesReportData | null>(null);

  const [notifications, setNotifications] = useState<AdminNotification[]>(MOCK_NOTIFICATIONS);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [orderFilterPreset, setOrderFilterPreset] = useState<OrderStatus | 'All'>('All');
  const [productToast, setProductToast] = useState<string | null>(null);
  const [orderActionError, setOrderActionError] = useState<string | null>(null);
  const [productsLoading, setProductsLoading] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [paymentsLoaded, setPaymentsLoaded] = useState(false);
  const [customersLoaded, setCustomersLoaded] = useState(false);
  const [reportsLoaded, setReportsLoaded] = useState(false);
  const { hasPermission } = useAuth();

  const canReadReports = hasPermission('reports:view');
  const canReadPayments = hasPermission('payments:read');

  const loadAllAdminData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const boot = await getDashboardBootstrap();
      setKpis(boot.kpis);
      setMonthlySales(boot.monthlySales);
      setOrderDistribution(boot.orderDistribution);
      setOrders(boot.orders);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load admin dashboard metrics. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  // Lazy-load secondary modules only when visited (eliminates post-login waterfall)
  useEffect(() => {
    if (activeSection === 'products' && !productsLoaded) {
      setProductsLoading(true);
      void getAdminProducts()
        .then((res) => {
          setProducts(res.data);
          setProductsLoaded(true);
        })
        .catch(() => {})
        .finally(() => setProductsLoading(false));
    } else if (activeSection === 'categories') {
      if (!categoriesLoaded) {
        setCategoriesLoading(true);
        void getAdminCategories()
          .then((res) => {
            setCategories(res.data);
            setCategoriesLoaded(true);
          })
          .catch(() => {})
          .finally(() => setCategoriesLoading(false));
      }
      if (!productsLoaded) {
        void getAdminProducts()
          .then((res) => {
            setProducts(res.data);
            setProductsLoaded(true);
          })
          .catch(() => {});
      }
    } else if (activeSection === 'payments' && canReadPayments && !paymentsLoaded) {
      setPaymentsLoading(true);
      void getAdminPayments()
        .then((res) => {
          setPayments(res.data.payments);
          setPaymentKpis(res.data.kpis);
          setPaymentsLoaded(true);
        })
        .catch(() => {})
        .finally(() => setPaymentsLoading(false));
    } else if (activeSection === 'customers' && !customersLoaded) {
      setCustomersLoading(true);
      void getAdminCustomers()
        .then((res) => {
          setCustomers(res.data);
          setCustomersLoaded(true);
        })
        .catch(() => {})
        .finally(() => setCustomersLoading(false));
    } else if (
      (activeSection === 'reports' || activeSection === 'analytics') &&
      canReadReports &&
      !reportsLoaded
    ) {
      setReportsLoading(true);
      void getSalesReport()
        .then((res) => {
          setReportData(res.data);
          setReportsLoaded(true);
        })
        .catch(() => {})
        .finally(() => setReportsLoading(false));
    }
  }, [
    activeSection,
    canReadPayments,
    canReadReports,
    categoriesLoaded,
    customersLoaded,
    paymentsLoaded,
    productsLoaded,
    reportsLoaded,
  ]);

  const handleSaveProduct = async (
    product: AdminProduct,
    isNew: boolean
  ): Promise<{ ok: boolean; error?: string }> => {
    const result = await saveAdminProductRequest(product, isNew);
    if (!result.ok) {
      return { ok: false, error: result.error ?? 'Failed to save product.' };
    }
    setProducts((prev) =>
      isNew ? [product, ...prev] : prev.map((item) => (item.id === product.id ? product : item))
    );
    return { ok: true };
  };

  const handleDeleteProduct = async (productId: string) => {
    await deleteAdminProductRequest(productId);
    setProducts((prev) => prev.filter((item) => item.id !== productId));
  };

  const handleSaveCategory = async (category: AdminCategory, isNew: boolean) => {
    await saveAdminCategoryRequest(category, isNew);
    setCategories((prev) =>
      isNew ? [category, ...prev] : prev.map((item) => (item.id === category.id ? category : item))
    );
  };

  const handleDeleteCategory = async (categoryId: string) => {
    await deleteAdminCategoryRequest(categoryId);
    setCategories((prev) => prev.filter((item) => item.id !== categoryId));
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    setOrderActionError(null);
    const res = await updateOrderStatusRequest(orderId, nextStatus);
    if (!res.ok) {
      setOrderActionError(res.error ?? 'Order status transition blocked.');
      return;
    }
    setOrders((prev) =>
      prev.map((item) => (item.id === orderId ? { ...item, orderStatus: nextStatus } : item))
    );
    setSelectedOrder((prev) =>
      prev && prev.id === orderId ? { ...prev, orderStatus: nextStatus } : prev
    );
  };

  const handleRefundPayment = async (
    paymentId: string,
    amount: number,
    reason: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await refundAdminPaymentRequest(paymentId, amount, reason);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    invalidateAdminCache('/api/admin/payments');
    const refreshed = await getAdminPayments();
    if (refreshed.source === 'api') {
      setPayments(refreshed.data.payments);
      setPaymentKpis(refreshed.data.kpis);
    } else {
      setPayments((prev) =>
        prev.map((pay) => {
          if (pay.id !== paymentId) return pay;
          const totalRefunded = Number((pay.refunded_amount + amount).toFixed(2));
          const nextStatus = totalRefunded >= pay.amount ? 'Refunded' : 'Partially Refunded';
          return {
            ...pay,
            refunded_amount: totalRefunded,
            payment_status: nextStatus,
          };
        })
      );
      setPaymentKpis((prev) => ({
        ...prev,
        total_revenue: Math.max(0, Number((prev.total_revenue - amount).toFixed(2))),
        refunded_payments: prev.refunded_payments + 1,
      }));
    }
    return { ok: true };
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  };

  const handleSelectNotification = (notif: AdminNotification) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item))
    );
    onNavigateSection(notif.targetSection);
  };

  const editingProduct =
    productSubRoute.mode === 'edit'
      ? products.find((p) => p.id === productSubRoute.productId) ?? null
      : null;

  return (
    <AdminLayout
      activeSection={activeSection}
      onNavigateSection={(section) => {
        if (section !== 'orders') setOrderFilterPreset('All');
        onNavigateSection(section);
      }}
      onExitToStorefront={onExitToStorefront}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      products={products}
      orders={orders}
      customers={customers}
      notifications={notifications}
      onMarkAllNotificationsRead={handleMarkAllRead}
      onSelectNotification={handleSelectNotification}
    >
      {loadError ? (
        <div className="rounded-xl border border-[#E66B6B]/40 bg-white p-8 text-center">
          <p className="text-[14px] font-semibold text-[#171717]">{loadError}</p>
          <button
            type="button"
            onClick={loadAllAdminData}
            className="mt-4 h-9 rounded-lg bg-[#2799E8] px-4 text-[13px] font-medium text-white hover:bg-[#1E87D1]"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {activeSection === 'dashboard' && (
            <DashboardOverviewPage
              kpis={kpis}
              monthlySales={monthlySales}
              orderDistribution={orderDistribution}
              orders={orders}
              isLoading={isLoading}
              globalSearch={globalSearch}
              onViewOrder={setSelectedOrder}
              onFilterOrdersByStatus={(status) => {
                setOrderFilterPreset(status);
                onNavigateSection('orders');
              }}
            />
          )}

          {activeSection === 'products' && productSubRoute.mode === 'list' && (
            <ProductsManagementPage
              products={products}
              externalSearch={globalSearch}
              isLoading={productsLoading}
              toastMessage={productToast}
              onDismissToast={() => setProductToast(null)}
              onAddProduct={() => onNavigateProductSubRoute({ mode: 'new' })}
              onEditProduct={(product) =>
                onNavigateProductSubRoute({ mode: 'edit', productId: product.id })
              }
              onDeleteProduct={(id, name) => {
                void handleDeleteProduct(id);
                setProductToast(`"${name}" removed from catalog.`);
              }}
            />
          )}

          {activeSection === 'products' &&
            (productSubRoute.mode === 'new' || productSubRoute.mode === 'edit') && (
              <NewProduct
                key={
                  productSubRoute.mode === 'edit'
                    ? `edit-${productSubRoute.productId}`
                    : 'new-product'
                }
                editingProduct={editingProduct}
                existingProducts={products}
                onNavigateDashboard={() => onNavigateSection('dashboard')}
                onBackToProducts={(toast) => {
                  if (toast) setProductToast(toast);
                  onNavigateProductSubRoute({ mode: 'list' });
                }}
                onSaveProduct={handleSaveProduct}
              />
            )}

          {activeSection === 'categories' && (
            <CategoriesManagementPage
              categories={categories}
              products={products}
              externalSearch={globalSearch}
              isLoading={categoriesLoading}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onViewCategoryProducts={() => onNavigateSection('products')}
            />
          )}

          {activeSection === 'orders' && (
            <div className="space-y-4">
              {orderActionError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#E66B6B]/40 bg-white px-4 py-3 text-[13px] font-medium text-[#C24141]"
                >
                  {orderActionError}
                </div>
              )}
              <OrdersManagementPage
                orders={orders}
                externalSearch={globalSearch}
                initialStatusFilter={orderFilterPreset}
                isLoading={isLoading}
                onViewOrder={setSelectedOrder}
                onUpdateOrderStatus={handleUpdateOrderStatus}
              />
            </div>
          )}

          {activeSection === 'payments' &&
            (canReadPayments ? (
              <PaymentsManagementPage
                kpis={paymentKpis}
                payments={payments}
                externalSearch={globalSearch}
                isLoading={paymentsLoading}
                onViewOrderById={(orderId) => {
                  const found = orders.find((o) => o.id === orderId);
                  if (found) {
                    setSelectedOrder(found);
                  } else {
                    onNavigateSection('orders');
                  }
                }}
                onRefundPayment={handleRefundPayment}
              />
            ) : (
              <div className="rounded-xl border border-[#E0E0E0] bg-white p-8 text-center">
                <p className="text-[15px] font-semibold text-[#171717]">Access Restricted</p>
                <p className="mt-1 text-[13px] text-[#888888]">
                  Your role does not have permission to view payment transactions.
                </p>
              </div>
            ))}

          {activeSection === 'users' &&
            (hasPermission('users:manage') ? (
              <TeamManagementPage />
            ) : (
              <div className="rounded-xl border border-[#E0E0E0] bg-white p-8 text-center">
                <p className="text-[15px] font-semibold text-[#171717]">Super Admin Required</p>
                <p className="mt-1 text-[13px] text-[#888888]">
                  Only Super Administrators can manage users, invitations, and RBAC roles.
                </p>
              </div>
            ))}

          {activeSection === 'customers' && (
            <CustomersManagementPage
              customers={customers}
              orders={orders}
              externalSearch={globalSearch}
              isLoading={customersLoading}
              onViewOrder={setSelectedOrder}
            />
          )}

          {(activeSection === 'reports' || activeSection === 'analytics') &&
            (canReadReports ? (
              <ReportsAnalyticsPage
                mode={activeSection}
                monthlySales={monthlySales}
                reportData={reportData}
                isLoading={reportsLoading}
              />
            ) : (
              <div className="rounded-xl border border-[#E0E0E0] bg-white p-8 text-center">
                <p className="text-[15px] font-semibold text-[#171717]">Access Restricted</p>
                <p className="mt-1 text-[13px] text-[#888888]">
                  Your role does not have permission to view financial reports or analytics.
                </p>
              </div>
            ))}

          {(activeSection === 'email' ||
            activeSection === 'account' ||
            activeSection === 'settings' ||
            activeSection === 'security' ||
            activeSection === 'help') && <SecondaryAdminPages section={activeSection} />}
        </>
      )}

      <OrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onUpdateStatus={handleUpdateOrderStatus}
      />
    </AdminLayout>
  );
}
