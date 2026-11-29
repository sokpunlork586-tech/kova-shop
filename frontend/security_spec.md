# KOVA Firestore Security Specification (Phase 0: Payload-First TDD)

## 1. Data Invariants & Master Sources of Truth

1. **User Profile Ownership (`/users/{userId}`)**:
   - Only a verified authenticated user (`request.auth != null && request.auth.token.email_verified == true`) whose `request.auth.uid == userId` may `get`, `create`, or `update` their own profile.
   - `list` and `delete` on `/users` are strictly denied to prevent PII enumeration.
   - `uid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.

2. **Shopping Cart Subcollection (`/users/{userId}/cartItems/{itemId}`)**:
   - Master Gate: Every single-document operation (`get`, `create`, `update`, `delete`) verifies `exists(/databases/$(database)/documents/users/$(userId))` and `isOwner(userId)`.
   - `list` queries enforce `resource.data.userId == request.auth.uid && userId == request.auth.uid` directly without `get()`/`exists()` calls.
   - Quantities are strictly bounded (`1 <= quantity <= 20`) and prices strictly bounded (`price > 0 && price <= 10000`).
   - Only `quantity` and `updatedAt` may change during an update.

3. **Orders (`/orders/{orderId}`) & Atomic Line Items (`/orders/{orderId}/items/{itemId}`)**:
   - Orders contain PII (`email`, `fullName`, `address`, `city`, `postalCode`) and are readable/listable ONLY by `resource.data.userId == request.auth.uid`.
   - Orders can only be created with `status == 'confirmed'` and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
   - Orders support one explicit update action (`cancel`): transitioning `status` from `'confirmed'` to `'cancelled'` with `affectedKeys().hasOnly(['status', 'updatedAt'])`. Once `status == 'cancelled'` (terminal state), no further updates are permitted.
   - Line items in `/orders/{orderId}/items/{itemId}` enforce the Atomicity Guarantee (`getAfter(/databases/$(database)/documents/orders/$(orderId)).data.userId == request.auth.uid`) on `create`, Master Gate (`get(...)`) on `get`, and `resource.data.userId == request.auth.uid` on `list`. Line items are immutable (`allow update, delete: if false;`).

4. **Contact Messages (`/contactMessages/{messageId}`)**:
   - Support tickets contain PII (`name`, `email`) and are create-only + owner-read/list only (`resource.data.userId == request.auth.uid`).
   - `message` is capped at 2000 characters to prevent Denial of Wallet attacks.

---

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Order Create**: User A (`uid: "user_a"`) attempts to create `/orders/ord_1` with `userId: "user_b"`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/user_a`.
3. **PII Cross-User Read**: User B attempts `get` on `/users/user_a` or `/orders/ord_owned_by_a`.
4. **Blanket User List Enumeration**: User A attempts `list` on `/users`.
5. **Shadow / Ghost Field Injection**: User A attempts to create `/users/user_a` including an undeclared field `isAdmin: true` or `role: "superadmin"`.
6. **Orphaned Cart Item Write**: User A attempts to create `/users/user_a/cartItems/item_1` before `/users/user_a` profile exists (violates Master Gate).
7. **ID Poisoning Attack**: User A attempts to create `/orders/${"a".repeat(200)}` or `/orders/bad$id!@#`.
8. **Value Poisoning on Update**: User A attempts to update `/users/user_a/cartItems/item_1` with `quantity: 99999` or `quantity: "two"` or attempts to tamper with `price: 0.01`.
9. **Immutable Field Tampering**: User A attempts to update `/users/user_a` modifying `createdAt` or `uid`.
10. **Terminal State Resurrection**: User A attempts to update `/orders/ord_1` from `status: "cancelled"` back to `status: "confirmed"`.
11. **Client Timestamp Forgery**: User A attempts to create `/orders/ord_1` with a backdated `createdAt` not equal to `request.time`.
12. **Orphaned Order Line Item**: User A attempts to create `/orders/nonexistent_order/items/line_1` without creating the parent order in the same atomic batch (violates `getAfter` Atomicity Guarantee).
