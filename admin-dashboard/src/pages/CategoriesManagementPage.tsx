import { CheckCircle2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ADMIN_ASSET_IMAGES } from '../data/mockAdminData';
import type { AdminCategory, AdminProduct } from '../types/admin';

interface CategoriesManagementPageProps {
  categories: AdminCategory[];
  products: AdminProduct[];
  externalSearch: string;
  isLoading: boolean;
  onSaveCategory: (category: AdminCategory, isNew: boolean) => void;
  onDeleteCategory: (categoryId: string) => void;
  onViewCategoryProducts: () => void;
}

interface CategoryFormState {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: AdminCategory['status'];
  imageSrc: string;
}

function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function CategoriesManagementPage({
  categories,
  products,
  externalSearch,
  isLoading,
  onSaveCategory,
  onDeleteCategory,
  onViewCategoryProducts,
}: CategoriesManagementPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | AdminCategory['status']>('All');
  const [editingCategory, setEditingCategory] = useState<CategoryFormState | null>(null);
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const query = (search || externalSearch).trim().toLowerCase();

  const productCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const product of products) {
      const key = product.category.toLowerCase();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [products]);

  const filteredCategories = useMemo(() => {
    return categories.filter((cat) => {
      if (statusFilter !== 'All' && cat.status !== statusFilter) return false;
      if (query) {
        return (
          cat.name.toLowerCase().includes(query) ||
          cat.slug.toLowerCase().includes(query) ||
          cat.description.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [categories, statusFilter, query]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const openAddForm = () => {
    setFormError('');
    setIsNewCategory(true);
    setEditingCategory({
      id: '',
      name: '',
      slug: '',
      description: '',
      status: 'Active',
      imageSrc: ADMIN_ASSET_IMAGES.mensTee,
    });
  };

  const openEditForm = (category: AdminCategory) => {
    setFormError('');
    setIsNewCategory(false);
    setEditingCategory({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      status: category.status,
      imageSrc: category.imageSrc,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;

    const trimmedName = editingCategory.name.trim();
    const resolvedSlug = toSlug(editingCategory.slug || trimmedName);
    if (!trimmedName) {
      setFormError('Category name is required.');
      return;
    }
    if (!resolvedSlug) {
      setFormError('Category slug is required.');
      return;
    }
    const duplicate = categories.some(
      (c) => c.id !== editingCategory.id && c.slug.toLowerCase() === resolvedSlug
    );
    if (duplicate) {
      setFormError(`Slug "${resolvedSlug}" is already in use.`);
      return;
    }

    const saved: AdminCategory = {
      id: editingCategory.id || `cat-${Date.now()}`,
      name: trimmedName,
      slug: resolvedSlug,
      description: editingCategory.description.trim() || `${trimmedName} collection items.`,
      status: editingCategory.status,
      imageSrc: editingCategory.imageSrc || ADMIN_ASSET_IMAGES.mensTee,
      updatedAt: 'Nov 28, 2026',
    };

    onSaveCategory(saved, isNewCategory);
    setEditingCategory(null);
    showToast(
      isNewCategory ? `Category "${saved.name}" created.` : `Category "${saved.name}" updated.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
            Categories
          </h1>
          <p className="mt-0.5 text-[13px] text-[#888888]">
            Organize storefront collections and product groupings
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#171717] px-4 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#2E2E2E]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Category</span>
        </button>
      </div>

      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#4DBB85]/40 bg-white px-4 py-3 text-[13px] text-[#2D8A5E] shadow-sm"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4DBB85]" />
            <span className="font-medium">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="rounded-md p-1 text-[#888888] hover:bg-[#F0F1F5]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="rounded-xl border border-[#E0E0E0] bg-white shadow-[0_1px_2px_rgba(23,23,23,0.03)]">
        <div className="flex flex-col gap-3 border-b border-[#E0E0E0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            {(['All', 'Active', 'Hidden'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  statusFilter === status
                    ? 'bg-[#E8F4FC] text-[#2799E8]'
                    : 'text-[#888888] hover:bg-[#F0F1F5] hover:text-[#171717]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888888]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
              aria-label="Search categories"
              className="h-9 w-full rounded-lg border border-[#E0E0E0] bg-white pl-8 pr-3 text-[13px] text-[#171717] placeholder:text-[#888888] focus:border-[#2799E8] focus:outline-none"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-[13px] text-[#888888]">Loading categories...</div>
        ) : filteredCategories.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-[14px] font-medium text-[#171717]">No matching categories</p>
            <p className="mt-1 text-[12px] text-[#888888]">
              Try adjusting your search or status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E0E0E0] bg-[#F0F1F5]/55 text-[12px] font-medium text-[#888888]">
                  <th className="px-5 py-3">Category</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E0E0]/80 text-[13px] text-[#171717]">
                {filteredCategories.map((category) => {
                  const count = productCountByCategory.get(category.name.toLowerCase()) ?? 0;
                  return (
                    <tr key={category.id} className="transition-colors hover:bg-[#F0F1F5]/45">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={category.imageSrc}
                            alt={category.name}
                            className="h-10 w-10 shrink-0 rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] object-cover"
                          />
                          <div>
                            <p className="font-medium text-[#171717]">{category.name}</p>
                            <p className="text-[11px] text-[#888888]">
                              Updated {category.updatedAt}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[12px] text-[#888888]">
                        /{category.slug}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-[#888888]">
                        {category.description}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={onViewCategoryProducts}
                          className="tabular-nums font-medium text-[#2799E8] hover:underline"
                        >
                          {count} {count === 1 ? 'product' : 'products'}
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-medium ${
                            category.status === 'Active'
                              ? 'bg-[#4DBB85]/12 text-[#2D8A5E]'
                              : 'bg-[#888888]/15 text-[#666666]'
                          }`}
                        >
                          {category.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(category)}
                            aria-label={`Edit ${category.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#171717] hover:border-[#2799E8] hover:text-[#2799E8]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(category)}
                            aria-label={`Delete ${category.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E0E0E0] bg-white text-[#888888] hover:border-[#E66B6B] hover:text-[#E66B6B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Category Modal */}
      {editingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingCategory(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E0E0E0] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E0E0E0] px-6 py-4">
              <h2 className="text-[16px] font-semibold text-[#171717]">
                {isNewCategory ? 'Add Category' : 'Edit Category'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                aria-label="Close modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#888888] hover:bg-[#F0F1F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
              {formError && (
                <p className="rounded-lg bg-[#E66B6B]/12 px-3 py-2 text-[12px] font-medium text-[#C24141]">
                  {formError}
                </p>
              )}

              <div>
                <label className="block text-[12px] font-medium text-[#171717]">
                  Category Name
                </label>
                <input
                  type="text"
                  value={editingCategory.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setEditingCategory({
                      ...editingCategory,
                      name,
                      slug: isNewCategory ? toSlug(name) : editingCategory.slug,
                    });
                  }}
                  placeholder="e.g. Outerwear"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#171717]">Slug</label>
                  <input
                    type="text"
                    value={editingCategory.slug}
                    onChange={(e) =>
                      setEditingCategory({ ...editingCategory, slug: toSlug(e.target.value) })
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] px-3 font-mono text-[13px] focus:border-[#2799E8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#171717]">Status</label>
                  <select
                    value={editingCategory.status}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        status: e.target.value as AdminCategory['status'],
                      })
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] focus:border-[#2799E8] focus:outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Hidden">Hidden</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#171717]">Description</label>
                <textarea
                  rows={3}
                  value={editingCategory.description}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, description: e.target.value })
                  }
                  placeholder="Brief collection summary..."
                  className="mt-1 w-full rounded-lg border border-[#E0E0E0] px-3 py-2 text-[13px] focus:border-[#2799E8] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E0E0E0] pt-4">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="h-9 rounded-lg border border-[#E0E0E0] px-4 text-[13px] font-medium text-[#171717] hover:bg-[#F0F1F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#171717] px-4 text-[13px] font-medium text-white hover:bg-[#2E2E2E]"
                >
                  {isNewCategory ? 'Create Category' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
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
            <h2 className="text-[16px] font-semibold text-[#171717]">Delete Category</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#888888]">
              Remove category <strong className="text-[#171717]">{deleteTarget.name}</strong> from
              the store navigation?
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
                  onDeleteCategory(deleteTarget.id);
                  setDeleteTarget(null);
                  showToast(`Category "${deleteTarget.name}" removed.`);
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
