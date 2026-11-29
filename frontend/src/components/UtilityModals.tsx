import { Check, LogOut, Package, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { HELP_TOPICS, PRODUCTS } from '../data/products';
import { SCHEMA_LIMITS } from '../firebase';
import { submitContactMessage } from '../services/api';
import { cancelOrderInFirestore, subscribeToUserOrders } from '../services/firestoreService';
import type { Product, StoredOrderSummary, UserSession } from '../types/product';
import { StudioProductImage } from './StudioProductImage';

export type ActiveModalType =
  | null
  | 'search'
  | 'login'
  | 'help'
  | 'contact'
  | 'about'
  | 'shipping'
  | 'privacy'
  | 'terms';

interface UtilityModalsProps {
  activeModal: ActiveModalType;
  user: UserSession | null;
  profileReady: boolean;
  authLoading: boolean;
  authError: string | null;
  onClose: () => void;
  onSignInWithGoogle: () => Promise<boolean>;
  onLogout: () => Promise<void>;
  onClearAuthError: () => void;
  onSelectProduct: (product: Product) => void;
}

export function UtilityModals({
  activeModal,
  user,
  profileReady,
  authLoading,
  authError,
  onClose,
  onSignInWithGoogle,
  onLogout,
  onClearAuthError,
  onSelectProduct,
}: UtilityModalsProps) {
  const [searchInput, setSearchInput] = useState('');

  const [orders, setOrders] = useState<StoredOrderSummary[]>([]);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [orderActionError, setOrderActionError] = useState<string | null>(null);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('Sizing & Product Inquiry');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactTicket, setContactTicket] = useState<string | null>(null);

  useEffect(() => {
    if (!activeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, onClose]);

  useEffect(() => {
    if (activeModal === 'search') {
      setSearchInput('');
    }
    if (activeModal === 'contact') {
      setContactTicket(null);
      setContactError(null);
      if (user) {
        setContactName(user.name);
        setContactEmail(user.email);
      }
    }
    if (activeModal === 'login') {
      setOrderActionError(null);
      onClearAuthError();
    }
  }, [activeModal, user, onClearAuthError]);

  // Attach real-time orders listener ONLY when authenticated, profile synced, and viewing Account modal
  useEffect(() => {
    if (activeModal !== 'login' || !profileReady || !user?.uid) {
      return;
    }

    const unsubscribe = subscribeToUserOrders(user.uid, (nextOrders) => {
      setOrders(nextOrders);
    });

    return () => {
      unsubscribe();
    };
  }, [activeModal, profileReady, user?.uid]);

  const searchResults = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return PRODUCTS.slice(0, 6);
    return PRODUCTS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.colorName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.subcategory.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [searchInput]);

  if (!activeModal) return null;

  const handleGoogleSignIn = async () => {
    const ok = await onSignInWithGoogle();
    if (ok) {
      onClose();
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setOrderActionError(null);
    setCancellingOrderId(orderId);
    try {
      await cancelOrderInFirestore(orderId);
    } catch {
      setOrderActionError('Unable to cancel this order right now. Please try again.');
    } finally {
      setCancellingOrderId(null);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.includes('@') || !contactMessage.trim()) return;
    setContactSubmitting(true);
    setContactError(null);
    try {
      const res = await submitContactMessage(
        {
          name: contactName.trim(),
          email: contactEmail.trim(),
          subject: contactSubject,
          message: contactMessage.trim(),
        },
        profileReady ? user?.uid : null
      );
      setContactTicket(res.ticketId);
      setContactMessage('');
    } catch {
      setContactError('Unable to submit your message right now. Please try again.');
    } finally {
      setContactSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#202020]/40 backdrop-blur-[1px]"
      />

      {/* SEARCH OVERLAY */}
      {activeModal === 'search' && (
        <div className="relative z-10 w-full max-w-2xl bg-white p-6 shadow-2xl sm:p-8">
          <div className="flex items-center justify-between border-b border-[#202020]/15 pb-3">
            <div className="flex flex-1 items-center gap-3">
              <Search className="h-5 w-5 text-[#888888]" strokeWidth={1.75} />
              <input
                type="search"
                autoFocus
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search tees, crewnecks, walnut tray, colors..."
                aria-label="Search entire catalog"
                className="w-full bg-transparent text-[16px] text-[#202020] placeholder:text-[#888888] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="ml-3 inline-flex h-9 w-9 items-center justify-center text-[#202020] hover:opacity-65"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5">
            <p className="text-[12px] text-[#888888]">
              {searchInput.trim()
                ? `${searchResults.length} matching ${searchResults.length === 1 ? 'item' : 'items'}`
                : 'Popular Essentials'}
            </p>

            {searchResults.length === 0 ? (
              <p className="py-10 text-center text-[14px] text-[#888888]">
                No items matched &ldquo;{searchInput.trim()}&rdquo;. Try &ldquo;Port&rdquo;, &ldquo;Bone&rdquo;, &ldquo;Crewneck&rdquo;, or &ldquo;Tote&rdquo;.
              </p>
            ) : (
              <div className="mt-3 grid max-h-[60vh] grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
                {searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectProduct(item);
                    }}
                    className="flex items-center gap-3.5 border border-[#202020]/8 p-2.5 text-left transition-colors hover:border-[#202020]/30 hover:bg-[#F5F5F5]/60"
                  >
                    <div className="h-16 w-16 shrink-0 bg-[#F5F5F5]">
                      <StudioProductImage
                        src={item.imageSrc}
                        alt={item.name}
                        dyeSpec={item.dyeSpec}
                        colorHex={item.colorHex}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-[#202020]">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#888888]">
                        {item.category} · {item.colorName}
                      </p>
                      <p className="mt-1 tabular-nums text-[13px] text-[#202020]">
                        ${(item.salePrice ?? item.price).toFixed(2)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* LOGIN / ACCOUNT MODAL (Firebase Google Authentication + Order History) */}
      {activeModal === 'login' && (
        <div className="relative z-10 max-h-[85vh] w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-medium text-[#202020]">
              {user ? 'Your Account' : 'Sign In'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account modal"
              className="inline-flex h-9 w-9 items-center justify-center text-[#202020] hover:opacity-65"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {user ? (
            <div className="mt-6 space-y-6">
              <div className="flex items-center gap-3.5 border border-[#202020]/10 bg-[#F5F5F5]/70 p-4">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#202020] text-[14px] font-medium text-white">
                    {user.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium text-[#202020]">{user.name}</p>
                  <p className="truncate text-[12px] text-[#888888]">{user.email}</p>
                </div>
              </div>

              {/* Firestore Order History */}
              <div>
                <div className="flex items-center justify-between border-b border-[#202020]/10 pb-2">
                  <h3 className="text-[13px] font-medium text-[#202020]">Order History</h3>
                  <span className="tabular-nums text-[12px] text-[#888888]">
                    {orders.length} {orders.length === 1 ? 'order' : 'orders'}
                  </span>
                </div>

                {orderActionError && (
                  <p className="mt-2 text-[12px] text-[#8B3A32]">{orderActionError}</p>
                )}

                {orders.length === 0 ? (
                  <div className="py-6 text-center">
                    <Package className="mx-auto h-5 w-5 text-[#888888]" strokeWidth={1.6} />
                    <p className="mt-2 text-[13px] text-[#888888]">
                      No orders placed yet. Your bag and future orders sync automatically.
                    </p>
                  </div>
                ) : (
                  <ul className="mt-3 divide-y divide-[#202020]/8">
                    {orders.map((order) => (
                      <li key={order.id} className="py-3 text-[13px]">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-medium text-[#202020]">{order.orderNumber}</span>
                          <span className="tabular-nums font-medium text-[#202020]">
                            ${order.total.toFixed(2)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[12px] text-[#888888]">
                          <span>
                            {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'} ·{' '}
                            {order.status === 'cancelled' ? 'Cancelled' : 'Confirmed'}
                          </span>
                          {order.status === 'confirmed' && (
                            <button
                              type="button"
                              disabled={cancellingOrderId === order.id}
                              onClick={() => handleCancelOrder(order.id)}
                              className="text-[12px] text-[#202020] underline underline-offset-4 hover:opacity-70 disabled:opacity-40"
                            >
                              {cancellingOrderId === order.id ? 'Cancelling...' : 'Cancel order'}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <button
                type="button"
                onClick={async () => {
                  await onLogout();
                  onClose();
                }}
                className="flex h-11 w-full items-center justify-center gap-2 border border-[#202020] text-[13px] font-medium text-[#202020] transition-colors hover:bg-[#202020] hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <p className="text-[14px] leading-relaxed text-[#202020]/75">
                Sign in with your Google account to sync your shopping bag across devices and keep
                your KOVA order history in one place.
              </p>

              {authError && <p className="text-[12px] text-[#8B3A32]">{authError}</p>}

              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="flex h-12 w-full items-center justify-center gap-3 bg-[#202020] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#353535] disabled:opacity-60"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1H12v2.92h5.35c-.23 1.47-1.69 4.31-5.35 4.31-3.22 0-5.85-2.67-5.85-5.96s2.63-5.96 5.85-5.96c1.83 0 3.06.78 3.76 1.45l2.56-2.48C16.68 3.84 14.55 2.9 12 2.9 6.97 2.9 2.9 6.97 2.9 12s4.07 9.1 9.1 9.1c5.25 0 8.73-3.69 8.73-8.89 0-.6-.06-1.05-.14-1.11h.76z"
                  />
                </svg>
                <span>{authLoading ? 'Signing in...' : 'Continue with Google'}</span>
              </button>

              <p className="text-center text-[12px] text-[#888888]">
                Guest browsing and shopping bag remain available without signing in.
              </p>
            </div>
          )}
        </div>
      )}

      {/* CONTACT US MODAL */}
      {activeModal === 'contact' && (
        <div className="relative z-10 w-full max-w-lg bg-white p-6 shadow-2xl sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-medium text-[#202020]">Contact Us</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close contact modal"
              className="inline-flex h-9 w-9 items-center justify-center text-[#202020] hover:opacity-65"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-1.5 text-[13px] text-[#888888]">
            Our studio team replies within one business day (Mon–Fri, 9am–6pm EST).
          </p>

          {contactTicket ? (
            <div className="mt-6 border border-[#202020]/10 bg-[#F5F5F5] p-6 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center bg-[#202020] text-white">
                <Check className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-[16px] font-medium text-[#202020]">
                Message Received
              </h3>
              <p className="mt-1.5 text-[13px] text-[#888888]">
                Reference {contactTicket}. We&rsquo;ve recorded your inquiry for {contactEmail}.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 h-10 bg-[#202020] px-6 text-[13px] font-medium text-white hover:bg-[#353535]"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="block text-[12px] font-medium text-[#202020]">
                    Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.nameMaxLength}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="mt-1.5 h-10 w-full border border-[#202020]/15 px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-[12px] font-medium text-[#202020]">
                    Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={SCHEMA_LIMITS.emailMaxLength}
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="mt-1.5 h-10 w-full border border-[#202020]/15 px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-[12px] font-medium text-[#202020]">
                  Topic
                </label>
                <select
                  id="contact-subject"
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  className="mt-1.5 h-10 w-full border border-[#202020]/15 bg-white px-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                >
                  <option>Sizing & Product Inquiry</option>
                  <option>Order Status & Shipping</option>
                  <option>Returns & Exchanges</option>
                  <option>Wholesale & Studio Press</option>
                </select>
              </div>

              <div>
                <label htmlFor="contact-msg" className="block text-[12px] font-medium text-[#202020]">
                  Message
                </label>
                <textarea
                  id="contact-msg"
                  required
                  rows={4}
                  maxLength={SCHEMA_LIMITS.messageMaxLength}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="mt-1.5 w-full border border-[#202020]/15 p-3 text-[13px] text-[#202020] focus:border-[#202020] focus:outline-none"
                />
              </div>

              {contactError && <p className="text-[12px] text-[#8B3A32]">{contactError}</p>}

              <button
                type="submit"
                disabled={contactSubmitting}
                className="h-11 w-full bg-[#202020] text-[14px] font-medium text-white transition-colors hover:bg-[#353535] disabled:opacity-60"
              >
                {contactSubmitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* HELP / SHIPPING / ABOUT / PRIVACY / TERMS MODAL */}
      {(activeModal === 'help' ||
        activeModal === 'shipping' ||
        activeModal === 'about' ||
        activeModal === 'privacy' ||
        activeModal === 'terms') && (
        <div className="relative z-10 max-h-[82vh] w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl sm:p-8">
          <div className="flex items-center justify-between border-b border-[#202020]/10 pb-4">
            <h2 className="text-[20px] font-medium text-[#202020]">
              {activeModal === 'help' && 'Help Center'}
              {activeModal === 'shipping' && 'Shipping & Returns'}
              {activeModal === 'about' && 'About KOVA'}
              {activeModal === 'privacy' && 'Privacy Policy'}
              {activeModal === 'terms' && 'Terms & Conditions'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="inline-flex h-9 w-9 items-center justify-center text-[#202020] hover:opacity-65"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 space-y-5 text-[14px] leading-relaxed text-[#202020]/80">
            {(activeModal === 'help' || activeModal === 'shipping') &&
              HELP_TOPICS.map((topic) => (
                <div key={topic.title} className="border-b border-[#202020]/8 pb-4 last:border-none">
                  <h3 className="text-[15px] font-medium text-[#202020]">{topic.title}</h3>
                  <p className="mt-1.5 text-[13px] text-[#202020]/75">{topic.content}</p>
                </div>
              ))}

            {activeModal === 'about' && (
              <>
                <p>
                  KOVA is an independent clothing and everyday objects studio dedicated to quiet,
                  enduring essentials. We design small, deliberate collections that outlast seasonal
                  trends—focusing on fabric weight, natural dye tones, and honest joinery.
                </p>
                <p>
                  Our garments are knitted and sewn with GOTS-certified organic cotton in Porto,
                  Portugal, while our workspace and carry objects are crafted in small runs by
                  woodworkers, ceramicists, and leather workshops in the United States.
                </p>
              </>
            )}

            {activeModal === 'privacy' && (
              <>
                <p>
                  We collect only the information necessary to fulfill your order, sync your
                  shopping bag, and answer support inquiries. We never sell or rent customer data to
                  third parties.
                </p>
                <p>
                  When signed in with Google, your profile, shopping bag, orders, and support
                  inquiries are stored privately in Firebase Firestore and accessible only to your
                  authenticated account.
                </p>
              </>
            )}

            {activeModal === 'terms' && (
              <>
                <p>
                  All prices are listed in USD. Orders are subject to availability and confirmed by
                  receipt upon checkout. Unworn items may be returned or exchanged within 30 days of
                  delivery.
                </p>
                <p>
                  Product photography and editorial copy are original property of KOVA Studio.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
