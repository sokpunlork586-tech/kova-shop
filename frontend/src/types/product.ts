export type Category = 'Men' | 'Women' | 'Objects';

export type ProductSize = 'S' | 'M' | 'L' | 'XL' | 'One Size';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'newest';

export interface ProductDyeSpec {
  /** Target RGB hex color to apply to the garment/object fabric while preserving #F5F5F5 background */
  targetHex: string;
  /** Optional contrast/brightness adjustment for very light (Bone) or very dark (Black) fabrics */
  toneMode?: 'standard' | 'light' | 'dark' | 'heather';
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  baseName: string;
  familyId: string;
  category: Category;
  subcategory: string;
  colorName: string;
  colorHex: string;
  price: number;
  salePrice?: number;
  isNew?: boolean;
  featuredRank: number;
  imageSrc: string;
  /** Optional studio fabric recoloring spec for distinct colorways derived from the studio master photo */
  dyeSpec?: ProductDyeSpec;
  sizes: ProductSize[];
  inStock: boolean;
  description: string;
  details: string[];
  fabricWeight: string;
  careInstructions: string;
  origin: string;
}

export interface CartItem {
  key: string; // `${productId}__${size}__${colorName}`
  productId: string;
  slug: string;
  name: string;
  category: Category;
  colorName: string;
  colorHex: string;
  size: ProductSize;
  price: number;
  originalPrice?: number;
  quantity: number;
  imageSrc: string;
  dyeSpec?: ProductDyeSpec;
}

export interface JournalArticle {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  date: string;
  readTime: string;
  imageSrc: string;
  excerpt: string;
  paragraphs: string[];
  featuredProductIds: string[];
}

export interface UserSession {
  uid: string;
  email: string;
  name: string;
  photoURL?: string;
  signedInAt: string;
}

export interface OrderReceipt {
  id?: string;
  orderNumber: string;
  status?: 'confirmed' | 'cancelled';
  createdAt: string;
  email: string;
  fullName: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  items: CartItem[];
  subtotal: number;
  shipping: number;
  total: number;
}

export interface StoredOrderSummary {
  id: string;
  orderNumber: string;
  status: 'confirmed' | 'cancelled';
  itemCount: number;
  total: number;
  city: string;
  country: string;
  createdAt: string;
}
