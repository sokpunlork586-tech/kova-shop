import { ArrowRight } from 'lucide-react';
import { CategoryTabs } from '../components/CategoryTabs';
import { Hero } from '../components/Hero';
import { ProductGrid } from '../components/ProductGrid';
import { ASSETS } from '../data/products';
import type { Category, Product, ProductSize, SortOption } from '../types/product';

interface HomeProps {
  activeCategory: Category;
  onSelectCategory: (category: Category) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  products: Product[];
  isLoading: boolean;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd: (product: Product, size: ProductSize) => void;
  onOpenJournal: () => void;
}

export function Home({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  products,
  isLoading,
  onSelectProduct,
  onQuickView,
  onQuickAdd,
  onOpenJournal,
}: HomeProps) {
  const scrollToCatalog = () => {
    const el = document.getElementById('collection-catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleExploreCategory = (category: Category) => {
    onSelectCategory(category);
    scrollToCatalog();
  };

  return (
    <div>
      <Hero
        onLearnMore={scrollToCatalog}
        onExploreCategory={handleExploreCategory}
      />

      <CategoryTabs
        activeCategory={activeCategory}
        onSelectCategory={onSelectCategory}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        sortBy={sortBy}
        onSortChange={onSortChange}
        resultCount={products.length}
      />

      <ProductGrid
        products={products}
        isLoading={isLoading}
        searchQuery={searchQuery}
        onClearFilters={() => {
          onSearchChange('');
          onSortChange('featured');
        }}
        onSelectProduct={onSelectProduct}
        onQuickView={onQuickView}
        onQuickAdd={onQuickAdd}
      />

      {/* Quiet Editorial Craftsmanship Band */}
      <section className="border-t border-[#202020]/10 bg-[#F5F5F5]/65">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-stretch gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-5">
            <span className="text-[12px] text-[#888888]">Studio Craft · Porto & Lancaster</span>
            <h2 className="mt-3 text-[24px] font-medium leading-[1.2] tracking-[-0.02em] text-[#202020] sm:text-[30px] [text-wrap:balance]">
              Fewer, better objects built for everyday wear
            </h2>
            <p className="mt-4 text-[15px] leading-[1.7] text-[#202020]/75">
              Every garment in our Essential Collection is knitted from 220gsm long-staple organic
              cotton and enzyme-washed to hold its proportion year after year. Our workspace objects
              pair FSC-certified walnut with matte stoneware for a calmer daily routine.
            </p>
            <div className="mt-7">
              <button
                type="button"
                onClick={onOpenJournal}
                className="group inline-flex items-center gap-2 border-b border-[#202020] pb-1.5 text-[14px] font-medium text-[#202020] transition-opacity hover:opacity-70"
              >
                <span>Read the Studio Journal</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-7">
            <div className="aspect-[4/3] overflow-hidden bg-[#EFEFEF] lg:h-full lg:aspect-auto">
              <img
                src={ASSETS.objectWalnutSet}
                alt="Handcrafted solid American walnut desk tray and matte stoneware ceramic mug"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="aspect-[4/3] overflow-hidden bg-[#EFEFEF] lg:h-full lg:aspect-auto">
              <img
                src={ASSETS.objectCanvasTote}
                alt="Heavyweight waxed cotton canvas everyday carry tote bag with leather handles"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
