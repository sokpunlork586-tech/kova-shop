import type { Category } from '../types/product';
import type { ActiveModalType } from './UtilityModals';

interface FooterProps {
  onSelectCategory: (category: Category) => void;
  onOpenJournal: () => void;
  onOpenModal: (modal: ActiveModalType) => void;
}

export function Footer({
  onSelectCategory,
  onOpenJournal,
  onOpenModal,
}: FooterProps) {
  return (
    <footer className="border-t border-[#202020]/10 bg-[#FAFAFA] text-[#202020]">
      <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-10 lg:py-16">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4 lg:gap-12">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-1">
            <div className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-[0.22em] text-[#202020]">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2.5" y="2.5" width="19" height="19" stroke="currentColor" strokeWidth="1.75" />
                <path d="M8.5 7V17M8.5 12L15.5 7M11.2 10.1L15.8 17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
              </svg>
              <span>KOVA</span>
            </div>
            <p className="mt-4 max-w-[240px] text-[13px] leading-relaxed text-[#888888]">
              Minimalist clothing and everyday objects made from organic cotton, walnut, and waxed canvas.
            </p>
          </div>

          {/* Shop Column */}
          <div>
            <h3 className="text-[13px] font-medium text-[#202020]">Collection</h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#888888]">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('Men')}
                  className="transition-colors hover:text-[#202020]"
                >
                  Men
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('Women')}
                  className="transition-colors hover:text-[#202020]"
                >
                  Women
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('Objects')}
                  className="transition-colors hover:text-[#202020]"
                >
                  Objects
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenJournal}
                  className="transition-colors hover:text-[#202020]"
                >
                  Journal
                </button>
              </li>
            </ul>
          </div>

          {/* Customer Care Column */}
          <div>
            <h3 className="text-[13px] font-medium text-[#202020]">Support</h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#888888]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('about')}
                  className="transition-colors hover:text-[#202020]"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('contact')}
                  className="transition-colors hover:text-[#202020]"
                >
                  Contact
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('help')}
                  className="transition-colors hover:text-[#202020]"
                >
                  Help Center
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('shipping')}
                  className="transition-colors hover:text-[#202020]"
                >
                  Shipping & Returns
                </button>
              </li>
            </ul>
          </div>

          {/* Legal & Social */}
          <div>
            <h3 className="text-[13px] font-medium text-[#202020]">Studio & Legal</h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#888888]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('privacy')}
                  className="transition-colors hover:text-[#202020]"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('terms')}
                  className="transition-colors hover:text-[#202020]"
                >
                  Terms & Conditions
                </button>
              </li>
              <li className="pt-1">
                <div className="flex items-center gap-4 text-[13px] text-[#202020]/75">
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noreferrer"
                    className="transition-colors hover:text-[#202020]"
                  >
                    Instagram
                  </a>
                  <a
                    href="https://pinterest.com"
                    target="_blank"
                    rel="noreferrer"
                    className="transition-colors hover:text-[#202020]"
                  >
                    Pinterest
                  </a>
                  <a
                    href="https://x.com"
                    target="_blank"
                    rel="noreferrer"
                    className="transition-colors hover:text-[#202020]"
                  >
                    X
                  </a>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[#202020]/8 pt-7 text-[12px] text-[#888888] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} KOVA Studio LLC. All rights reserved.</p>
          <p>Crafted with organic materials in Porto & Lancaster.</p>
        </div>
      </div>
    </footer>
  );
}
