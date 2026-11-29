import { ArrowLeft, Check, ChevronDown, Minus, Plus, Ruler, ShieldCheck, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getFamilyVariants } from '../services/api';
import type { Category, Product, ProductSize } from '../types/product';
import { StudioProductImage } from './StudioProductImage';

interface ProductDetailsProps {
  product: Product;
  onBack: () => void;
  onSelectCategory: (category: Category) => void;
  onSelectVariant: (variant: Product) => void;
  onAddToCart: (product: Product, size: ProductSize, quantity: number) => void;
  onOpenCart: () => void;
}

type GalleryFrame = 'full' | 'detail-collar' | 'detail-texture';

const GALLERY_FRAMES: { id: GalleryFrame; label: string }[] = [
  { id: 'full', label: 'Studio View' },
  { id: 'detail-collar', label: 'Construction Detail' },
  { id: 'detail-texture', label: 'Material Weave' },
];

export function ProductDetails({
  product,
  onBack,
  onSelectCategory,
  onSelectVariant,
  onAddToCart,
  onOpenCart,
}: ProductDetailsProps) {
  const [selectedSize, setSelectedSize] = useState<ProductSize>(
    product.sizes.includes('M') ? 'M' : product.sizes[0]
  );
  const [quantity, setQuantity] = useState(1);
  const [activeFrame, setActiveFrame] = useState<GalleryFrame>('full');
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<'details' | 'shipping' | null>('details');
  const [addedFeedback, setAddedFeedback] = useState(false);

  const familyVariants = getFamilyVariants(product);

  useEffect(() => {
    setSelectedSize(product.sizes.includes('M') ? 'M' : product.sizes[0]);
    setQuantity(1);
    setActiveFrame('full');
    setAddedFeedback(false);
  }, [product.id]);

  const effectivePrice = product.salePrice ?? product.price;

  const handleAdd = () => {
    onAddToCart(product, selectedSize, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      {/* Breadcrumb & Back */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-[#888888]">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[#202020] transition-opacity hover:opacity-70"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Shop</span>
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onSelectCategory(product.category)}
            className="transition-colors hover:text-[#202020]"
          >
            {product.category}
          </button>
          <span aria-hidden="true">/</span>
          <span className="truncate max-w-[200px] sm:max-w-none text-[#202020]">
            {product.name}
          </span>
        </nav>
      </div>

      {/* Main Split: Sticky Left Studio Gallery + Sticky Right Contiguous Purchase Module */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Left: Product Gallery */}
        <div className="lg:col-span-7">
          <div className="lg:sticky lg:top-24">
            <div className="aspect-square w-full overflow-hidden bg-[#F5F5F5]">
              <StudioProductImage
                src={product.imageSrc}
                alt={`${product.name} — ${GALLERY_FRAMES.find((f) => f.id === activeFrame)?.label}`}
                dyeSpec={product.dyeSpec}
                colorHex={product.colorHex}
                framing={activeFrame}
              />
            </div>

            {/* Thumbnail strip */}
            <div className="mt-4 grid grid-cols-3 gap-3 sm:gap-4">
              {GALLERY_FRAMES.map((frame) => {
                const isSelected = activeFrame === frame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => setActiveFrame(frame.id)}
                    aria-label={`View ${frame.label}`}
                    aria-pressed={isSelected}
                    className={`group relative overflow-hidden border bg-[#F5F5F5] text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020] ${
                      isSelected ? 'border-[#202020]' : 'border-transparent hover:border-[#202020]/30'
                    }`}
                  >
                    <div className="aspect-square w-full">
                      <StudioProductImage
                        src={product.imageSrc}
                        alt={`${product.name} ${frame.label}`}
                        dyeSpec={product.dyeSpec}
                        colorHex={product.colorHex}
                        framing={frame.id}
                      />
                    </div>
                    <span className="block bg-white px-2.5 py-2 text-[11px] font-medium text-[#202020]/80">
                      {frame.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            {/* Unboxed Metadata */}
            <div className="flex items-center gap-2 text-[12px] text-[#888888]">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>{product.subcategory}</span>
              <span aria-hidden="true">·</span>
              <span>In Stock</span>
            </div>

            <h1 className="mt-2.5 text-[24px] font-medium leading-tight tracking-[-0.02em] text-[#202020] sm:text-[30px] [text-wrap:balance]">
              {product.name}
            </h1>

            {/* Price */}
            <div className="mt-3 flex items-baseline gap-3 tabular-nums">
              <span className="text-[20px] font-medium text-[#202020]">
                ${effectivePrice.toFixed(2)}
              </span>
              {product.salePrice && (
                <>
                  <span className="text-[15px] text-[#888888] line-through">
                    ${product.price.toFixed(2)}
                  </span>
                  <span className="text-[12px] font-medium text-[#8B4C3D]">
                    Save ${(product.price - product.salePrice).toFixed(2)}
                  </span>
                </>
              )}
            </div>

            <p className="mt-5 text-[15px] leading-[1.65] text-[#202020]/80">
              {product.description}
            </p>

            <hr className="my-7 border-[#202020]/10" />

            {/* Available Colors */}
            <div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-[#202020]">Color</span>
                <span className="text-[#888888]">{product.colorName}</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {familyVariants.map((variant) => {
                  const isCurrent = variant.id === product.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => onSelectVariant(variant)}
                      title={variant.colorName}
                      aria-label={`Select color ${variant.colorName}`}
                      aria-pressed={isCurrent}
                      className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020] ${
                        isCurrent
                          ? 'border-[#202020] p-0.5'
                          : 'border-transparent hover:border-[#202020]/40 p-0.5'
                      }`}
                    >
                      <span
                        className="block h-full w-full rounded-full border border-black/15"
                        style={{ backgroundColor: variant.colorHex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Available Sizes */}
            <div className="mt-7">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-[#202020]">Size</span>
                {product.sizes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-[12px] text-[#888888] underline-offset-4 hover:text-[#202020] hover:underline"
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    <span>{showSizeGuide ? 'Hide size guide' : 'Size guide'}</span>
                  </button>
                )}
              </div>

              <div className="mt-3 grid grid-cols-4 gap-2">
                {product.sizes.map((size) => {
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      aria-pressed={active}
                      className={`h-11 border text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020] ${
                        product.sizes.length === 1 ? 'col-span-2' : ''
                      } ${
                        active
                          ? 'border-[#202020] bg-[#202020] text-white'
                          : 'border-[#202020]/15 bg-white text-[#202020] hover:border-[#202020]'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>

              {/* Inline Size Guide Table */}
              {showSizeGuide && product.sizes.length > 1 && (
                <div className="mt-4 border border-[#202020]/10 bg-[#F5F5F5]/70 p-4 text-[12px]">
                  <p className="font-medium text-[#202020]">Garment Measurements (inches)</p>
                  <table className="mt-2.5 w-full text-left tabular-nums">
                    <thead>
                      <tr className="border-b border-[#202020]/10 text-[#888888]">
                        <th className="py-1.5 font-normal">Size</th>
                        <th className="py-1.5 font-normal">Chest</th>
                        <th className="py-1.5 font-normal">Length</th>
                        <th className="py-1.5 font-normal">Shoulder</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202020]/6 text-[#202020]">
                      <tr>
                        <td className="py-1.5 font-medium">S</td>
                        <td className="py-1.5">39&Prime;</td>
                        <td className="py-1.5">27.5&Prime;</td>
                        <td className="py-1.5">17.5&Prime;</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-medium">M</td>
                        <td className="py-1.5">41.5&Prime;</td>
                        <td className="py-1.5">28.5&Prime;</td>
                        <td className="py-1.5">18.2&Prime;</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-medium">L</td>
                        <td className="py-1.5">44&Prime;</td>
                        <td className="py-1.5">29.5&Prime;</td>
                        <td className="py-1.5">19&Prime;</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-medium">XL</td>
                        <td className="py-1.5">47&Prime;</td>
                        <td className="py-1.5">30.5&Prime;</td>
                        <td className="py-1.5">20&Prime;</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Quantity & Add to Cart */}
            <div className="mt-7 flex items-stretch gap-3">
              <div
                aria-label="Quantity selector"
                className="flex h-12 items-center border border-[#202020]/15 bg-white"
              >
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  className="flex h-full w-11 items-center justify-center text-[#202020] transition-colors hover:bg-[#F5F5F5] disabled:opacity-35"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-10 text-center tabular-nums text-[14px] font-medium text-[#202020]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="flex h-full w-11 items-center justify-center text-[#202020] transition-colors hover:bg-[#F5F5F5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="flex h-12 flex-1 items-center justify-center gap-2 bg-[#202020] px-6 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#353535] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020] whitespace-nowrap"
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Added to Bag</span>
                  </>
                ) : (
                  <span className="tabular-nums">
                    Add to Cart — ${(effectivePrice * quantity).toFixed(2)}
                  </span>
                )}
              </button>
            </div>

            {addedFeedback && (
              <div className="mt-3 flex items-center justify-between bg-[#F5F5F5] px-4 py-2.5 text-[13px] text-[#202020]">
                <span>Item added to your bag.</span>
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="font-medium underline underline-offset-4 hover:opacity-75"
                >
                  View Bag
                </button>
              </div>
            )}

            {/* Trust notes */}
            <div className="mt-6 grid grid-cols-2 gap-3 border-y border-[#202020]/10 py-4 text-[12px] text-[#888888]">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 shrink-0 text-[#202020]" strokeWidth={1.6} />
                <span>Free shipping over $75</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#202020]" strokeWidth={1.6} />
                <span>30-day free exchanges</span>
              </div>
            </div>

            {/* Product Information Accordions */}
            <div className="divide-y divide-[#202020]/10 border-b border-[#202020]/10">
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((prev) => (prev === 'details' ? null : 'details'))
                  }
                  aria-expanded={openAccordion === 'details'}
                  className="flex w-full items-center justify-between py-4 text-left text-[14px] font-medium text-[#202020]"
                >
                  <span>Product Information & Materials</span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#888888] transition-transform duration-200 ${
                      openAccordion === 'details' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openAccordion === 'details' && (
                  <div className="pb-5 text-[13px] leading-relaxed text-[#202020]/80">
                    <ul className="space-y-1.5">
                      {product.details.map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <span aria-hidden="true" className="text-[#888888]">
                            —
                          </span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#202020]/8 pt-3 text-[12px]">
                      <div>
                        <span className="block text-[#888888]">Material</span>
                        <span className="mt-0.5 block font-medium text-[#202020]">
                          {product.fabricWeight}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#888888]">Origin</span>
                        <span className="mt-0.5 block font-medium text-[#202020]">
                          {product.origin}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((prev) => (prev === 'shipping' ? null : 'shipping'))
                  }
                  aria-expanded={openAccordion === 'shipping'}
                  className="flex w-full items-center justify-between py-4 text-left text-[14px] font-medium text-[#202020]"
                >
                  <span>Care & Shipping</span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#888888] transition-transform duration-200 ${
                      openAccordion === 'shipping' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openAccordion === 'shipping' && (
                  <div className="space-y-2.5 pb-5 text-[13px] leading-relaxed text-[#202020]/80">
                    <p>
                      <strong className="font-medium text-[#202020]">Care:</strong>{' '}
                      {product.careInstructions}
                    </p>
                    <p>
                      <strong className="font-medium text-[#202020]">Shipping:</strong> Ships within
                      1 business day. Complimentary US standard shipping on orders over $75 ($8 flat
                      below $75).
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
