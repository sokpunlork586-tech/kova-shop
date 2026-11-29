import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import { FREE_SHIPPING_THRESHOLD, type CartController } from '../hooks/useCart';
import { StudioProductImage } from './StudioProductImage';

interface ShoppingCartProps {
  isOpen: boolean;
  cart: CartController;
  onClose: () => void;
  onViewFullCart: () => void;
  onSelectProductSlug: (slug: string) => void;
}

export function ShoppingCart({
  isOpen,
  cart,
  onClose,
  onViewFullCart,
  onSelectProductSlug,
}: ShoppingCartProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shippingProgress = Math.min(100, (cart.subtotal / FREE_SHIPPING_THRESHOLD) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#202020]/35 backdrop-blur-[1px] transition-opacity"
      />

      {/* Slide-over drawer */}
      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#202020]/10 px-6 py-5">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[16px] font-medium text-[#202020]">Shopping Bag</h2>
            <span className="tabular-nums text-[13px] text-[#888888]">
              ({cart.itemCount})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="inline-flex h-10 w-10 items-center justify-center text-[#202020] transition-opacity hover:opacity-65"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Free shipping indicator */}
        {cart.items.length > 0 && (
          <div className="border-b border-[#202020]/8 bg-[#F5F5F5]/75 px-6 py-3">
            <p className="text-[12px] text-[#202020]">
              {cart.remainingForFreeShipping > 0 ? (
                <>
                  Add{' '}
                  <span className="tabular-nums font-medium">
                    ${cart.remainingForFreeShipping.toFixed(2)}
                  </span>{' '}
                  more for complimentary standard shipping.
                </>
              ) : (
                <span className="font-medium">
                  Your order qualifies for complimentary standard shipping.
                </span>
              )}
            </p>
            <div className="mt-2 h-1 w-full overflow-hidden bg-[#202020]/10">
              <div
                className="h-full bg-[#202020] transition-all duration-300"
                style={{ width: `${shippingProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center bg-[#F5F5F5] text-[#888888]">
                <ShoppingBag className="h-6 w-6" strokeWidth={1.5} />
              </div>
              <h3 className="mt-5 text-[16px] font-medium text-[#202020]">
                Your bag is currently empty
              </h3>
              <p className="mt-2 max-w-[260px] text-[13px] leading-relaxed text-[#888888]">
                Explore heavyweight organic tees, French terry layers, and everyday workspace objects.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 h-11 bg-[#202020] px-6 text-[13px] font-medium text-white transition-colors hover:bg-[#353535]"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#202020]/10">
              {cart.items.map((item) => (
                <li key={item.key} className="flex gap-4 py-5 first:pt-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectProductSlug(item.slug);
                    }}
                    className="h-24 w-24 shrink-0 overflow-hidden bg-[#F5F5F5]"
                    aria-label={`View ${item.name}`}
                  >
                    <StudioProductImage
                      src={item.imageSrc}
                      alt={`${item.name} in ${item.colorName}`}
                      dyeSpec={item.dyeSpec}
                      colorHex={item.colorHex}
                    />
                  </button>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProductSlug(item.slug);
                          }}
                          className="truncate text-left text-[14px] font-medium text-[#202020] hover:underline underline-offset-4"
                        >
                          {item.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => cart.removeItem(item.key)}
                          aria-label={`Remove ${item.name} from bag`}
                          className="p-1 text-[#888888] transition-colors hover:text-[#202020]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-1 flex items-center gap-1.5 text-[12px] text-[#888888]">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: item.colorHex }}
                          aria-hidden="true"
                        />
                        <span>{item.colorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>Size {item.size}</span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center border border-[#202020]/15">
                        <button
                          type="button"
                          onClick={() => cart.updateQuantity(item.key, item.quantity - 1)}
                          aria-label="Decrease item quantity"
                          className="flex h-8 w-8 items-center justify-center text-[#202020] hover:bg-[#F5F5F5]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center tabular-nums text-[13px] font-medium text-[#202020]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => cart.updateQuantity(item.key, item.quantity + 1)}
                          aria-label="Increase item quantity"
                          className="flex h-8 w-8 items-center justify-center text-[#202020] hover:bg-[#F5F5F5]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="tabular-nums text-[14px] font-medium text-[#202020]">
                        ${(item.price * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer Totals */}
        {cart.items.length > 0 && (
          <div className="border-t border-[#202020]/10 bg-white px-6 py-5">
            <div className="space-y-2 text-[13px]">
              <div className="flex items-center justify-between text-[#888888]">
                <span>Subtotal</span>
                <span className="tabular-nums text-[#202020]">
                  ${cart.subtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#888888]">
                <span>Estimated Shipping</span>
                <span className="tabular-nums text-[#202020]">
                  {cart.shipping === 0 ? 'Free' : `$${cart.shipping.toFixed(2)}`}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#202020]/10 pt-2.5 text-[15px] font-medium text-[#202020]">
                <span>Total</span>
                <span className="tabular-nums">${cart.total.toFixed(2)}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onViewFullCart}
                className="flex h-12 w-full items-center justify-center gap-2 bg-[#202020] text-[14px] font-medium text-white transition-colors hover:bg-[#353535]"
              >
                <span>Checkout & Full Bag</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-10 w-full text-[13px] text-[#888888] transition-colors hover:text-[#202020]"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
