export type Category = 'Men' | 'Women' | 'Objects';

export type AdminRouteSection =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'orders'
  | 'payments'
  | 'customers'
  | 'users'
  | 'email'
  | 'reports'
  | 'analytics'
  | 'account'
  | 'settings'
  | 'security'
  | 'help';

export type AdminRoleName = 'SUPER_ADMIN' | 'ADMIN' | 'STAFF';

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: AdminRoleName;
  role_id: string;
  permissions: string[];
  is_active: boolean;
  is_verified: boolean;
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
}

export type AdminUserOut = AuthUser;

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  csrf_token: string;
  user: AuthUser;
}

export interface AdminRoleInfo {
  id: string;
  name: AdminRoleName;
  description: string;
  permissions: string[];
}

export interface AdminInvitation {
  id: string;
  email: string;
  role_name: AdminRoleName;
  role_id: string;
  expires_at: string;
  used_at?: string | null;
  created_by?: string | null;
  created_at: string;
  status: 'Pending' | 'Used' | 'Expired';
}

export interface CreateInvitationResponse extends AdminInvitation {
  invitation_code: string;
}

export interface AuthSessionItem {
  id: string;
  user_agent: string;
  ip_address: string;
  remember_me: boolean;
  is_current: boolean;
  created_at: string;
  last_used_at: string;
  expires_at: string;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: 'Active' | 'Hidden';
  imageSrc: string;
  updatedAt: string;
}

export interface KpiMetric {
  id: 'total_sales' | 'total_orders' | 'total_customers' | 'average_order_value';
  label: string;
  value: number;
  formattedValue: string;
  changePercent: number;
  comparisonLabel: string;
  description: string;
}

export interface MonthlySalesPoint {
  month: string;
  shortMonth: string;
  monthIndex: number;
  revenue: number;
  orders: number;
  target: number;
}

export type OrderStatus =
  | 'Pending Payment'
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled'
  | 'Returned';

export type PaymentStatus =
  | 'Pending'
  | 'Processing'
  | 'Paid'
  | 'Failed'
  | 'Expired'
  | 'Refunded'
  | 'Partially Refunded';

export interface AdminPaymentEvent {
  id: string;
  event_type: string;
  provider_event_id: string;
  event_payload: string;
  processed_at: string;
}

export interface AdminPaymentRecord {
  id: string;
  order_id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  payment_reference: string;
  transaction_id: string;
  payment_provider: string;
  payment_method: string;
  amount: number;
  refunded_amount: number;
  currency: string;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  failure_reason?: string | null;
  paid_at?: string | null;
  created_at: string;
  events?: AdminPaymentEvent[];
}

export interface AdminPaymentKpis {
  total_payments: number;
  total_revenue: number;
  pending_payments: number;
  failed_payments: number;
  refunded_payments: number;
}

export interface OrderStatusSummary {
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  count: number;
  color: string;
}

export type ProductPublicationStatus = 'Active' | 'Draft' | 'Archived';

export type ProductVisibility = 'Online Store' | 'Storefront & POS' | 'Hidden';

export type VariantSize = 'S' | 'M' | 'L' | 'XL' | 'XXL';

export interface ProductVariant {
  id: string;
  color: string;
  size: VariantSize;
  sku: string;
  stock: number;
  price?: number;
}

export interface ProductImageItem {
  id: string;
  url: string;
  name: string;
  isPrimary: boolean;
}

export interface AdminProduct {
  id: string;
  sku: string;
  name: string;
  description?: string;
  category: Category;
  subcategory: string;
  colorName: string;
  price: number;
  costPrice?: number;
  compareAtPrice?: number;
  stock: number;
  trackInventory?: boolean;
  minStockLevel?: number;
  lowStockWarning?: boolean;
  publicationStatus?: ProductPublicationStatus;
  visibility?: ProductVisibility;
  publishDate?: string;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
  imageSrc: string;
  images?: ProductImageItem[];
  variants?: ProductVariant[];
  updatedAt: string;
}

export interface AdminOrderLineItem {
  sku: string;
  productName: string;
  size: string;
  quantity: number;
  unitPrice: number;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerAvatar: string;
  productSummary: string;
  items: AdminOrderLineItem[];
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  date: string;
  isoDate: string;
  shippingAddress: string;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  location: string;
  totalOrders: number;
  totalSpending: number;
  registeredAt: string;
  lastOrderAt: string;
  segment: 'VIP' | 'Returning' | 'New';
}

export interface DailyOrderPoint {
  day: string;
  orders: number;
  revenue: number;
}

export interface BestSellingProductPoint {
  sku: string;
  name: string;
  category: Category;
  unitsSold: number;
  revenue: number;
}

export interface CustomerGrowthPoint {
  month: string;
  newCustomers: number;
  totalCustomers: number;
}

export interface SalesReportData {
  totalRevenue: number;
  totalOrders: number;
  conversionRate: number;
  returningCustomerRate: number;
  dailyOrders: DailyOrderPoint[];
  bestSellingProducts: BestSellingProductPoint[];
  customerGrowth: CustomerGrowthPoint[];
}

export interface AdminNotification {
  id: string;
  title: string;
  message: string;
  timeAgo: string;
  read: boolean;
  targetSection: AdminRouteSection;
  tone: 'info' | 'warning' | 'success';
}

export interface AdminEmailLog {
  id: string;
  recipient: string;
  subject: string;
  type: 'Order Confirmation' | 'Shipping Update' | 'Campaign' | 'Support Reply';
  status: 'Sent' | 'Scheduled' | 'Draft';
  sentAt: string;
}

export interface AdminDashboardResponse<T> {
  data: T;
  source: 'api' | 'mock';
}
