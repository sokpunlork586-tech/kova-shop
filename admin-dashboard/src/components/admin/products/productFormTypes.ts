import type {
  Category,
  ProductImageItem,
  ProductPublicationStatus,
  ProductVariant,
  ProductVisibility,
} from '../../../types/admin';

export interface ProductDrawerFormState {
  id: string;
  name: string;
  sku: string;
  description: string;
  category: Category;
  subcategory: string;
  publicationStatus: ProductPublicationStatus;
  visibility: ProductVisibility;
  publishDate: string;
  images: ProductImageItem[];
  variants: ProductVariant[];
  costPrice: string;
  sellingPrice: string;
  compareAtPrice: string;
  trackInventory: boolean;
  totalStock: string;
  minStockLevel: string;
  lowStockWarning: boolean;
}

export interface ProductFormErrors {
  name?: string;
  sku?: string;
  category?: string;
  sellingPrice?: string;
  costPrice?: string;
  compareAtPrice?: string;
  totalStock?: string;
  minStockLevel?: string;
  images?: string;
  variants?: string;
  submit?: string;
}
