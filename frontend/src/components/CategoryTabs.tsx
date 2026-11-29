import { ArrowUpDown, Search, X } from 'lucide-react';
import type { Category, SortOption } from '../types/product';

interface CategoryTabsProps {
  activeCategory: Category;
  onSelectCategory: (category: Category) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  resultCount: number;
}

const CATEGORIES: Category[] = ['Men', 'Women', 'Objects'];

export function CategoryTabs({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  resultCount,
}: CategoryTabsProps) {
  return (
    <div id="collection-catalog" className="mx-auto max-w-[1320px] px-4 pt-10 sm:px-6 lg:px-10 lg:pt-12">
      {/* Centered minimalist category tabs with crisp active underline */}
      <div
        role="tablist"
        aria-label="Product categories"
        className="flex items-center justify-center gap-8 border-b border-[#202020]/10 sm:gap-12"
      >
        {CATEGORIES.map((category) => {
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory(category)}
              className={`relative pb-4 text-[15px] tracking-[0.01em] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020] sm:text-[16px] ${
                isActive
                  ? 'font-medium text-[#202020]'
                  : 'font-normal text-[#888888] hover:text-[#202020]'
              }`}
            >
              {category}
              <span
                className={`absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#202020] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isActive ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Quiet filter & sort utility row */}
      <div className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-[13px] text-[#888888]">
          <span className="font-medium text-[#202020]">{activeCategory}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {resultCount} {resultCount === 1 ? 'item' : 'items'}
          </span>
          {searchQuery.trim() && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[180px]">
                Filtered by &ldquo;{searchQuery.trim()}&rdquo;
              </span>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-4">
          {/* Minimal inline search input */}
          <div className="relative flex-1 sm:w-60 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`Search ${activeCategory.toLowerCase()}...`}
              aria-label={`Search ${activeCategory} products`}
              className="h-10 w-full border border-[#202020]/12 bg-white pl-9 pr-8 text-[13px] text-[#202020] placeholder:text-[#888888] transition-colors focus:border-[#202020] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#888888] hover:text-[#202020]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Sort dropdown */}
          <div className="relative flex items-center">
            <ArrowUpDown
              className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#888888]"
              strokeWidth={1.75}
            />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Sort products"
              className="h-10 w-full appearance-none border border-[#202020]/12 bg-white pl-9 pr-8 text-[13px] text-[#202020] transition-colors focus:border-[#202020] focus:outline-none sm:w-auto"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
            <svg
              className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#888888]"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 6L8 10L12 6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
