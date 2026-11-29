import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
  type Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { PRODUCTS } from '../data/products';
import {
  db,
  handleFirestoreError,
  OperationType,
  roundCurrency,
  sanitizeId,
  sanitizeText,
  SCHEMA_LIMITS,
} from '../firebase';
import type { CreateOrderPayload, ContactPayload } from './api';
import type { CartItem, Category, OrderReceipt, ProductSize, StoredOrderSummary } from '../types/product';

function toIsoDate(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function buildCartItemKey(productId: string, size: ProductSize): string {
  const safeSize = size.replace(/\s+/g, '_').toLowerCase();
  return sanitizeId(`${productId}__${safeSize}`);
}

export function subscribeToUserCart(
  userId: string,
  onItems: (items: CartItem[]) => void
): Unsubscribe {
  const path = `users/${userId}/cartItems`;
  const q = query(collection(db, 'users', userId, 'cartItems'), where('userId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const nextItems: CartItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const catalogProduct = PRODUCTS.find((p) => p.id === data.productId);
        nextItems.push({
          key: docSnap.id,
          productId: String(data.productId),
          slug: String(data.slug),
          name: String(data.name),
          category: (data.category as Category) ?? 'Men',
          colorName: String(data.colorName),
          colorHex: String(data.colorHex),
          size: (data.size as ProductSize) ?? 'M',
          price: Number(data.price),
          originalPrice: catalogProduct?.salePrice ? catalogProduct.price : undefined,
          quantity: Number(data.quantity),
          imageSrc: String(data.imageSrc),
          dyeSpec: catalogProduct?.dyeSpec,
        });
      });
      nextItems.sort((a, b) => a.name.localeCompare(b.name));
      onItems(nextItems);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function upsertCartItemInFirestore(userId: string, item: CartItem): Promise<void> {
  const docId = sanitizeId(item.key);
  const path = `users/${userId}/cartItems/${docId}`;
  const ref = doc(db, 'users', userId, 'cartItems', docId);

  let existingQty: number | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      existingQty = Number(snap.data().quantity ?? 0);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingQty !== null) {
    const mergedQty = Math.max(1, Math.min(SCHEMA_LIMITS.maxItemQuantity, existingQty + item.quantity));
    try {
      await updateDoc(ref, {
        quantity: mergedQty,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  const safeColorHex = SCHEMA_LIMITS.colorHexPattern.test(item.colorHex)
    ? item.colorHex
    : '#202020';

  try {
    await setDoc(ref, {
      userId,
      productId: sanitizeId(item.productId, SCHEMA_LIMITS.productIdMaxLength),
      slug: sanitizeId(item.slug, SCHEMA_LIMITS.slugMaxLength),
      name: sanitizeText(item.name, SCHEMA_LIMITS.nameMaxLength),
      category: item.category,
      colorName: sanitizeText(item.colorName, SCHEMA_LIMITS.colorNameMaxLength),
      colorHex: safeColorHex,
      size: item.size,
      price: roundCurrency(Math.max(0.01, Math.min(10000, item.price))),
      quantity: Math.max(1, Math.min(SCHEMA_LIMITS.maxItemQuantity, Math.round(item.quantity))),
      imageSrc: sanitizeText(item.imageSrc, SCHEMA_LIMITS.imageSrcMaxLength),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCartItemQuantityInFirestore(
  userId: string,
  key: string,
  quantity: number
): Promise<void> {
  const docId = sanitizeId(key);
  const path = `users/${userId}/cartItems/${docId}`;
  const ref = doc(db, 'users', userId, 'cartItems', docId);

  if (quantity <= 0) {
    try {
      await deleteDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    return;
  }

  const safeQty = Math.max(1, Math.min(SCHEMA_LIMITS.maxItemQuantity, Math.round(quantity)));
  try {
    await updateDoc(ref, {
      quantity: safeQty,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCartItemInFirestore(userId: string, key: string): Promise<void> {
  const docId = sanitizeId(key);
  const path = `users/${userId}/cartItems/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'cartItems', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearUserCartInFirestore(userId: string): Promise<void> {
  const path = `users/${userId}/cartItems`;
  const q = query(collection(db, 'users', userId, 'cartItems'), where('userId', '==', userId));

  let snap;
  try {
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  if (snap.empty) return;

  const batch = writeBatch(db);
  snap.forEach((docSnap) => {
    batch.delete(docSnap.ref);
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function mergeLocalCartIntoFirestore(
  userId: string,
  localItems: CartItem[]
): Promise<void> {
  for (const item of localItems) {
    await upsertCartItemInFirestore(userId, item);
  }
}

export async function createOrderInFirestore(
  userId: string,
  payload: CreateOrderPayload
): Promise<OrderReceipt> {
  const randomCode = Math.floor(100000 + Math.random() * 900000);
  const orderNumber = `KV-${randomCode}`;
  const orderId = sanitizeId(`ord_${Date.now()}_${randomCode}`);
  const orderPath = `orders/${orderId}`;

  const itemCount = Math.min(
    100,
    Math.max(1, payload.items.reduce((sum, item) => sum + Math.round(item.quantity), 0))
  );
  const subtotal = roundCurrency(Math.max(0, payload.subtotal));
  const shipping = roundCurrency(Math.max(0, payload.shipping));
  const total = roundCurrency(Math.max(subtotal, payload.total));

  const batch = writeBatch(db);
  const orderRef = doc(db, 'orders', orderId);

  batch.set(orderRef, {
    userId,
    orderNumber,
    status: 'confirmed',
    email: sanitizeText(payload.email, SCHEMA_LIMITS.emailMaxLength),
    fullName: sanitizeText(payload.fullName, SCHEMA_LIMITS.fullNameMaxLength),
    address: sanitizeText(payload.address, SCHEMA_LIMITS.addressMaxLength),
    city: sanitizeText(payload.city, SCHEMA_LIMITS.cityMaxLength),
    postalCode: sanitizeText(payload.postalCode, SCHEMA_LIMITS.postalCodeMaxLength),
    country: sanitizeText(payload.country, SCHEMA_LIMITS.countryMaxLength),
    itemCount,
    subtotal,
    shipping,
    total,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Atomic line items created in the same writeBatch (satisfies existsAfter / getAfter rules)
  payload.items.forEach((item, index) => {
    const lineId = sanitizeId(`item_${index}_${item.productId}`);
    const lineRef = doc(db, 'orders', orderId, 'items', lineId);
    batch.set(lineRef, {
      orderId,
      userId,
      productId: sanitizeId(item.productId, SCHEMA_LIMITS.productIdMaxLength),
      slug: sanitizeId(item.slug, SCHEMA_LIMITS.slugMaxLength),
      name: sanitizeText(item.name, SCHEMA_LIMITS.nameMaxLength),
      colorName: sanitizeText(item.colorName, SCHEMA_LIMITS.colorNameMaxLength),
      size: item.size,
      unitPrice: roundCurrency(Math.max(0.01, Math.min(10000, item.price))),
      quantity: Math.max(1, Math.min(SCHEMA_LIMITS.maxItemQuantity, Math.round(item.quantity))),
      createdAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }

  return {
    id: orderId,
    orderNumber,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
    ...payload,
    subtotal,
    shipping,
    total,
  };
}

export function subscribeToUserOrders(
  userId: string,
  onOrders: (orders: StoredOrderSummary[]) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, 'orders'), where('userId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: StoredOrderSummary[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          orderNumber: String(d.orderNumber),
          status: (d.status === 'cancelled' ? 'cancelled' : 'confirmed'),
          itemCount: Number(d.itemCount ?? 0),
          total: Number(d.total ?? 0),
          city: String(d.city ?? ''),
          country: String(d.country ?? ''),
          createdAt: toIsoDate(d.createdAt),
        });
      });
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onOrders(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function cancelOrderInFirestore(orderId: string): Promise<void> {
  const safeOrderId = sanitizeId(orderId);
  const path = `orders/${safeOrderId}`;
  try {
    await updateDoc(doc(db, 'orders', safeOrderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createContactMessageInFirestore(
  userId: string,
  payload: ContactPayload
): Promise<{ ok: true; ticketId: string }> {
  const ticketNum = Math.floor(100000 + Math.random() * 900000);
  const ticketId = `MSG-${ticketNum}`;
  const messageId = sanitizeId(`msg_${Date.now()}_${ticketNum}`);
  const path = `contactMessages/${messageId}`;

  try {
    await setDoc(doc(db, 'contactMessages', messageId), {
      userId,
      ticketId,
      name: sanitizeText(payload.name, SCHEMA_LIMITS.nameMaxLength),
      email: sanitizeText(payload.email, SCHEMA_LIMITS.emailMaxLength),
      subject: sanitizeText(payload.subject, SCHEMA_LIMITS.subjectMaxLength),
      message: sanitizeText(payload.message, SCHEMA_LIMITS.messageMaxLength),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return { ok: true, ticketId };
}
