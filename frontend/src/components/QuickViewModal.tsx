import { ArrowRight, Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getFamilyVariants } from '../services/api';
import type { Product, ProductSize } from '../types/product';
import { StudioProductImage } from './StudioProductImage';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: ProductSize, quantity: number) => void;
}

export function QuickViewModal({
  product,
  onClose,
  onSelectProduct,
  onAddToCart,
}: QuickViewModalProps) {
  const [activeProduct, setActiveProduct] = useState<Product | null>(product);
  const [selectedSize, setSelectedSize] = useState<ProductSize>('M');
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setActiveProduct(product);
    if (product) {
      setSelectedSize(product.sizes.includes('M') ? 'M' : product.sizes[0]);
      setAdded(false);
    }
  }, [product]);

  useEffect(() => {
    if (!activeProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProduct, onClose]);

  if (!activeProduct) return null;

  const variants = getFamilyVariants(activeProduct);
  const price = activeProduct.salePrice ?? activeProduct.price;

  const handleAdd = () => {
    onAddToCart(activeProduct, selectedSize, 1);
    setAdded(true);
    window.setTimeout(() => {
      setAdded(false);
      onClose();
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${activeProduct.name}`}
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#202020]/45 backdrop-blur-[1px]"
      />
      <div className="relative z-10 grid w-full max-w-3xl grid-cols-1 overflow-hidden bg-white shadow-2xl sm:grid-cols-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center bg-white/90 text-[#202020] hover:bg-[#202020] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image */}
        <div className="aspect-square bg-[#F5F5F5] sm:aspect-auto sm:h-full">
          <StudioProductImage
            src={activeProduct.imageSrc}
            alt={activeProduct.name}
            dyeSpec={activeProduct.dyeSpec}
            colorHex={activeProduct.colorHex}
          />
        </div>

        {/* Details */}
        <div className="flex flex-col justify-between p-6 sm:p-8">
          <div>
            <div className="flex items-center gap-2 text-[12px] text-[#888888]">
              <span>{activeProduct.category}</span>
              <span aria-hidden="true">·</span>
              <span>{activeProduct.subcategory}</span>
            </div>
            <h2 className="mt-1.5 text-[20px] font-medium leading-snug text-[#202020]">
              {activeProduct.name}
            </h2>
            <div className="mt-2 flex items-baseline gap-2.5 tabular-nums">
              <span className="text-[17px] font-medium text-[#202020]">
                ${price.toFixed(2)}
              </span>
              {activeProduct.salePrice && (
                <span className="text-[13px] text-[#888888] line-through">
                  ${activeProduct.price.toFixed(2)}
                </span>
              )}
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-[#202020]/75">
              {activeProduct.description}
            </p>

            {/* Colorways */}
            {variants.length > 1 && (
              <div className="mt-5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#202020]">Color</span>
                  <span className="text-[#888888]">{activeProduct.colorName}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setActiveProduct(variant)}
                      aria-label={`Switch to ${variant.colorName}`}
                      className={`h-7 w-7 rounded-full border p-0.5 ${
                        variant.id === activeProduct.id
                          ? 'border-[#202020]'
                          : 'border-transparent hover:border-[#202020]/40'
                      }`}
                    >
                      <span
                        className="block h-full w-full rounded-full border border-black/15"
                        style={{ backgroundColor: variant.colorHex }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Sizes */}
            <div className="mt-5">
              <span className="block text-[12px] font-medium text-[#202020]">Size</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {activeProduct.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`h-10 min-w-11 border px-3 text-[12px] font-medium transition-colors ${
                      selectedSize === size
                        ? 'border-[#202020] bg-[#202020] text-white'
                        : 'border-[#202020]/15 text-[#202020] hover:border-[#202020]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3 pt-4">
            <button
              type="button"
              onClick={handleAdd}
              className="flex h-11 w-full items-center justify-center gap-2 bg-[#202020] text-[13px] font-medium text-white transition-colors hover:bg-[#353535]"
            >
              {added ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Added to Bag</span>
                </>
              ) : (
                <span>Add to Cart — ${price.toFixed(2)}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                const target = activeProduct;
                onClose();
                onSelectProduct(target);
              }}
              className="flex w-full items-center justify-center gap-1.5 py-1.5 text-[12px] font-medium text-[#202020] hover:opacity-70"
            >
              <span>View Full Product Details</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
