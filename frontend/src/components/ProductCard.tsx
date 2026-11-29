import { Check, Eye, Plus } from 'lucide-react';
import { useState } from 'react';
import type { Product, ProductSize } from '../types/product';
import { StudioProductImage } from './StudioProductImage';

interface ProductCardProps {
  product: Product;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd: (product: Product, size: ProductSize) => void;
}

export function ProductCard({
  product,
  onSelectProduct,
  onQuickView,
  onQuickAdd,
}: ProductCardProps) {
  const [justAddedSize, setJustAddedSize] = useState<ProductSize | null>(null);

  const handleQuickAddSize = (e: React.MouseEvent, size: ProductSize) => {
    e.stopPropagation();
    onQuickAdd(product, size);
    setJustAddedSize(size);
    window.setTimeout(() => setJustAddedSize(null), 1200);
  };

  return (
    <article className="group flex flex-col">
      {/* Studio Image Surface (#F5F5F5) */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#F5F5F5]">
        <button
          type="button"
          onClick={() => onSelectProduct(product)}
          className="block h-full w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
          aria-label={`View ${product.name}`}
        >
          <StudioProductImage
            src={product.imageSrc}
            alt={product.name}
            dyeSpec={product.dyeSpec}
            colorHex={product.colorHex}
            className="group-hover:scale-[1.035]"
          />
        </button>

        {/* Subtle unboxed status text top-left if on sale */}
        {product.salePrice && (
          <span className="pointer-events-none absolute left-3 top-3 text-[11px] font-medium tracking-[0.04em] text-[#202020]/75">
            Sale
          </span>
        )}

        {/* Quick View trigger top-right on desktop hover */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickView(product);
          }}
          aria-label={`Quick view ${product.name}`}
          className="absolute right-2.5 top-2.5 inline-flex h-9 w-9 items-center justify-center bg-white/90 text-[#202020] opacity-0 backdrop-blur-xs transition-all duration-150 hover:bg-[#202020] hover:text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#202020] group-hover:opacity-100"
        >
          <Eye className="h-4 w-4" strokeWidth={1.75} />
        </button>

        {/* Subtle Quick Add Bar on Hover (Desktop) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-2 bg-white/92 px-3 py-2.5 opacity-0 backdrop-blur-xs transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100 hidden sm:block">
          {product.sizes.length === 1 ? (
            <button
              type="button"
              onClick={(e) => handleQuickAddSize(e, product.sizes[0])}
              className="flex h-8 w-full items-center justify-center gap-1.5 text-[12px] font-medium text-[#202020] transition-colors hover:bg-[#202020] hover:text-white"
            >
              {justAddedSize ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Added to Bag</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Quick Add</span>
                </>
              )}
            </button>
          ) : (
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] text-[#888888] whitespace-nowrap">Quick add</span>
              <div className="flex items-center gap-1">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={(e) => handleQuickAddSize(e, size)}
                    aria-label={`Add ${product.name} size ${size} to bag`}
                    className={`h-7 min-w-7 px-1.5 text-[11px] font-medium transition-colors ${
                      justAddedSize === size
                        ? 'bg-[#202020] text-white'
                        : 'text-[#202020] hover:bg-[#202020] hover:text-white'
                    }`}
                  >
                    {justAddedSize === size ? <Check className="mx-auto h-3 w-3" /> : size}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Product Typography Below Image */}
      <div className="mt-3.5 flex flex-1 flex-col justify-between gap-1">
        <div>
          <button
            type="button"
            onClick={() => onSelectProduct(product)}
            className="block text-left text-[14px] font-medium leading-snug text-[#202020] transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020] sm:text-[15px]"
          >
            {product.name}
          </button>

          <div className="mt-1 flex items-center gap-1.5 text-[12px] text-[#888888]">
            <span>{product.subcategory}</span>
            <span aria-hidden="true">·</span>
            <span>{product.colorName}</span>
          </div>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2 tabular-nums text-[14px]">
            {product.salePrice ? (
              <>
                <span className="font-medium text-[#202020]">
                  ${product.salePrice.toFixed(2)}
                </span>
                <span className="text-[12px] text-[#888888] line-through">
                  ${product.price.toFixed(2)}
                </span>
              </>
            ) : (
              <span className="text-[#202020]">${product.price.toFixed(2)}</span>
            )}
          </div>

          {/* Compact mobile quick-add affordance */}
          <button
            type="button"
            onClick={(e) => handleQuickAddSize(e, product.sizes.includes('M') ? 'M' : product.sizes[0])}
            aria-label={`Add ${product.name} to bag`}
            className="inline-flex h-8 w-8 items-center justify-center text-[#202020]/70 hover:bg-[#F5F5F5] hover:text-[#202020] sm:hidden"
          >
            {justAddedSize ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </article>
  );
}
