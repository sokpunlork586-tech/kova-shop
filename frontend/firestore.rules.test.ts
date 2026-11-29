/**
 * Firestore Security Rules TDD Matrix (Phase 0 - Dirty Dozen Adversarial Payloads)
 *
 * Designed for execution against the Firebase Emulator Suite (`@firebase/rules-unit-testing`).
 * Verifies every invariant defined in `security_spec.md` returns PERMISSION_DENIED on violation.
 */

export interface RulesTestCase {
  id: number;
  name: string;
  pillar: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TEST_CASES: RulesTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Order Create',
    pillar: 'Validation Blueprints / Identity Integrity',
    path: '/orders/order_001',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      userId: 'user_b',
      orderNumber: 'KV-123456',
      status: 'confirmed',
      email: 'spoof@example.com',
      fullName: 'Spoof User',
      address: '1 Main St',
      city: 'NY',
      postalCode: '10001',
      country: 'United States',
      itemCount: 1,
      subtotal: 30,
      shipping: 8,
      total: 38,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write Attempt',
    pillar: 'Verified Users Mandate',
    path: '/users/user_a',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: false },
    payload: {
      uid: 'user_a',
      displayName: 'Unverified Shopper',
      email: 'unverified@example.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-User PII Read Attempt',
    pillar: 'PII Isolation',
    path: '/users/user_a',
    operation: 'get',
    auth: { uid: 'user_b', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Blanket User Collection Enumeration',
    pillar: 'PII Isolation & Query Enforcer',
    path: '/users',
    operation: 'list',
    auth: { uid: 'user_a', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow / Ghost Field Injection (isAdmin)',
    pillar: 'Strict Keys (hasOnly)',
    path: '/users/user_a',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      uid: 'user_a',
      displayName: 'Shopper',
      email: 'shopper@example.com',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphaned Cart Item Write Without Parent Profile',
    pillar: 'Master Gate (exists)',
    path: '/users/user_without_profile/cartItems/item_1',
    operation: 'create',
    auth: { uid: 'user_without_profile', email_verified: true },
    payload: {
      userId: 'user_without_profile',
      productId: 'men-tee-port',
      slug: 'mens-essential-tee-port',
      name: "Men's Essential Tee",
      category: 'Men',
      colorName: 'Port',
      colorHex: '#6E2E35',
      size: 'M',
      price: 30,
      quantity: 1,
      imageSrc: '/src/assets/images/mens_tee_port.jpg',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID Poisoning Attack (Oversized / Invalid Characters)',
    pillar: 'Path Variable Hardening (isValidId)',
    path: `/orders/${'x'.repeat(160)}`,
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { userId: 'user_a' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Value & Price Poisoning on Cart Item Update',
    pillar: 'Action-Based Update & Validation Blueprint',
    path: '/users/user_a/cartItems/item_1',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { quantity: 999, price: 0.01 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable Field Tampering (createdAt)',
    pillar: 'Immortal Field Rule',
    path: '/users/user_a',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { displayName: 'Renamed', createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal State Resurrection on Cancelled Order',
    pillar: 'Terminal State Locking',
    path: '/orders/order_cancelled',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { status: 'confirmed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client Timestamp Forgery on Order Create',
    pillar: 'Temporal Integrity (request.time)',
    path: '/orders/order_002',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      userId: 'user_a',
      orderNumber: 'KV-654321',
      status: 'confirmed',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned Order Line Item Outside Atomic Batch',
    pillar: 'Atomicity Guarantee (existsAfter / getAfter)',
    path: '/orders/nonexistent_order/items/line_01',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      orderId: 'nonexistent_order',
      userId: 'user_a',
      productId: 'men-tee-port',
      slug: 'mens-essential-tee-port',
      name: "Men's Essential Tee",
      colorName: 'Port',
      size: 'M',
      unitPrice: 30,
      quantity: 1,
    },
    expected: 'PERMISSION_DENIED',
  },
];
