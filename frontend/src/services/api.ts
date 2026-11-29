import { PRODUCTS } from '../data/products';
import type { Category, OrderReceipt, Product, SortOption } from '../types/product';

/**
 * REST API client structured for seamless integration with a Python FastAPI + PostgreSQL + SQLAlchemy backend.
 * When VITE_API_BASE_URL is configured, requests route directly to the FastAPI endpoints:
 *   - GET  /api/v1/products?category=&q=&sort=
 *   - GET  /api/v1/products/{slug}
 *   - POST /api/v1/orders
 *   - POST /api/v1/contact
 * Otherwise, it transparently resolves against the local catalog for immediate frontend operation.
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export interface ProductQueryParams {
  category?: Category | 'All';
  search?: string;
  sort?: SortOption;
}

export interface CreateOrderPayload {
  email: string;
  fullName: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  items: OrderReceipt['items'];
  subtotal: number;
  shipping: number;
  total: number;
}

export interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export function getEffectivePrice(product: Product): number {
  return product.salePrice ?? product.price;
}

export function filterAndSortLocalProducts(params: ProductQueryParams): Product[] {
  let list = [...PRODUCTS];

  if (params.category && params.category !== 'All') {
    list = list.filter((item) => item.category === params.category);
  }

  if (params.search && params.search.trim().length > 0) {
    const q = params.search.trim().toLowerCase();
    list = list.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.colorName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.subcategory.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }

  switch (params.sort) {
    case 'price-asc':
      list.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
      break;
    case 'price-desc':
      list.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
      break;
    case 'newest':
      list.sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)) || a.featuredRank - b.featuredRank);
      break;
    case 'featured':
    default:
      list.sort((a, b) => a.featuredRank - b.featuredRank);
      break;
  }

  return list;
}

export async function fetchProducts(params: ProductQueryParams): Promise<Product[]> {
  if (API_BASE_URL) {
    const query = new URLSearchParams();
    if (params.category && params.category !== 'All') query.set('category', params.category);
    if (params.search) query.set('q', params.search);
    if (params.sort) query.set('sort', params.sort);

    const response = await fetch(`${API_BASE_URL}/api/v1/products?${query.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      return (await response.json()) as Product[];
    }
  }

  return filterAndSortLocalProducts(params);
}

export async function fetchProductBySlug(slug: string): Promise<Product | undefined> {
  if (API_BASE_URL) {
    const response = await fetch(`${API_BASE_URL}/api/v1/products/${encodeURIComponent(slug)}`, {
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      return (await response.json()) as Product;
    }
  }

  return PRODUCTS.find((p) => p.slug === slug || p.id === slug);
}

export function getFamilyVariants(product: Product): Product[] {
  return PRODUCTS.filter((p) => p.familyId === product.familyId);
}

export function getRelatedProducts(product: Product, limit = 4): Product[] {
  const sameCategoryDifferentFamily = PRODUCTS.filter(
    (p) => p.category === product.category && p.id !== product.id && p.familyId !== product.familyId
  );
  const sameCategoryOtherColors = PRODUCTS.filter(
    (p) => p.category === product.category && p.id !== product.id && p.familyId === product.familyId
  );
  const otherCategories = PRODUCTS.filter((p) => p.category !== product.category);

  return [...sameCategoryDifferentFamily, ...sameCategoryOtherColors, ...otherCategories].slice(0, limit);
}

export async function submitOrder(
  payload: CreateOrderPayload,
  userId?: string | null
): Promise<OrderReceipt> {
  if (userId) {
    const { createOrderInFirestore } = await import('./firestoreService');
    return createOrderInFirestore(userId, payload);
  }

  if (API_BASE_URL) {
    const response = await fetch(`${API_BASE_URL}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (response.ok) {
      return (await response.json()) as OrderReceipt;
    }
  }

  await new Promise((r) => setTimeout(r, 380));
  const randomCode = Math.floor(100000 + Math.random() * 900000);
  return {
    orderNumber: `KV-${randomCode}`,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
    ...payload,
  };
}

export async function submitContactMessage(
  payload: ContactPayload,
  userId?: string | null
): Promise<{ ok: true; ticketId: string }> {
  if (userId) {
    const { createContactMessageInFirestore } = await import('./firestoreService');
    return createContactMessageInFirestore(userId, payload);
  }

  if (API_BASE_URL) {
    const response = await fetch(`${API_BASE_URL}/api/v1/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (response.ok) {
      return (await response.json()) as { ok: true; ticketId: string };
    }
  }

  await new Promise((r) => setTimeout(r, 320));
  const ticketId = `MSG-${Math.floor(100000 + Math.random() * 900000)}`;
  return { ok: true, ticketId };
}
