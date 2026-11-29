import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileBarChart2,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingCart,
  Tags,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type {
  AdminCustomer,
  AdminNotification,
  AdminOrder,
  AdminProduct,
  AdminRouteSection,
} from '../types/admin';

interface NavGroup {
  title: string;
  items: {
    id: AdminRouteSection;
    label: string;
    icon: typeof LayoutDashboard;
    permission?: string;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'MAIN MENU',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard:view' },
      { id: 'products', label: 'Products', icon: Package, permission: 'products:read' },
      { id: 'categories', label: 'Category', icon: Tags, permission: 'categories:read' },
      { id: 'orders', label: 'Orders', icon: ShoppingCart, permission: 'orders:read' },
      { id: 'payments', label: 'Payments', icon: CreditCard, permission: 'payments:read' },
      { id: 'customers', label: 'Customers', icon: Users, permission: 'customers:read' },
    ],
  },
  {
    title: 'OTHER',
    items: [
      { id: 'email', label: 'Email', icon: Mail, permission: 'settings:manage' },
      { id: 'reports', label: 'Reports', icon: FileBarChart2, permission: 'reports:view' },
      { id: 'analytics', label: 'Analytics', icon: BarChart3, permission: 'reports:view' },
      { id: 'users', label: 'Team & Access', icon: ShieldCheck, permission: 'users:manage' },
      { id: 'account', label: 'Account', icon: UserCircle },
    ],
  },
  {
    title: 'SUPPORT',
    items: [
      { id: 'settings', label: 'Settings', icon: Settings, permission: 'settings:manage' },
      { id: 'security', label: 'Security', icon: Shield },
      { id: 'help', label: 'Help', icon: HelpCircle },
    ],
  },
];

interface AdminLayoutProps {
  activeSection: AdminRouteSection;
  onNavigateSection: (section: AdminRouteSection) => void;
  onExitToStorefront: () => void;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  products: AdminProduct[];
  orders: AdminOrder[];
  customers: AdminCustomer[];
  notifications: AdminNotification[];
  onMarkAllNotificationsRead: () => void;
  onSelectNotification: (notification: AdminNotification) => void;
  children: ReactNode;
}

export function AdminLayout({
  activeSection,
  onNavigateSection,
  onExitToStorefront,
  globalSearch,
  onGlobalSearchChange,
  products,
  orders,
  customers,
  notifications,
  onMarkAllNotificationsRead,
  onSelectNotification,
  children,
}: AdminLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const { user, hasPermission, logout } = useAuth();

  const userInitials = useMemo(() => {
    const name = user?.full_name?.trim() || 'Admin';
    return (
      name
        .split(' ')
        .map((part) => part[0] ?? '')
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'AD'
    );
  }, [user?.full_name]);

  const visibleNavGroups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => !item.permission || hasPermission(item.permission)
        ),
      })).filter((group) => group.items.length > 0),
    [hasPermission]
  );

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const unreadCount = notifications.filter((item) => !item.read).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
        setNotificationsOpen(false);
        setProfileMenuOpen(false);
        setSearchFocused(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const quickSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const matchedProducts = products
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .slice(0, 3)
      .map((p) => ({
        id: `prod-${p.id}`,
        title: p.name,
        subtitle: `Product · ${p.sku} · $${p.price.toFixed(2)}`,
        section: 'products' as AdminRouteSection,
      }));
    const matchedOrders = orders
      .filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.productSummary.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .map((o) => ({
        id: `ord-${o.id}`,
        title: `Order ${o.orderNumber} — ${o.customerName}`,
        subtitle: `Order · ${o.productSummary} · $${o.totalAmount.toFixed(2)}`,
        section: 'orders' as AdminRouteSection,
      }));
    const matchedCustomers = customers
      .filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q))
      .slice(0, 2)
      .map((c) => ({
        id: `cust-${c.id}`,
        title: c.name,
        subtitle: `Customer · ${c.email} · ${c.totalOrders} orders`,
        section: 'customers' as AdminRouteSection,
      }));
    return [...matchedProducts, ...matchedOrders, ...matchedCustomers];
  }, [globalSearch, products, orders, customers]);

  const handleSelectNav = (section: AdminRouteSection) => {
    setMobileDrawerOpen(false);
    onNavigateSection(section);
  };

  const renderSidebarContent = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed;
    return (
      <div className="flex h-full flex-col bg-white">
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b border-[#E0E0E0] px-3 ${
            collapsed ? 'justify-center' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectNav('dashboard')}
            className="flex items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2799E8]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#171717] text-white">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2.5" y="2.5" width="19" height="19" stroke="currentColor" strokeWidth="1.75" />
                <path
                  d="M8.5 7V17M8.5 12L15.5 7M11.2 10.1L15.8 17"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="square"
                />
              </svg>
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold tracking-tight text-[#171717]">
                  Minimal Store
                </span>
                <span className="block truncate text-[11px] font-medium text-[#888888]">
                  KOVA Admin
                </span>
              </span>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#888888] hover:bg-[#F0F1F5] hover:text-[#171717]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden h-7 w-7 items-center justify-center rounded-lg border border-[#E0E0E0] text-[#888888] transition-colors hover:bg-[#F0F1F5] hover:text-[#171717] md:inline-flex"
            >
              {collapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronLeft className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav
          aria-label="Admin sidebar navigation"
          className="flex-1 space-y-3.5 overflow-y-auto px-2.5 py-3.5"
        >
          {visibleNavGroups.map((group, groupIdx) => (
            <div
              key={group.title}
              className={groupIdx > 0 ? 'border-t border-[#E0E0E0]/80 pt-3.5' : ''}
            >
              {!collapsed && (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-[0.08em] text-[#888888]">
                  {group.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectNav(item.id)}
                        title={collapsed ? item.label : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                          collapsed ? 'justify-center px-2' : ''
                        } ${
                          isActive
                            ? 'bg-[#E8F4FC] font-medium text-[#2799E8]'
                            : 'font-normal text-[#171717]/80 hover:bg-[#F0F1F5] hover:text-[#171717]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-[#2799E8]' : 'text-[#888888]'
                          }`}
                          strokeWidth={1.8}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom Storefront Link */}
        <div className="border-t border-[#E0E0E0] p-2.5">
          <button
            type="button"
            onClick={onExitToStorefront}
            title={collapsed ? 'Back to Storefront' : undefined}
            className={`flex w-full items-center gap-2 rounded-lg border border-[#E0E0E0] px-2.5 py-2 text-[12px] font-medium text-[#171717] transition-colors hover:bg-[#F0F1F5] ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#888888]" />
            {!collapsed && <span>View Storefront</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="flex min-h-screen bg-[#F0F1F5] text-[#171717]"
      style={{ fontFamily: '"Inter", "DM Sans", sans-serif' }}
    >
      {/* Desktop / Tablet Sticky Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E0E0E0] bg-white transition-[width] duration-200 md:sticky md:top-0 md:block md:h-screen ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[220px] lg:w-[240px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-[#171717]/40 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-[248px] max-w-[85vw] border-r border-[#E0E0E0] bg-white shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Search & Utility Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E0E0E0] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open sidebar navigation"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E0E0E0] text-[#171717] hover:bg-[#F0F1F5] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div ref={searchContainerRef} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
              <input
                type="search"
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  onGlobalSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search products, orders, customers..."
                aria-label="Search products, orders, customers"
                className="h-10 w-full rounded-lg border border-[#E0E0E0] bg-[#F0F1F5]/55 pl-10 pr-4 text-[13px] text-[#171717] placeholder:text-[#888888] transition-colors focus:border-[#2799E8] focus:bg-white focus:outline-none"
              />

              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-xl border border-[#E0E0E0] bg-white shadow-xl">
                  {quickSearchResults.length === 0 ? (
                    <p className="px-4 py-3 text-[12px] text-[#888888]">
                      No matching products, orders, or customers for &ldquo;{globalSearch}&rdquo;.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#E0E0E0]/70">
                      {quickSearchResults.map((result) => (
                        <li key={result.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              onNavigateSection(result.section);
                            }}
                            className="flex w-full flex-col px-4 py-2.5 text-left transition-colors hover:bg-[#E8F4FC]/60"
                          >
                            <span className="text-[13px] font-medium text-[#171717]">
                              {result.title}
                            </span>
                            <span className="text-[11px] text-[#888888]">{result.subtitle}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#171717] transition-colors hover:bg-[#F0F1F5]"
              >
                <Bell className="h-4 w-4" strokeWidth={1.8} />
                {unreadCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#2799E8]" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-40 w-80 overflow-hidden rounded-xl border border-[#E0E0E0] bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#E0E0E0] px-4 py-3">
                    <span className="text-[13px] font-semibold text-[#171717]">Notifications</span>
                    <button
                      type="button"
                      onClick={onMarkAllNotificationsRead}
                      className="text-[12px] font-medium text-[#2799E8] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <ul className="divide-y divide-[#E0E0E0]/70">
                    {notifications.map((notif) => (
                      <li key={notif.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectNotification(notif);
                            setNotificationsOpen(false);
                          }}
                          className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-[#F0F1F5] ${
                            notif.read ? 'opacity-75' : 'bg-[#E8F4FC]/35'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] font-semibold text-[#171717]">
                              {notif.title}
                            </span>
                            {!notif.read && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-[#2799E8]" />
                            )}
                          </div>
                          <span className="text-[12px] text-[#888888]">{notif.message}</span>
                          <span className="mt-0.5 text-[11px] text-[#888888]">{notif.timeAgo}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Admin Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotificationsOpen(false);
                }}
                aria-label="Open admin profile menu"
                className="flex items-center gap-2.5 rounded-lg border border-[#E0E0E0] bg-white py-1.5 pl-1.5 pr-3 transition-colors hover:bg-[#F0F1F5]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2799E8] text-[12px] font-semibold text-white">
                  {userInitials}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-[12px] font-semibold leading-none text-[#171717]">
                    {user?.full_name ?? 'Administrator'}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-none text-[#888888]">
                    {user?.role ?? 'STAFF'}
                  </span>
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-12 z-40 w-52 overflow-hidden rounded-xl border border-[#E0E0E0] bg-white py-1 shadow-xl">
                  <div className="border-b border-[#E0E0E0] px-4 py-2">
                    <p className="truncate text-[12px] font-semibold text-[#171717]">
                      {user?.email}
                    </p>
                    <p className="text-[11px] text-[#888888]">{user?.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onNavigateSection('account');
                    }}
                    className="block w-full px-4 py-2 text-left text-[13px] text-[#171717] hover:bg-[#F0F1F5]"
                  >
                    Account Profile
                  </button>
                  {hasPermission('settings:manage') && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onNavigateSection('settings');
                      }}
                      className="block w-full px-4 py-2 text-left text-[13px] text-[#171717] hover:bg-[#F0F1F5]"
                    >
                      Store Settings
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onExitToStorefront();
                    }}
                    className="block w-full border-t border-[#E0E0E0] px-4 py-2 text-left text-[13px] font-medium text-[#2799E8] hover:bg-[#E8F4FC]/50"
                  >
                    View Storefront
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void logout();
                    }}
                    className="flex w-full items-center gap-2 border-t border-[#E0E0E0] px-4 py-2 text-left text-[13px] font-medium text-[#C24141] hover:bg-[#E66B6B]/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
