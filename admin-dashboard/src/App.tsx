import { Loader2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminApp } from './AdminApp';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import type { AdminRouteSection } from './types/admin';

const VALID_SECTIONS = new Set<AdminRouteSection>([
  'dashboard',
  'products',
  'categories',
  'orders',
  'payments',
  'customers',
  'users',
  'email',
  'reports',
  'analytics',
  'account',
  'settings',
  'security',
  'help',
]);

export type ProductSubRoute =
  | { mode: 'list' }
  | { mode: 'new' }
  | { mode: 'edit'; productId: string };

type AuthView = 'login' | 'register' | 'forgot-password' | 'reset-password';

interface ParsedRoute {
  authView: AuthView | null;
  section: AdminRouteSection;
  productSubRoute: ProductSubRoute;
  queryToken: string;
  queryInvite: string;
}

function parseRouteFromLocation(): ParsedRoute {
  const rawHash = window.location.hash.replace(/^#/, '');
  const source = rawHash || window.location.pathname;
  const [pathOnly, queryString = ''] = source.split('?');
  const params = new URLSearchParams(queryString || window.location.search);
  const queryToken = params.get('token') ?? '';
  const queryInvite = params.get('invite') ?? '';

  const cleaned = pathOnly.replace(/^\/admin\/?/, '').replace(/^\//, '');
  const segments = cleaned.split('/').filter(Boolean);
  const firstSegment = segments[0];

  if (
    firstSegment === 'login' ||
    firstSegment === 'register' ||
    firstSegment === 'forgot-password' ||
    firstSegment === 'reset-password'
  ) {
    return {
      authView: firstSegment,
      section: 'dashboard',
      productSubRoute: { mode: 'list' },
      queryToken,
      queryInvite,
    };
  }

  if (firstSegment === 'products') {
    if (segments[1] === 'new') {
      return { authView: null, section: 'products', productSubRoute: { mode: 'new' }, queryToken, queryInvite };
    }
    if (segments[1] && segments[2] === 'edit') {
      return {
        authView: null,
        section: 'products',
        productSubRoute: { mode: 'edit', productId: decodeURIComponent(segments[1]) },
        queryToken,
        queryInvite,
      };
    }
    return { authView: null, section: 'products', productSubRoute: { mode: 'list' }, queryToken, queryInvite };
  }

  if (firstSegment && VALID_SECTIONS.has(firstSegment as AdminRouteSection)) {
    return {
      authView: null,
      section: firstSegment as AdminRouteSection,
      productSubRoute: { mode: 'list' },
      queryToken,
      queryInvite,
    };
  }
  return { authView: null, section: 'dashboard', productSubRoute: { mode: 'list' }, queryToken, queryInvite };
}

const STOREFRONT_URL =
  (import.meta.env.VITE_STOREFRONT_URL as string | undefined) ?? 'http://localhost:3000/';

function AdminRouterShell() {
  const { isAuthenticated, isInitializing } = useAuth();
  const [route, setRoute] = useState<ParsedRoute>(() => parseRouteFromLocation());

  useEffect(() => {
    const syncRoute = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const pushPath = useCallback((nextPath: string, nextRoute: ParsedRoute) => {
    setRoute(nextRoute);
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateAuth = useCallback(
    (authView: AuthView) => {
      pushPath(`/admin/${authView}`, {
        authView,
        section: 'dashboard',
        productSubRoute: { mode: 'list' },
        queryToken: '',
        queryInvite: '',
      });
    },
    [pushPath]
  );

  const handleNavigateSection = useCallback(
    (section: AdminRouteSection) => {
      const nextPath = section === 'dashboard' ? '/admin' : `/admin/${section}`;
      pushPath(nextPath, {
        authView: null,
        section,
        productSubRoute: { mode: 'list' },
        queryToken: '',
        queryInvite: '',
      });
    },
    [pushPath]
  );

  const handleNavigateProductSubRoute = useCallback(
    (productSubRoute: ProductSubRoute) => {
      const nextPath =
        productSubRoute.mode === 'new'
          ? '/admin/products/new'
          : productSubRoute.mode === 'edit'
            ? `/admin/products/${encodeURIComponent(productSubRoute.productId)}/edit`
            : '/admin/products';
      pushPath(nextPath, {
        authView: null,
        section: 'products',
        productSubRoute,
        queryToken: '',
        queryInvite: '',
      });
    },
    [pushPath]
  );

  const handleExitToStorefront = useCallback(() => {
    window.open(STOREFRONT_URL, '_blank', 'noopener,noreferrer');
  }, []);

  // Enforce route protection: unauthenticated -> /admin/login; authenticated on auth page -> /admin
  useEffect(() => {
    if (isInitializing) return;
    if (!isAuthenticated && !route.authView) {
      navigateAuth('login');
    } else if (
      isAuthenticated &&
      (route.authView === 'login' || route.authView === 'register')
    ) {
      handleNavigateSection('dashboard');
    }
  }, [isInitializing, isAuthenticated, route.authView, navigateAuth, handleNavigateSection]);

  if (isInitializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F0F1F5] text-[#171717]">
        <Loader2 className="h-7 w-7 animate-spin text-[#2799E8]" />
        <p className="mt-3 text-[13px] font-medium text-[#888888]">
          Verifying administrator session...
        </p>
      </div>
    );
  }

  if (route.authView === 'login' || (!isAuthenticated && !route.authView)) {
    return (
      <LoginPage
        onSuccess={() => handleNavigateSection('dashboard')}
        onNavigateRegister={() => navigateAuth('register')}
        onNavigateForgotPassword={() => navigateAuth('forgot-password')}
      />
    );
  }

  if (route.authView === 'register') {
    return (
      <RegisterPage
        initialInviteCode={route.queryInvite}
        onNavigateLogin={() => navigateAuth('login')}
      />
    );
  }

  if (route.authView === 'forgot-password') {
    return (
      <ForgotPasswordPage
        onNavigateLogin={() => navigateAuth('login')}
        onNavigateResetPassword={() => navigateAuth('reset-password')}
      />
    );
  }

  if (route.authView === 'reset-password') {
    return (
      <ResetPasswordPage
        initialToken={route.queryToken}
        onNavigateLogin={() => navigateAuth('login')}
      />
    );
  }

  return (
    <AdminApp
      activeSection={route.section}
      productSubRoute={route.productSubRoute}
      onNavigateSection={handleNavigateSection}
      onNavigateProductSubRoute={handleNavigateProductSubRoute}
      onExitToStorefront={handleExitToStorefront}
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AdminRouterShell />
    </AuthProvider>
  );
}
