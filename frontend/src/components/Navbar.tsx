import { Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Category, UserSession } from '../types/product';

export type NavSection = 'home' | 'journal' | 'cart' | 'product';

interface NavbarProps {
  activeView: NavSection;
  activeCategory: Category;
  cartCount: number;
  user: UserSession | null;
  onGoHome: (category?: Category) => void;
  onOpenJournal: () => void;
  onOpenCartDrawer: () => void;
  onOpenSearch: () => void;
  onOpenLogin: () => void;
  onOpenHelp: () => void;
  onOpenContact: () => void;
}

const CENTER_CATEGORIES: Category[] = ['Men', 'Women', 'Objects'];

export function Navbar({
  activeView,
  activeCategory,
  cartCount,
  user,
  onGoHome,
  onOpenJournal,
  onOpenCartDrawer,
  onOpenSearch,
  onOpenLogin,
  onOpenHelp,
  onOpenContact,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  // Match the warm beige hero seamlessly at the top of Home; switch to crisp white on scroll or inner pages
  const isBeigeTop = activeView === 'home' && !scrolled && !mobileMenuOpen;

  const headerBgClass = isBeigeTop
    ? 'bg-[#C9A38F] border-b border-[#202020]/10'
    : 'bg-white/95 backdrop-blur-md border-b border-[#202020]/8';

  const handleCategoryClick = (category: Category) => {
    setMobileMenuOpen(false);
    onGoHome(category);
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors duration-200 ${headerBgClass}`}
    >
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        {/* Left: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center text-[#202020] transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onGoHome();
            }}
            className="inline-flex items-center gap-2.5 text-left text-[17px] font-semibold tracking-[0.22em] text-[#202020] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020]"
            aria-label="KOVA Home"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="2.5" y="2.5" width="19" height="19" stroke="currentColor" strokeWidth="1.75" />
              <path d="M8.5 7V17M8.5 12L15.5 7M11.2 10.1L15.8 17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
            </svg>
            <span>KOVA</span>
          </button>
        </div>

        {/* Center: Primary Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 lg:gap-9"
        >
          {CENTER_CATEGORIES.map((category) => {
            const isActive = activeView === 'home' && activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => handleCategoryClick(category)}
                className={`relative py-1 text-[14px] tracking-[0.01em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020] ${
                  isActive
                    ? 'font-medium text-[#202020]'
                    : 'font-normal text-[#202020]/75 hover:text-[#202020]'
                }`}
              >
                {category}
                <span
                  className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#202020] transition-transform duration-200 origin-left ${
                    isActive ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenJournal();
            }}
            className={`relative py-1 text-[14px] tracking-[0.01em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020] ${
              activeView === 'journal'
                ? 'font-medium text-[#202020]'
                : 'font-normal text-[#202020]/75 hover:text-[#202020]'
            }`}
          >
            Journal
            <span
              className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#202020] transition-transform duration-200 origin-left ${
                activeView === 'journal' ? 'scale-x-100' : 'scale-x-0'
              }`}
            />
          </button>
        </nav>

        {/* Right: Utility Links & Cart */}
        <div className="flex items-center gap-3 sm:gap-5 lg:gap-6 shrink-0">
          <div className="hidden lg:flex items-center gap-6 text-[13px] text-[#202020]/80">
            <button
              type="button"
              onClick={onOpenLogin}
              className="transition-colors hover:text-[#202020] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020]"
            >
              {user ? user.name.split(' ')[0] : 'Login'}
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="transition-colors hover:text-[#202020] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020]"
            >
              Help
            </button>
            <button
              type="button"
              onClick={onOpenContact}
              className="transition-colors hover:text-[#202020] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020]"
            >
              Contact Us
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search products"
              className="inline-flex h-10 w-10 items-center justify-center text-[#202020] transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={onOpenCartDrawer}
              aria-label={`Shopping bag, ${cartCount} items`}
              className="relative inline-flex h-10 items-center gap-1.5 px-2 text-[#202020] transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.75} />
              <span className="tabular-nums text-[13px] font-medium">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-[#202020]/10 bg-white px-5 pb-6 pt-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {CENTER_CATEGORIES.map((category) => {
              const isActive = activeView === 'home' && activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleCategoryClick(category)}
                  className={`flex h-11 items-center justify-between border-b border-[#202020]/6 text-left text-[15px] ${
                    isActive ? 'font-semibold text-[#202020]' : 'text-[#202020]/80'
                  }`}
                >
                  <span>{category}</span>
                  {isActive && <span className="text-xs text-[#888888]">Active</span>}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenJournal();
              }}
              className={`flex h-11 items-center justify-between border-b border-[#202020]/6 text-left text-[15px] ${
                activeView === 'journal' ? 'font-semibold text-[#202020]' : 'text-[#202020]/80'
              }`}
            >
              <span>Journal</span>
            </button>
          </nav>

          <div className="mt-5 grid grid-cols-3 gap-2 pt-1 text-[13px] text-[#202020]/80">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenLogin();
              }}
              className="h-11 border border-[#202020]/12 px-3 text-center font-medium text-[#202020] hover:bg-[#F5F5F5]"
            >
              {user ? user.name.split(' ')[0] : 'Login'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenHelp();
              }}
              className="h-11 border border-[#202020]/12 px-3 text-center font-medium text-[#202020] hover:bg-[#F5F5F5]"
            >
              Help
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenContact();
              }}
              className="h-11 border border-[#202020]/12 px-3 text-center font-medium text-[#202020] hover:bg-[#F5F5F5]"
            >
              Contact
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
