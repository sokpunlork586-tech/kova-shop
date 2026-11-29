import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCartItemKey,
  clearUserCartInFirestore,
  mergeLocalCartIntoFirestore,
  removeCartItemInFirestore,
  subscribeToUserCart,
  updateCartItemQuantityInFirestore,
  upsertCartItemInFirestore,
} from '../services/firestoreService';
import type { CartItem, Product, ProductSize } from '../types/product';

const CART_STORAGE_KEY = 'kova_store_cart_v1';
export const FREE_SHIPPING_THRESHOLD = 75;
export const FLAT_SHIPPING_RATE = 8;

interface UseCartOptions {
  userId?: string | null;
  syncEnabled?: boolean;
}

function loadStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CartItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.key === 'string' &&
          typeof item.productId === 'string' &&
          typeof item.quantity === 'number' &&
          item.quantity > 0
      )
      .map((item) => ({
        ...item,
        key: buildCartItemKey(item.productId, item.size),
      }));
  } catch {
    return [];
  }
}

export function useCart(options: UseCartOptions = {}) {
  const { userId = null, syncEnabled = false } = options;
  const isCloudSynced = Boolean(syncEnabled && userId);

  const [items, setItems] = useState<CartItem[]>(() => loadStoredCart());
  const [lastAddedMessage, setLastAddedMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const mergedForUserRef = useRef<string | null>(null);

  // Persist guest cart in localStorage when not signed in
  useEffect(() => {
    if (isCloudSynced) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [items, isCloudSynced]);

  // Subscribe to real-time Firestore cart when authenticated & profile is ready
  useEffect(() => {
    if (!isCloudSynced || !userId) {
      mergedForUserRef.current = null;
      return;
    }

    let active = true;
    setSyncError(null);

    // Migrate any guest localStorage cart items into Firestore once per sign-in
    if (mergedForUserRef.current !== userId) {
      mergedForUserRef.current = userId;
      const guestItems = loadStoredCart();
      if (guestItems.length > 0) {
        void mergeLocalCartIntoFirestore(userId, guestItems)
          .then(() => {
            try {
              window.localStorage.removeItem(CART_STORAGE_KEY);
            } catch {
              // Ignore storage errors
            }
          })
          .catch((err) => {
            if (active) {
              setSyncError(err instanceof Error ? err.message : 'Unable to sync guest bag.');
            }
          });
      }
    }

    const unsubscribe = subscribeToUserCart(userId, (remoteItems) => {
      if (active) {
        setItems(remoteItems);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isCloudSynced, userId]);

  useEffect(() => {
    if (!lastAddedMessage) return;
    const timer = window.setTimeout(() => setLastAddedMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [lastAddedMessage]);

  const addItem = useCallback(
    (product: Product, size: ProductSize, quantity = 1) => {
      const safeQty = Math.max(1, Math.min(20, quantity));
      const unitPrice = product.salePrice ?? product.price;
      const key = buildCartItemKey(product.id, size);

      const nextItem: CartItem = {
        key,
        productId: product.id,
        slug: product.slug,
        name: product.baseName,
        category: product.category,
        colorName: product.colorName,
        colorHex: product.colorHex,
        size,
        price: unitPrice,
        originalPrice: product.salePrice ? product.price : undefined,
        quantity: safeQty,
        imageSrc: product.imageSrc,
        dyeSpec: product.dyeSpec,
      };

      if (isCloudSynced && userId) {
        void upsertCartItemInFirestore(userId, nextItem).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Unable to save item to bag.');
        });
      } else {
        setItems((prev) => {
          const existing = prev.find((i) => i.key === key);
          if (existing) {
            return prev.map((i) =>
              i.key === key ? { ...i, quantity: Math.min(20, i.quantity + safeQty) } : i
            );
          }
          return [...prev, nextItem];
        });
      }

      setLastAddedMessage(`Added ${product.baseName} (${product.colorName}, ${size}) to bag`);
    },
    [isCloudSynced, userId]
  );

  const removeItem = useCallback(
    (key: string) => {
      if (isCloudSynced && userId) {
        void removeCartItemInFirestore(userId, key).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Unable to remove item.');
        });
      } else {
        setItems((prev) => prev.filter((item) => item.key !== key));
      }
    },
    [isCloudSynced, userId]
  );

  const updateQuantity = useCallback(
    (key: string, quantity: number) => {
      if (isCloudSynced && userId) {
        void updateCartItemQuantityInFirestore(userId, key, quantity).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Unable to update quantity.');
        });
        return;
      }

      if (quantity <= 0) {
        setItems((prev) => prev.filter((item) => item.key !== key));
        return;
      }
      const clamped = Math.min(20, quantity);
      setItems((prev) =>
        prev.map((item) => (item.key === key ? { ...item, quantity: clamped } : item))
      );
    },
    [isCloudSynced, userId]
  );

  const clearCart = useCallback(() => {
    if (isCloudSynced && userId) {
      void clearUserCartInFirestore(userId).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Unable to clear bag.');
      });
    } else {
      setItems([]);
    }
  }, [isCloudSynced, userId]);

  const summary = useMemo(() => {
    const itemCount = items.reduce((acc, item) => acc + item.quantity, 0);
    const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
    const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_RATE;
    const total = subtotal + shipping;
    const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
    return { itemCount, subtotal, shipping, total, remainingForFreeShipping };
  }, [items]);

  return {
    items,
    ...summary,
    isCloudSynced,
    syncError,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    lastAddedMessage,
    dismissToast: () => setLastAddedMessage(null),
  };
}

export type CartController = ReturnType<typeof useCart>;
