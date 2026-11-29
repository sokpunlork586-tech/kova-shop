import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ColumnFilterDropdown, type FilterOption } from '../components/ColumnFilterDropdown';
import { StockStatusBadge } from '../components/StatusBadge';
import type { AdminProduct } from '../types/admin';

interface ProductsManagementPageProps {
  products: AdminProduct[];
  externalSearch: string;
  isLoading: boolean;
  toastMessage: string | null;
  onDismissToast: () => void;
  onAddProduct: () => void;
  onEditProduct: (product: AdminProduct) => void;
  onDeleteProduct: (productId: string, productName: string) => void;
}

const PAGE_SIZE = 7;

type SortKey = 'name' | 'sku' | 'category' | 'price' | 'stock' | 'status';

const STATUS_FILTER_OPTIONS: FilterOption[] = [
  { value: 'In Stock', label: 'In Stock', dotColor: '#16A34A' },
  { value: 'Low Stock', label: 'Low Stock', dotColor: '#C7D600' },
  { value: 'Out of Stock', label: 'Out of Stock', dotColor: '#EF4444' },
];

const STOCK_FILTER_OPTIONS: FilterOption[] = [
  { value: 'healthy_range', label: '41+ units', dotColor: '#16A34A' },
  { value: 'low_range', label: '1 – 40 units', dotColor: '#C7D600' },
  { value: 'zero', label: '0 units', dotColor: '#EF4444' },
];

const PRICE_FILTER_OPTIONS: FilterOption[] = [
  { value: 'under_50', label: 'Under $50', dotColor: '#16A34A' },
  { value: '50_to_100', label: '$50 – $100', dotColor: '#C7D600' },
  { value: 'over_100', label: 'Over $100', dotColor: '#EF4444' },
];

function matchesPriceBucket(price: number, bucket: string): boolean {
  if (bucket === 'under_50') return price < 50;
  if (bucket === '50_to_100') return price >= 50 && price <= 100;
  if (bucket === 'over_100') return price > 100;
  return true;
}

function matchesStockBucket(stock: number, bucket: string): boolean {
  if (bucket === 'zero') return stock === 0;
  if (bucket === 'low_range') return stock >= 1 && stock <= 40;
  if (bucket === 'healthy_range') return stock > 40;
  return true;
}

function SortIcon({
  column,
  activeKey,
  direction,
}: {
  column: SortKey;
  activeKey: SortKey | null;
  direction: 'asc' | 'desc';
}) {
  if (activeKey !== column) {
    return <ArrowUpDown className="h-3 w-3 opacity-60" />;
  }
  return direction === 'asc' ? (
    <ArrowUp className="h-3 w-3 text-[#2799E8]" />
  ) : (
    <ArrowDown className="h-3 w-3 text-[#2799E8]" />
  );
}

export function ProductsManagementPage({
  products,
  externalSearch,
  isLoading,
  toastMessage,
  onDismissToast,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
}: ProductsManagementPageProps) {
  const [search, setSearch] = useState('');
  const [categoryFilters, setCategoryFilters] = useState<string[]>([]);
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  const [stockFilters, setStockFilters] = useState<string[]>([]);
  const [priceFilters, setPriceFilters] = useState<string[]>([]);
  const [colorFilters, setColorFilters] = useState<string[]>([]);
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => onDismissToast(), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage, onDismissToast]);

  const categoryOptions = useMemo<FilterOption[]>(() => {
    const base = new Set<string>(['Men', 'Women', 'Objects']);
    products.forEach((p) => {
      if (p.category) base.add(p.category);
    });
    const dotMap: Record<string, string> = {
      Men: '#2799E8',
      Women: '#8B5CF6',
      Objects: '#D97706',
    };
    return Array.from(base).map((cat) => ({
      value: cat,
      label: cat,
      dotColor: dotMap[cat] ?? '#888888',
    }));
  }, [products]);

  const colorOptions = useMemo<FilterOption[]>(() => {
    const uniqueColors = Array.from(
      new Set(products.map((p) => p.colorName).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));
    return uniqueColors.map((color) => ({ value: color, label: color }));
  }, [products]);

  const query = (search || externalSearch).trim().toLowerCase();

  const hasActiveFilters =
    Boolean(search.trim()) ||
    categoryFilters.length > 0 ||
    statusFilters.length > 0 ||
    stockFilters.length > 0 ||
    priceFilters.length > 0 ||
    colorFilters.length > 0;

  const resetAllFilters = () => {
    setSearch('');
    setCategoryFilters([]);
    setStatusFilters([]);
    setStockFilters([]);
    setPriceFilters([]);
    setColorFilters([]);
    setPage(1);
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
    }
    setPage(1);
  };

  const filteredProducts = useMemo(() => {
    const matched = products.filter((item) => {
      if (categoryFilters.length > 0 && !categoryFilters.includes(item.category)) return false;
      if (statusFilters.length > 0 && !statusFilters.includes(item.status)) return false;
      if (colorFilters.length > 0 && !colorFilters.includes(item.colorName)) return false;
      if (
        priceFilters.length > 0 &&
        !priceFilters.some((bucket) => matchesPriceBucket(item.price, bucket))
      ) {
        return false;
      }
      if (
        stockFilters.length > 0 &&
        !stockFilters.some((bucket) => matchesStockBucket(item.stock, bucket))
      ) {
        return false;
      }

      if (query) {
        return (
          item.name.toLowerCase().includes(query) ||
          item.sku.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          item.colorName.toLowerCase().includes(query)
        );
      }
      return true;
    });

    if (!sortKey) return matched;

    return [...matched].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'price') cmp = a.price - b.price;
      else if (sortKey === 'stock') cmp = a.stock - b.stock;
      else cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [
    products,
    categoryFilters,
    statusFilters,
    stockFilters,
    priceFilters,
    colorFilters,
    query,
    sortKey,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safePage]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
            Products
          </h1>
          <p className="mt-0.5 text-[13px] text-[#888888]">
            Manage apparel SKUs, pricing, and inventory across Men, Women, and Objects
          </p>
        </div>

        <button
          type="button"
          onClick={onAddProduct}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#171717] px-4 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#2E2E2E]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Product</span>
        </button>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#4DBB85]/40 bg-white px-4 py-3 text-[13px] text-[#2D8A5E] shadow-sm"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4DBB85]" />
            <span className="font-medium">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissToast}
            aria-label="Dismiss notification"
            className="rounded-md p-1 text-[#888888] hover:bg-[#F0F1F5] hover:text-[#171717]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Filters Toolbar & Product List */}
      <div className="rounded-xl border border-[#E0E0E0] bg-white shadow-[0_1px_2px_rgba(23,23,23,0.03)]">
        <div className="flex flex-col gap-3 border-b border-[#E0E0E0] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <ColumnFilterDropdown
              label="Status"
              options={STATUS_FILTER_OPTIONS}
              selected={statusFilters}
              onChange={(next) => {
                setStatusFilters(next);
                setPage(1);
              }}
            />
            <ColumnFilterDropdown
              label="Category"
              options={categoryOptions}
              selected={categoryFilters}
              onChange={(next) => {
                setCategoryFilters(next);
                setPage(1);
              }}
            />
            <ColumnFilterDropdown
              label="Stock"
              options={STOCK_FILTER_OPTIONS}
              selected={stockFilters}
              onChange={(next) => {
                setStockFilters(next);
                setPage(1);
              }}
            />
            <ColumnFilterDropdown
              label="Price"
              options={PRICE_FILTER_OPTIONS}
              selected={priceFilters}
              onChange={(next) => {
                setPriceFilters(next);
                setPage(1);
              }}
            />
            <ColumnFilterDropdown
              label="Color"
              options={colorOptions}
              selected={colorFilters}
              onChange={(next) => {
                setColorFilters(next);
                setPage(1);
              }}
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                aria-label="Reset column filters"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-[#888888] transition-colors hover:bg-[#F0F1F5] hover:text-[#171717]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear all</span>
              </button>
            )}
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888888]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, SKU, or color..."
              aria-label="Search products"
              className="h-9 w-full rounded-lg border border-[#E0E0E0] bg-white pl-8 pr-3 text-[13px] text-[#171717] placeholder:text-[#888888] focus:border-[#2799E8] focus:outline-none"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-[13px] text-[#888888]">Loading products...</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E0E0E0] bg-[#F0F1F5]/55 text-[12px] font-medium text-[#888888]">
                    <th className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1.5 font-medium text-[#888888] transition-colors hover:text-[#171717]"
                      >
                        <span>Product</span>
                        <SortIcon column="name" activeKey={sortKey} direction={sortDir} />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('sku')}
                        className="inline-flex items-center gap-1.5 font-medium text-[#888888] transition-colors hover:text-[#171717]"
                      >
                        <span>SKU</span>
                        <SortIcon column="sku" activeKey={sortKey} direction={sortDir} />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('category')}
                        className="inline-flex items-center gap-1.5 font-medium text-[#888888] transition-colors hover:text-[#171717]"
                      >
                        <span>Category</span>
                        <SortIcon column="category" activeKey={sortKey} direction={sortDir} />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('price')}
                        className="inline-flex items-center gap-1.5 font-medium text-[#888888] transition-colors hover:text-[#171717]"
                      >
                        <span>Price</span>
                        <SortIcon column="price" activeKey={sortKey} direction={sortDir} />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('stock')}
                        className="inline-flex items-center gap-1.5 font-medium text-[#888888] transition-colors hover:text-[#171717]"
                      >
                        <span>Stock</span>
                        <SortIcon column="stock" activeKey={sortKey} direction={sortDir} />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1.5 font-medium text-[#888888] transition-colors hover:text-[#171717]"
                      >
                        <span>Status</span>
                        <SortIcon column="status" activeKey={sortKey} direction={sortDir} />
                      </button>
                    </th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E0E0]/80 text-[13px] text-[#171717]">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center">
                        <p className="text-[14px] font-medium text-[#171717]">
                          No products match your filters
                        </p>
                        <p className="mt-1 text-[12px] text-[#888888]">
                          Adjust your column filters or search term.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    paginatedProducts.map((product) => (
                      <tr key={product.id} className="transition-colors hover:bg-[#F0F1F5]/45">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={product.imageSrc}
                            alt={product.name}
                            className="h-10 w-10 shrink-0 rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] object-cover"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate font-medium text-[#171717]">{product.name}</p>
                              {product.publicationStatus === 'Draft' && (
                                <span className="shrink-0 rounded-full bg-[#F2B84B]/18 px-2 py-0.5 text-[10px] font-semibold text-[#B27B14]">
                                  Draft
                                </span>
                              )}
                              {product.publicationStatus === 'Archived' && (
                                <span className="shrink-0 rounded-full bg-[#888888]/15 px-2 py-0.5 text-[10px] font-semibold text-[#666666]">
                                  Archived
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11px] text-[#888888]">
                              {product.subcategory} · {product.colorName}
                              {product.variants && product.variants.length > 0
                                ? ` · ${product.variants.length} variants`
                                : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[12px] text-[#888888]">
                        {product.sku}
                      </td>
                      <td className="px-4 py-3.5 text-[#171717]">{product.category}</td>
                      <td className="px-4 py-3.5 tabular-nums font-medium text-[#171717]">
                        ${product.price.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-[#171717]">
                        {product.stock} units
                      </td>
                      <td className="px-4 py-3.5">
                        <StockStatusBadge status={product.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditProduct(product)}
                            aria-label={`Edit ${product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#171717] transition-colors hover:border-[#2799E8] hover:text-[#2799E8]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            aria-label={`Delete ${product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#888888] transition-colors hover:border-[#E66B6B] hover:text-[#E66B6B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>

            {filteredProducts.length > 0 && (
              <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E0E0E0] px-5 py-3.5 text-[12px] text-[#888888] sm:flex-row">
                <span className="tabular-nums">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredProducts.length)} of{' '}
                  {filteredProducts.length} products
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#171717] hover:bg-[#F0F1F5] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setPage(pageNum)}
                      className={`h-8 min-w-[32px] rounded-lg px-2 text-[12px] font-medium ${
                        pageNum === safePage
                          ? 'bg-[#2799E8] text-white'
                          : 'border border-[#E0E0E0] bg-white text-[#171717] hover:bg-[#F0F1F5]'
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#171717] hover:bg-[#F0F1F5] disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E0E0E0] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-[16px] font-semibold text-[#171717]">Delete Product</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#888888]">
              Remove <strong className="text-[#171717]">{deleteTarget.name}</strong> (
              {deleteTarget.sku}) from the admin catalog?
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 rounded-lg border border-[#E0E0E0] px-4 text-[13px] font-medium text-[#171717] hover:bg-[#F0F1F5]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProduct(deleteTarget.id, deleteTarget.name);
                  setDeleteTarget(null);
                }}
                className="h-9 rounded-lg bg-[#E66B6B] px-4 text-[13px] font-medium text-white hover:bg-[#D15555]"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
