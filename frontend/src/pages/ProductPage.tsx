import { ProductCard } from '../components/ProductCard';
import { ProductDetails } from '../components/ProductDetails';
import { getRelatedProducts } from '../services/api';
import type { Category, Product, ProductSize } from '../types/product';

interface ProductPageProps {
  product: Product;
  onBack: () => void;
  onSelectCategory: (category: Category) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, size: ProductSize, quantity: number) => void;
  onOpenCart: () => void;
}

export function ProductPage({
  product,
  onBack,
  onSelectCategory,
  onSelectProduct,
  onQuickView,
  onAddToCart,
  onOpenCart,
}: ProductPageProps) {
  const related = getRelatedProducts(product, 4);

  return (
    <div>
      <ProductDetails
        product={product}
        onBack={onBack}
        onSelectCategory={onSelectCategory}
        onSelectVariant={onSelectProduct}
        onAddToCart={onAddToCart}
        onOpenCart={onOpenCart}
      />

      {/* Related Essentials */}
      <section
        aria-label="Related essentials"
        className="border-t border-[#202020]/10 bg-white"
      >
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-10 lg:py-16">
          <div className="mb-8 flex items-baseline justify-between">
            <h2 className="text-[20px] font-medium tracking-[-0.015em] text-[#202020]">
              Related Essentials
            </h2>
            <button
              type="button"
              onClick={() => onSelectCategory(product.category)}
              className="text-[13px] text-[#888888] underline-offset-4 transition-colors hover:text-[#202020] hover:underline"
            >
              View all {product.category}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onSelectProduct={onSelectProduct}
                onQuickView={onQuickView}
                onQuickAdd={(p, size) => onAddToCart(p, size, 1)}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
