import { ArrowLeft, CreditCard, Minus, Plus, QrCode, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StudioProductImage } from '../components/StudioProductImage';
import { SCHEMA_LIMITS } from '../firebase';
import {
  FLAT_SHIPPING_RATE,
  FREE_SHIPPING_THRESHOLD,
  type CartController,
} from '../hooks/useCart';
import {
  createCheckoutOrder,
  fetchPaymentMethods,
  initializePayment,
} from '../services/paymentApi';
import type { UserSession } from '../types/product';
import type { PaymentMethodOption, PaymentMethodType } from '../types/payment';
import type { PaymentViewMode } from './PaymentResultPage';

interface CartPageProps {
  cart: CartController;
  user: UserSession | null;
  profileReady: boolean;
  onSignInWithGoogle: () => Promise<boolean>;
  onContinueShopping: () => void;
  onSelectProductSlug: (slug: string) => void;
  onNavigatePaymentView: (mode: PaymentViewMode, paymentRef: string) => void;
}

export function CartPage({
  cart,
  user,
  onSignInWithGoogle,
  onContinueShopping,
  onSelectProductSlug,
  onNavigatePaymentView,
}: CartPageProps) {
  const [email, setEmail] = useState(user?.email ?? '');
  const [fullName, setFullName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('Cambodia');

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoError, setPromoError] = useState('');

  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodType>('aba_payway');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (user) {
      setEmail((prev) => prev || user.email);
      setFullName((prev) => prev || user.name);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    void fetchPaymentMethods()
      .then((methods) => {
        if (active) {
          const enabledMethods = methods.filter((m) => m.enabled);
          setPaymentMethods(enabledMethods);
          if (enabledMethods.length > 0) {
            setSelectedMethod((current) =>
              enabledMethods.some((m) => m.id === current) ? current : enabledMethods[0].id
            );
          }
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Unable to load payment methods from database.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const promoRate =
    appliedPromo === 'KOVA10' ? 0.1 : appliedPromo === 'STUDIO15' ? 0.15 : 0;
  const previewDiscount = Number((cart.subtotal * promoRate).toFixed(2));
  const afterDiscount = Math.max(0, cart.subtotal - previewDiscount);
  const previewShipping =
    afterDiscount === 0 || afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_RATE;
  const previewTotal = Number((afterDiscount + previewShipping).toFixed(2));

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo('');
      setPromoError('');
      return;
    }
    if (code === 'KOVA10' || code === 'STUDIO15') {
      setAppliedPromo(code);
      setPromoError('');
    } else {
      setPromoError('Invalid promo code. Try KOVA10 or STUDIO15.');
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.items.length === 0 || submitting) return;

    if (
      !email.includes('@') ||
      !fullName.trim() ||
      !phone.trim() ||
      !address.trim() ||
      !city.trim() ||
      !province.trim() ||
      !postalCode.trim()
    ) {
      setErrorMessage('Please complete all required customer and shipping fields.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);
    try {
      const order = await createCheckoutOrder({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        province: province.trim(),
        postal_code: postalCode.trim(),
        country,
        payment_method: selectedMethod,
        promo_code: appliedPromo || undefined,
        items: cart.items.map((item) => ({
          product_id: item.productId,
          size: item.size,
          quantity: item.quantity,
        })),
      });

      const initialized = await initializePayment(order.payment_reference, selectedMethod);
      cart.clearCart();

      if (
        initialized.checkout_url &&
        initialized.checkout_url.startsWith('http') &&
        !initialized.sandbox_mode
      ) {
        window.location.href = initialized.checkout_url;
        return;
      }

      if (selectedMethod === 'cod') {
        onNavigatePaymentView('pending', initialized.payment_reference);
      } else {
        onNavigatePaymentView('sandbox', initialized.payment_reference);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to initialize your checkout right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#202020]/10 pb-5">
        <div>
          <h1 className="text-[24px] font-medium tracking-[-0.02em] text-[#202020] sm:text-[28px]">
            Shopping Bag & Checkout
          </h1>
          <p className="mt-1 text-[13px] text-[#888888] tabular-nums">
            {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} in your bag
          </p>
        </div>
        <button
          type="button"
          onClick={onContinueShopping}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#202020] hover:opacity-70"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Continue Shopping</span>
        </button>
      </div>

      {cart.items.length === 0 ? (
        <div className="py-20 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center bg-[#F5F5F5] text-[#888888]">
            <ShoppingBag className="h-6 w-6" strokeWidth={1.5} />
          </div>
          <h2 className="mt-5 text-[18px] font-medium text-[#202020]">Your bag is empty</h2>
          <p className="mx-auto mt-2 max-w-sm text-[14px] text-[#888888]">
            Add everyday essentials from our Men, Women, or Objects collections to get started.
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="mt-6 h-11 bg-[#202020] px-7 text-[14px] font-medium text-white transition-colors hover:bg-[#353535]"
          >
            Browse Collection
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left: Itemized Cart + Customer & Shipping + Payment Method */}
          <div className="space-y-8 lg:col-span-7">
            <div className="bg-[#F5F5F5] px-4 py-3 text-[13px] text-[#202020]">
              {cart.remainingForFreeShipping > 0 ? (
                <span>
                  Add{' '}
                  <strong className="tabular-nums font-medium">
                    ${cart.remainingForFreeShipping.toFixed(2)}
                  </strong>{' '}
                  more to unlock complimentary standard shipping (orders over $
                  {FREE_SHIPPING_THRESHOLD}).
                </span>
              ) : (
                <span>Your order qualifies for complimentary standard shipping.</span>
              )}
            </div>

            <ul className="divide-y divide-[#202020]/10 border-t border-b border-[#202020]/10">
              {cart.items.map((item) => (
                <li key={item.key} className="flex gap-4 py-5 sm:gap-6">
                  <button
                    type="button"
                    onClick={() => onSelectProductSlug(item.slug)}
                    className="h-24 w-24 shrink-0 overflow-hidden bg-[#F5F5F5] sm:h-28 sm:w-28"
                    aria-label={`View ${item.name}`}
                  >
                    <StudioProductImage
                      src={item.imageSrc}
                      alt={`${item.name} in ${item.colorName}`}
                      dyeSpec={item.dyeSpec}
                      colorHex={item.colorHex}
                    />
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectProductSlug(item.slug)}
                          className="text-left text-[15px] font-medium text-[#202020] underline-offset-4 hover:underline"
                        >
                          {item.name}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-[#888888]">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: item.colorHex }}
                              aria-hidden="true"
                            />
                            {item.colorName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Size {item.size}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">${item.price.toFixed(2)} each</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => cart.removeItem(item.key)}
                        aria-label={`Remove ${item.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center text-[#888888] transition-colors hover:text-[#202020]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center border border-[#202020]/15">
                        <button
                          type="button"
                          onClick={() => cart.updateQuantity(item.key, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="flex h-9 w-9 items-center justify-center text-[#202020] hover:bg-[#F5F5F5]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-10 text-center tabular-nums text-[13px] font-medium text-[#202020]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => cart.updateQuantity(item.key, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="flex h-9 w-9 items-center justify-center text-[#202020] hover:bg-[#F5F5F5]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="tabular-nums text-[15px] font-medium text-[#202020]">
                        ${(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: Customer, Shipping, Payment Method & Order Summary */}
          <div className="lg:col-span-5">
            <div className="border border-[#202020]/10 bg-[#FAFAFA] p-6 sm:p-8">
              <h2 className="text-[17px] font-medium text-[#202020]">Order Summary & Checkout</h2>

              {/* Promo Code */}
              <div className="mt-4">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code (e.g. KOVA10)"
                    aria-label="Promo code"
                    className="h-9 flex-1 border border-[#202020]/15 bg-white px-3 text-[12px] text-[#202020] focus:border-[#202020] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="h-9 border border-[#202020] bg-white px-4 text-[12px] font-medium text-[#202020] hover:bg-[#F5F5F5]"
                  >
                    Apply
                  </button>
                </div>
                {promoError && <p className="mt-1 text-[11px] text-[#8B3A32]">{promoError}</p>}
              </div>

              <div className="mt-5 space-y-2.5 border-b border-[#202020]/10 pb-5 text-[14px]">
                <div className="flex justify-between text-[#888888]">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-[#202020]">${cart.subtotal.toFixed(2)}</span>
                </div>
                {previewDiscount > 0 && (
                  <div className="flex justify-between text-[#2D8A5E]">
                    <span>Discount ({appliedPromo})</span>
                    <span className="tabular-nums">-${previewDiscount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#888888]">
                  <span>Shipping Fee</span>
                  <span className="tabular-nums text-[#202020]">
                    {previewShipping === 0 ? 'Free' : `$${previewShipping.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#202020]/10 pt-3 text-[16px] font-medium text-[#202020]">
                  <span>Total Amount</span>
                  <span className="tabular-nums">${previewTotal.toFixed(2)}</span>
                </div>
              </div>

              {!user && (
                <div className="mt-5 flex items-center justify-between gap-3 border border-[#202020]/10 bg-white px-4 py-3 text-[12px]">
                  <span className="text-[#888888]">Want to save this order to your account?</span>
                  <button
                    type="button"
                    onClick={() => void onSignInWithGoogle()}
                    className="whitespace-nowrap font-medium text-[#202020] underline underline-offset-4 hover:opacity-70"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}

              <form onSubmit={handleCheckout} className="mt-6 space-y-5">
                {/* A. Customer Information */}
                <div className="space-y-3">
                  <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#888888]">
                    Customer Information
                  </h3>
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-[12px] font-medium text-[#202020]"
                    >
                      Full Name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.fullNameMaxLength}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Sokha Chan"
                      className="mt-1 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="checkout-email"
                        className="block text-[12px] font-medium text-[#202020]"
                      >
                        Email
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        required
                        maxLength={SCHEMA_LIMITS.emailMaxLength}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="block text-[12px] font-medium text-[#202020]"
                      >
                        Phone Number
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        required
                        maxLength={40}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+855 12 345 678"
                        className="mt-1 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* B. Shipping Information */}
                <div className="space-y-3 border-t border-[#202020]/10 pt-4">
                  <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#888888]">
                    Shipping Information
                  </h3>
                  <div>
                    <label
                      htmlFor="checkout-address"
                      className="block text-[12px] font-medium text-[#202020]"
                    >
                      Address
                    </label>
                    <input
                      id="checkout-address"
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.addressMaxLength}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="148 Monivong Blvd"
                      className="mt-1 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="checkout-city"
                        className="block text-[12px] font-medium text-[#202020]"
                      >
                        City
                      </label>
                      <input
                        id="checkout-city"
                        type="text"
                        required
                        maxLength={SCHEMA_LIMITS.cityMaxLength}
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Phnom Penh"
                        className="mt-1 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="checkout-province"
                        className="block text-[12px] font-medium text-[#202020]"
                      >
                        Province
                      </label>
                      <input
                        id="checkout-province"
                        type="text"
                        required
                        maxLength={100}
                        value={province}
                        onChange={(e) => setProvince(e.target.value)}
                        placeholder="Phnom Penh"
                        className="mt-1 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="checkout-postal"
                        className="block text-[12px] font-medium text-[#202020]"
                      >
                        Postal Code
                      </label>
                      <input
                        id="checkout-postal"
                        type="text"
                        required
                        maxLength={SCHEMA_LIMITS.postalCodeMaxLength}
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="120000"
                        className="mt-1 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="checkout-country"
                        className="block text-[12px] font-medium text-[#202020]"
                      >
                        Country
                      </label>
                      <select
                        id="checkout-country"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="mt-1 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                      >
                        <option>Cambodia</option>
                        <option>United States</option>
                        <option>Canada</option>
                        <option>United Kingdom</option>
                        <option>European Union</option>
                        <option>Australia</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* D. Payment Method */}
                <div className="space-y-2.5 border-t border-[#202020]/10 pt-4">
                  <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#888888]">
                    Payment Method
                  </h3>
                  <div className="space-y-2">
                    {paymentMethods.map((method) => {
                      const active = selectedMethod === method.id;
                      const Icon =
                        method.id === 'khqr'
                          ? QrCode
                          : method.id === 'cod'
                            ? Truck
                            : CreditCard;
                      return (
                        <label
                          key={method.id}
                          className={`flex cursor-pointer items-start gap-3 border p-3 transition-colors ${
                            active
                              ? 'border-[#202020] bg-white'
                              : 'border-[#202020]/12 bg-white/60 hover:border-[#202020]/35'
                          }`}
                        >
                          <input
                            type="radio"
                            name="payment_method"
                            value={method.id}
                            checked={active}
                            onChange={() => setSelectedMethod(method.id)}
                            className="mt-1 accent-[#202020]"
                          />
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#202020]" />
                          <div className="min-w-0">
                            <span className="block text-[13px] font-medium text-[#202020]">
                              {method.label}
                            </span>
                            <span className="block text-[11px] text-[#888888]">
                              {method.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {errorMessage && (
                  <p className="text-[12px] font-medium text-[#8B3A32]">{errorMessage}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 h-12 w-full bg-[#202020] text-[14px] font-medium text-white transition-colors hover:bg-[#353535] disabled:opacity-60"
                >
                  {submitting
                    ? 'Initializing Payment...'
                    : `Place Order — $${previewTotal.toFixed(2)}`}
                </button>
                <p className="text-center text-[11px] text-[#888888]">
                  Prices & totals are verified server-side prior to gateway settlement.
                </p>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
