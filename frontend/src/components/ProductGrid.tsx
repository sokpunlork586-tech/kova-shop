import { Search } from 'lucide-react';
import type { Product, ProductSize } from '../types/product';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: Product[];
  isLoading?: boolean;
  searchQuery?: string;
  onClearFilters?: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd: (product: Product, size: ProductSize) => void;
}

export function ProductGrid({
  products,
  isLoading = false,
  searchQuery = '',
  onClearFilters,
  onSelectProduct,
  onQuickView,
  onQuickAdd,
}: ProductGridProps) {
  if (isLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading products"
        className="mx-auto grid max-w-[1320px] grid-cols-2 gap-x-4 gap-y-9 px-4 pb-16 sm:gap-x-6 sm:px-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12 lg:px-10"
      >
        {Array.from({ length: 8 }).map((_, idx) => (
          <div key={idx} className="flex flex-col">
            <div className="aspect-square w-full animate-pulse bg-[#F5F5F5]" />
            <div className="mt-3.5 h-4 w-3/4 animate-pulse bg-[#F5F5F5]" />
            <div className="mt-2 h-3 w-1/2 animate-pulse bg-[#F5F5F5]" />
            <div className="mt-2 h-3.5 w-1/4 animate-pulse bg-[#F5F5F5]" />
          </div>
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-20 text-center sm:px-6 lg:px-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center bg-[#F5F5F5] text-[#888888]">
          <Search className="h-5 w-5" strokeWidth={1.6} />
        </div>
        <h2 className="mt-5 text-[18px] font-medium text-[#202020]">
          No essentials found
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-[14px] text-[#888888]">
          {searchQuery
            ? `We couldn't find any items matching "${searchQuery}". Try another color, garment name, or clear your search.`
            : 'No products are currently available in this selection.'}
        </p>
        {onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-6 inline-flex h-10 items-center justify-center border border-[#202020] px-6 text-[13px] font-medium text-[#202020] transition-colors hover:bg-[#202020] hover:text-white"
          >
            Reset filters
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Product catalog"
      className="mx-auto max-w-[1320px] px-4 pb-20 sm:px-6 lg:px-10"
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onSelectProduct={onSelectProduct}
            onQuickView={onQuickView}
            onQuickAdd={onQuickAdd}
          />
        ))}
      </div>
    </section>
  );
}
