export type PaymentMethodType = 'aba_payway' | 'khqr' | 'cod';

export type PaymentStatus =
  | 'Pending'
  | 'Processing'
  | 'Paid'
  | 'Failed'
  | 'Expired'
  | 'Refunded'
  | 'Partially Refunded';

export type OrderStatus =
  | 'Pending Payment'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export interface PaymentMethodOption {
  id: PaymentMethodType;
  label: string;
  description: string;
  provider: string;
  enabled: boolean;
  sandbox_mode: boolean;
}

export interface CheckoutItemPayload {
  product_id: string;
  size: string;
  quantity: number;
}

export interface CheckoutPayload {
  full_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postal_code: string;
  country: string;
  payment_method: PaymentMethodType;
  promo_code?: string;
  items: CheckoutItemPayload[];
}

export interface OrderItemSummary {
  product_id: string;
  product_name: string;
  color_name: string;
  size: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  image_src: string;
}

export interface CheckoutOrderResponse {
  order_id: string;
  order_number: string;
  order_status: OrderStatus;
  payment_status: PaymentStatus;
  payment_reference: string;
  transaction_id: string;
  payment_method: PaymentMethodType;
  subtotal: number;
  shipping_fee: number;
  discount: number;
  total_amount: number;
  currency: string;
  items: OrderItemSummary[];
  created_at: string;
}

export interface InitializePaymentResponse {
  payment_reference: string;
  transaction_id: string;
  order_id: string;
  order_number: string;
  payment_provider: string;
  payment_method: PaymentMethodType;
  payment_status: PaymentStatus;
  amount: number;
  currency: string;
  checkout_url: string | null;
  qr_payload: string | null;
  sandbox_mode: boolean;
  expires_at: string | null;
}

export interface PaymentStatusResponse {
  payment_id: string;
  payment_reference: string;
  transaction_id: string;
  order_id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  payment_provider: string;
  payment_method: PaymentMethodType;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  amount: number;
  refunded_amount: number;
  currency: string;
  failure_reason: string | null;
  checkout_url: string | null;
  qr_payload: string | null;
  paid_at: string | null;
  expires_at: string | null;
  created_at: string;
  items: OrderItemSummary[];
  sandbox_mode: boolean;
}
