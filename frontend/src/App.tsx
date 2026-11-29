import { Check, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar, type NavSection } from './components/Navbar';
import { QuickViewModal } from './components/QuickViewModal';
import { ShoppingCart } from './components/ShoppingCart';
import { type ActiveModalType, UtilityModals } from './components/UtilityModals';
import { useFirebase } from './context/FirebaseContext';
import { PRODUCTS } from './data/products';
import { useCart } from './hooks/useCart';
import { CartPage } from './pages/CartPage';
import { Home } from './pages/Home';
import { JournalPage } from './pages/JournalPage';
import { PaymentResultPage, type PaymentViewMode } from './pages/PaymentResultPage';
import { ProductPage } from './pages/ProductPage';
import { fetchProducts } from './services/api';
import type { Category, Product, ProductSize, SortOption } from './types/product';

type RouteState =
  | { view: 'home' }
  | { view: 'product'; slug: string }
  | { view: 'cart' }
  | { view: 'journal' }
  | { view: 'payment'; mode: PaymentViewMode; paymentRef: string };

function parseHashRoute(): RouteState {
  const rawHash = window.location.hash.replace(/^#/, '');
  const [hashPath, hashQuery = ''] = rawHash.split('?');
  const refParam =
    new URLSearchParams(hashQuery).get('ref') ||
    new URLSearchParams(window.location.search).get('ref') ||
    '';

  if (hashPath === '/payment/success') {
    return { view: 'payment', mode: 'success', paymentRef: refParam };
  }
  if (hashPath === '/payment/failed') {
    return { view: 'payment', mode: 'failed', paymentRef: refParam };
  }
  if (hashPath === '/payment/pending') {
    return { view: 'payment', mode: 'pending', paymentRef: refParam };
  }
  if (hashPath === '/sandbox-payway') {
    return { view: 'payment', mode: 'sandbox', paymentRef: refParam };
  }
  if (hashPath.startsWith('/product/')) {
    const slug = decodeURIComponent(hashPath.slice('/product/'.length));
    if (slug) return { view: 'product', slug };
  }
  if (hashPath === '/cart') return { view: 'cart' };
  if (hashPath === '/journal') return { view: 'journal' };
  return { view: 'home' };
}

export default function App() {
  const {
    authReady,
    profileReady,
    user,
    authLoading,
    authError,
    signInWithGoogle,
    signOutUser,
    clearAuthError,
  } = useFirebase();

  const cart = useCart({
    userId: user?.uid ?? null,
    syncEnabled: authReady && profileReady && Boolean(user?.uid),
  });

  const [route, setRoute] = useState<RouteState>(() => parseHashRoute());
  const [activeCategory, setActiveCategory] = useState<Category>('Men');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState(false);

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);

  // Sync browser back/forward navigation with hash routes
  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Load filtered & sorted catalog through the API layer
  useEffect(() => {
    let active = true;
    setIsCatalogLoading(true);
    fetchProducts({
      category: activeCategory,
      search: searchQuery,
      sort: sortBy,
    })
      .then((items) => {
        if (active) {
          setCatalogProducts(items);
        }
      })
      .finally(() => {
        if (active) {
          setIsCatalogLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [activeCategory, searchQuery, sortBy]);

  const navigate = useCallback((next: RouteState) => {
    setRoute(next);
    const nextHash =
      next.view === 'payment'
        ? next.mode === 'sandbox'
          ? `#/sandbox-payway?ref=${encodeURIComponent(next.paymentRef)}`
          : `#/payment/${next.mode}?ref=${encodeURIComponent(next.paymentRef)}`
        : next.view === 'product'
          ? `#/product/${encodeURIComponent(next.slug)}`
          : next.view === 'cart'
            ? '#/cart'
            : next.view === 'journal'
              ? '#/journal'
              : '#/';
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleGoHome = useCallback(
    (category?: Category) => {
      const wasHome = route.view === 'home';
      if (category) {
        setActiveCategory(category);
        setSearchQuery('');
      }
      if (!wasHome) {
        navigate({ view: 'home' });
      } else if (category) {
        const el = document.getElementById('collection-catalog');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [navigate, route.view]
  );

  const handleSelectProduct = useCallback(
    (product: Product) => {
      setActiveCategory(product.category);
      navigate({ view: 'product', slug: product.slug });
    },
    [navigate]
  );

  const handleSelectProductSlug = useCallback(
    (slug: string) => {
      const found = PRODUCTS.find((p) => p.slug === slug || p.id === slug);
      if (found) {
        handleSelectProduct(found);
      }
    },
    [handleSelectProduct]
  );

  const handleNavigatePaymentView = useCallback(
    (mode: PaymentViewMode, paymentRef: string) => {
      navigate({ view: 'payment', mode, paymentRef });
    },
    [navigate]
  );

  const handleQuickAdd = useCallback(
    (product: Product, size: ProductSize) => {
      cart.addItem(product, size, 1);
    },
    [cart]
  );

  const activeProduct =
    route.view === 'product'
      ? PRODUCTS.find((p) => p.slug === route.slug || p.id === route.slug) ?? PRODUCTS[0]
      : null;

  const navSection: NavSection = route.view === 'payment' ? 'cart' : route.view;

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#202020]">
      <Navbar
        activeView={navSection}
        activeCategory={activeCategory}
        cartCount={cart.itemCount}
        user={user}
        onGoHome={handleGoHome}
        onOpenJournal={() => navigate({ view: 'journal' })}
        onOpenCartDrawer={() => setCartDrawerOpen(true)}
        onOpenSearch={() => setActiveModal('search')}
        onOpenLogin={() => setActiveModal('login')}
        onOpenHelp={() => setActiveModal('help')}
        onOpenContact={() => setActiveModal('contact')}
      />

      <main className="flex-1">
        {route.view === 'home' && (
          <Home
            activeCategory={activeCategory}
            onSelectCategory={(cat) => {
              setActiveCategory(cat);
              setSearchQuery('');
            }}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            onSortChange={setSortBy}
            products={catalogProducts}
            isLoading={isCatalogLoading}
            onSelectProduct={handleSelectProduct}
            onQuickView={setQuickViewProduct}
            onQuickAdd={handleQuickAdd}
            onOpenJournal={() => navigate({ view: 'journal' })}
          />
        )}

        {route.view === 'product' && activeProduct && (
          <ProductPage
            product={activeProduct}
            onBack={() => navigate({ view: 'home' })}
            onSelectCategory={(cat) => handleGoHome(cat)}
            onSelectProduct={handleSelectProduct}
            onQuickView={setQuickViewProduct}
            onAddToCart={cart.addItem}
            onOpenCart={() => setCartDrawerOpen(true)}
          />
        )}

        {route.view === 'cart' && (
          <CartPage
            cart={cart}
            user={user}
            profileReady={profileReady}
            onSignInWithGoogle={signInWithGoogle}
            onContinueShopping={() => navigate({ view: 'home' })}
            onSelectProductSlug={handleSelectProductSlug}
            onNavigatePaymentView={handleNavigatePaymentView}
          />
        )}

        {route.view === 'payment' && (
          <PaymentResultPage
            mode={route.mode}
            paymentReference={route.paymentRef}
            onNavigatePaymentView={handleNavigatePaymentView}
            onContinueShopping={() => navigate({ view: 'home' })}
            onBackToOrders={() => {
              setActiveModal('login');
              navigate({ view: 'home' });
            }}
          />
        )}

        {route.view === 'journal' && (
          <JournalPage
            onSelectProduct={handleSelectProduct}
            onBackToShop={() => navigate({ view: 'home' })}
          />
        )}
      </main>

      <Footer
        onSelectCategory={(cat) => handleGoHome(cat)}
        onOpenJournal={() => navigate({ view: 'journal' })}
        onOpenModal={setActiveModal}
      />

      {/* Slide-over Shopping Bag Drawer */}
      <ShoppingCart
        isOpen={cartDrawerOpen}
        cart={cart}
        onClose={() => setCartDrawerOpen(false)}
        onViewFullCart={() => {
          setCartDrawerOpen(false);
          navigate({ view: 'cart' });
        }}
        onSelectProductSlug={handleSelectProductSlug}
      />

      {/* Quick View Modal */}
      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onSelectProduct={handleSelectProduct}
        onAddToCart={cart.addItem}
      />

      {/* Search, Login, Help, Contact, Legal Modals */}
      <UtilityModals
        activeModal={activeModal}
        user={user}
        profileReady={profileReady}
        authLoading={authLoading}
        authError={authError}
        onClose={() => setActiveModal(null)}
        onSignInWithGoogle={signInWithGoogle}
        onLogout={signOutUser}
        onClearAuthError={clearAuthError}
        onSelectProduct={handleSelectProduct}
      />

      {/* Quiet Add-to-Bag Toast Feedback */}
      {cart.lastAddedMessage && !cartDrawerOpen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 flex max-w-sm items-center gap-3 border border-[#202020]/15 bg-[#202020] px-4 py-3 text-[13px] text-white shadow-xl"
        >
          <Check className="h-4 w-4 shrink-0 text-[#C9A38F]" />
          <span className="truncate">{cart.lastAddedMessage}</span>
          <button
            type="button"
            onClick={() => {
              cart.dismissToast();
              setCartDrawerOpen(true);
            }}
            className="ml-1 shrink-0 font-medium text-[#C9A38F] underline underline-offset-4 hover:text-white"
          >
            View Bag
          </button>
          <button
            type="button"
            onClick={cart.dismissToast}
            aria-label="Dismiss notification"
            className="shrink-0 p-0.5 text-white/60 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
