import { AlertCircle, CheckCircle2, ChevronRight, Loader2 } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { ProductBasicInfo } from '../../../components/admin/products/ProductBasicInfo';
import { ProductImageUpload } from '../../../components/admin/products/ProductImageUpload';
import { ProductInventory } from '../../../components/admin/products/ProductInventory';
import { ProductPricing } from '../../../components/admin/products/ProductPricing';
import { ProductPublishing } from '../../../components/admin/products/ProductPublishing';
import { ProductVariants } from '../../../components/admin/products/ProductVariants';
import type {
  ProductDrawerFormState,
  ProductFormErrors,
} from '../../../components/admin/products/productFormTypes';
import { ADMIN_ASSET_IMAGES } from '../../../data/mockAdminData';
import type {
  AdminProduct,
  Category,
  ProductPublicationStatus,
} from '../../../types/admin';

const DEFAULT_IMAGES: Record<Category, string> = {
  Men: ADMIN_ASSET_IMAGES.mensTee,
  Women: ADMIN_ASSET_IMAGES.womensTee,
  Objects: ADMIN_ASSET_IMAGES.walnutSet,
};

function generateSku(category: Category): string {
  const prefix = category === 'Men' ? 'KV-M' : category === 'Women' ? 'KV-W' : 'KV-O';
  return `${prefix}-${Math.floor(200 + Math.random() * 799)}`;
}

function buildInitialState(product: AdminProduct | null): ProductDrawerFormState {
  if (product) {
    return {
      id: product.id,
      name: product.name,
      sku: product.sku,
      description: product.description ?? '',
      category: product.category,
      subcategory: product.subcategory,
      publicationStatus: product.publicationStatus ?? 'Active',
      visibility: product.visibility ?? 'Online Store',
      publishDate: product.publishDate ?? '',
      images:
        product.images && product.images.length > 0
          ? product.images
          : [
              {
                id: `img-existing-${product.id}`,
                url: product.imageSrc,
                name: `${product.name}.jpg`,
                isPrimary: true,
              },
            ],
      variants: product.variants ?? [],
      costPrice: product.costPrice !== undefined ? String(product.costPrice) : '14.00',
      sellingPrice: String(product.price),
      compareAtPrice:
        product.compareAtPrice !== undefined ? String(product.compareAtPrice) : '',
      trackInventory: product.trackInventory ?? true,
      totalStock: String(product.stock),
      minStockLevel: String(product.minStockLevel ?? 10),
      lowStockWarning: product.lowStockWarning ?? true,
    };
  }

  return {
    id: '',
    name: '',
    sku: generateSku('Men'),
    description: '',
    category: 'Men',
    subcategory: 'Essential Tees',
    publicationStatus: 'Active',
    visibility: 'Online Store',
    publishDate: '',
    images: [],
    variants: [],
    costPrice: '',
    sellingPrice: '',
    compareAtPrice: '',
    trackInventory: true,
    totalStock: '25',
    minStockLevel: '10',
    lowStockWarning: true,
  };
}

interface NewProductProps {
  editingProduct: AdminProduct | null;
  existingProducts: AdminProduct[];
  onNavigateDashboard: () => void;
  onBackToProducts: (toastMessage?: string) => void;
  onSaveProduct: (
    product: AdminProduct,
    isNew: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function NewProduct({
  editingProduct,
  existingProducts,
  onNavigateDashboard,
  onBackToProducts,
  onSaveProduct,
}: NewProductProps) {
  const initialState = useMemo(() => buildInitialState(editingProduct), [editingProduct]);
  const [form, setForm] = useState<ProductDrawerFormState>(initialState);
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initialState));
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState<'draft' | 'publish' | null>(null);
  const [draftSuccessBanner, setDraftSuccessBanner] = useState<string | null>(null);
  const [pendingLeaveTarget, setPendingLeaveTarget] = useState<'dashboard' | 'products' | null>(
    null
  );

  const isDirty = useMemo(
    () => JSON.stringify(form) !== savedSnapshot,
    [form, savedSnapshot]
  );

  const computedVariantStock = useMemo(() => {
    if (form.variants.length === 0) return null;
    return form.variants.reduce((sum, item) => sum + Math.max(0, item.stock), 0);
  }, [form.variants]);

  const handleFieldChange = useCallback(
    <K extends keyof ProductDrawerFormState>(field: K, value: ProductDrawerFormState[K]) => {
      setForm((prev) => ({ ...prev, [field]: value }));
      setErrors((prev) => ({ ...prev, [field]: undefined, submit: undefined }));
      setPendingLeaveTarget(null);
    },
    []
  );

  const handleAttemptLeave = (target: 'dashboard' | 'products') => {
    if (isSubmitting) return;
    if (isDirty) {
      setPendingLeaveTarget(target);
      return;
    }
    if (target === 'dashboard') onNavigateDashboard();
    else onBackToProducts();
  };

  const validateForm = (mode: 'draft' | 'publish'): ProductFormErrors => {
    const nextErrors: ProductFormErrors = {};
    const trimmedName = form.name.trim();
    const trimmedSku = form.sku.trim().toUpperCase();

    if (!trimmedName) {
      nextErrors.name = 'Product name is required.';
    }

    if (!form.category) {
      nextErrors.category = 'Category is required.';
    }

    if (trimmedSku) {
      const duplicate = existingProducts.some(
        (item) => item.id !== form.id && item.sku.trim().toUpperCase() === trimmedSku
      );
      if (duplicate) {
        nextErrors.sku = `SKU "${trimmedSku}" already exists. Use a unique SKU.`;
      }
    } else if (mode === 'publish') {
      nextErrors.sku = 'SKU is required to publish.';
    }

    const selling = Number(form.sellingPrice);
    if (mode === 'publish') {
      if (!form.sellingPrice.trim() || !Number.isFinite(selling) || selling <= 0) {
        nextErrors.sellingPrice = 'Selling price must be greater than $0.00.';
      }
    } else if (form.sellingPrice.trim() && (!Number.isFinite(selling) || selling <= 0)) {
      nextErrors.sellingPrice = 'Selling price must be greater than $0.00.';
    }

    if (form.costPrice.trim()) {
      const cost = Number(form.costPrice);
      if (!Number.isFinite(cost) || cost < 0) {
        nextErrors.costPrice = 'Cost price cannot be negative.';
      }
    }

    if (form.compareAtPrice.trim()) {
      const compare = Number(form.compareAtPrice);
      if (!Number.isFinite(compare) || compare < 0) {
        nextErrors.compareAtPrice = 'Compare-at price cannot be negative.';
      }
    }

    if (form.trackInventory) {
      if (computedVariantStock === null) {
        const stockVal = Number(form.totalStock);
        if (!Number.isFinite(stockVal) || stockVal < 0) {
          nextErrors.totalStock = 'Stock quantity cannot be negative.';
        }
      }
      const minStockVal = Number(form.minStockLevel);
      if (!Number.isFinite(minStockVal) || minStockVal < 0) {
        nextErrors.minStockLevel = 'Minimum stock level cannot be negative.';
      }
    }

    if (form.variants.some((v) => v.stock < 0 || !v.sku.trim() || (v.price !== undefined && v.price < 0))) {
      nextErrors.variants =
        'Every variant must have a valid SKU, non-negative stock, and valid price.';
    }

    return nextErrors;
  };

  const handleSaveAction = async (mode: 'draft' | 'publish') => {
    if (isSubmitting) return;
    const validationErrors = validateForm(mode);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(mode);
    setErrors({});
    setDraftSuccessBanner(null);

    const finalStock = form.trackInventory
      ? computedVariantStock !== null
        ? computedVariantStock
        : Math.max(0, Math.round(Number(form.totalStock) || 0))
      : 0;

    const minLevel = Math.max(0, Math.round(Number(form.minStockLevel) || 10));
    const stockStatus: AdminProduct['status'] = !form.trackInventory
      ? 'In Stock'
      : finalStock === 0
        ? 'Out of Stock'
        : finalStock <= minLevel
          ? 'Low Stock'
          : 'In Stock';

    const primaryImage =
      form.images.find((img) => img.isPrimary)?.url ??
      form.images[0]?.url ??
      DEFAULT_IMAGES[form.category];

    const sellingNum = Number(form.sellingPrice);
    const finalPrice = Number.isFinite(sellingNum) && sellingNum > 0 ? sellingNum : 0;
    const costNum = form.costPrice.trim() ? Number(form.costPrice) : undefined;
    const compareNum = form.compareAtPrice.trim() ? Number(form.compareAtPrice) : undefined;

    const publicationStatus: ProductPublicationStatus =
      mode === 'draft'
        ? 'Draft'
        : form.publicationStatus === 'Archived'
          ? 'Archived'
          : 'Active';

    const primaryColor = form.variants[0]?.color ?? editingProduct?.colorName ?? 'Default';
    const resolvedId = form.id || `prod-${Date.now()}`;

    const payload: AdminProduct = {
      id: resolvedId,
      sku: (form.sku.trim() || generateSku(form.category)).toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      subcategory: form.subcategory.trim() || 'Essentials',
      colorName: primaryColor,
      price: Number(finalPrice.toFixed(2)),
      costPrice:
        costNum !== undefined && Number.isFinite(costNum)
          ? Number(costNum.toFixed(2))
          : undefined,
      compareAtPrice:
        compareNum !== undefined && Number.isFinite(compareNum)
          ? Number(compareNum.toFixed(2))
          : undefined,
      stock: finalStock,
      trackInventory: form.trackInventory,
      minStockLevel: minLevel,
      lowStockWarning: form.lowStockWarning,
      publicationStatus,
      visibility: form.visibility,
      publishDate: form.publishDate || undefined,
      status: stockStatus,
      imageSrc: primaryImage,
      images: form.images,
      variants: form.variants,
      updatedAt: 'Nov 28, 2026',
    };

    const isNew = !editingProduct && !form.id;
    const result = await onSaveProduct(payload, isNew);
    setIsSubmitting(null);

    if (!result.ok) {
      setErrors({ submit: result.error ?? 'Unable to save product. Please try again.' });
      return;
    }

    if (mode === 'draft') {
      const updatedState: ProductDrawerFormState = {
        ...form,
        id: resolvedId,
        sku: payload.sku,
        publicationStatus: 'Draft',
      };
      setForm(updatedState);
      setSavedSnapshot(JSON.stringify(updatedState));
      setDraftSuccessBanner(`"${payload.name}" saved as Draft.`);
      return;
    }

    onBackToProducts(
      isNew
        ? `"${payload.name}" published to catalog.`
        : `"${payload.name}" updated and published.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header with Breadcrumb & Actions */}
      <div className="flex flex-col gap-4 border-b border-[#E0E0E0] pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[12px] font-medium text-[#888888]"
          >
            <button
              type="button"
              onClick={() => handleAttemptLeave('dashboard')}
              className="transition-colors hover:text-[#2799E8]"
            >
              Dashboard
            </button>
            <ChevronRight className="h-3.5 w-3.5 text-[#888888]" />
            <button
              type="button"
              onClick={() => handleAttemptLeave('products')}
              className="transition-colors hover:text-[#2799E8]"
            >
              Products
            </button>
            <ChevronRight className="h-3.5 w-3.5 text-[#888888]" />
            <span className="text-[#171717]">
              {editingProduct ? 'Edit Product' : 'Add Product'}
            </span>
          </nav>

          <h1 className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#171717]">
            {editingProduct ? 'Edit Product' : 'Add New Product'}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#888888]">
            Create and manage products for your clothing store.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={Boolean(isSubmitting)}
            onClick={() => handleAttemptLeave('products')}
            className="h-10 rounded-lg border border-[#E0E0E0] bg-white px-4 text-[13px] font-medium text-[#171717] transition-colors hover:bg-[#F0F1F5] disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={Boolean(isSubmitting)}
            onClick={() => void handleSaveAction('draft')}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#E0E0E0] bg-white px-4 text-[13px] font-medium text-[#171717] transition-colors hover:border-[#2799E8] hover:text-[#2799E8] disabled:opacity-50"
          >
            {isSubmitting === 'draft' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Save as Draft</span>
          </button>

          <button
            type="button"
            disabled={Boolean(isSubmitting)}
            onClick={() => void handleSaveAction('publish')}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#171717] px-5 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#2E2E2E] disabled:opacity-50"
          >
            {isSubmitting === 'publish' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{editingProduct ? 'Save & Publish' : 'Publish Product'}</span>
          </button>
        </div>
      </div>

      {/* Unsaved Changes Confirmation Bar */}
      {pendingLeaveTarget && (
        <div
          role="alertdialog"
          aria-label="Unsaved changes confirmation"
          className="flex flex-col gap-3 rounded-xl border border-[#F2B84B]/50 bg-[#FFF9EC] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-[13px] font-medium text-[#7A530B]">
            You have unsaved changes. Are you sure you want to leave without saving?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingLeaveTarget(null)}
              className="h-8 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[12px] font-medium text-[#171717] hover:bg-[#F0F1F5]"
            >
              Keep Editing
            </button>
            <button
              type="button"
              onClick={() => {
                const target = pendingLeaveTarget;
                setPendingLeaveTarget(null);
                if (target === 'dashboard') onNavigateDashboard();
                else onBackToProducts();
              }}
              className="h-8 rounded-lg bg-[#E66B6B] px-3 text-[12px] font-medium text-white hover:bg-[#D15555]"
            >
              Discard & Leave
            </button>
          </div>
        </div>
      )}

      {/* Save Draft Success Banner */}
      {draftSuccessBanner && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-[#4DBB85]/45 bg-white px-4 py-3.5 text-[13px] text-[#2D8A5E] shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4DBB85]" />
            <span className="font-medium">
              {draftSuccessBanner} You can continue editing or return to the Products list.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onBackToProducts(draftSuccessBanner)}
            className="self-start rounded-lg bg-[#E8F4FC] px-3 py-1.5 text-[12px] font-medium text-[#2799E8] hover:bg-[#2799E8] hover:text-white sm:self-auto"
          >
            Return to Products List
          </button>
        </div>
      )}

      {/* Submission / Validation Summary Error */}
      {(errors.submit || Object.values(errors).some(Boolean)) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#E66B6B]/45 bg-white px-4 py-3 text-[13px] text-[#C24141]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {errors.submit ??
              'Please review and fix the highlighted validation errors before continuing.'}
          </span>
        </div>
      )}

      {/* Two-Column Full-Page Form Layout (Left ~67%, Right ~33%) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Main Content */}
        <div className="space-y-5 lg:col-span-8">
          <ProductBasicInfo
            form={form}
            errors={errors}
            onChange={handleFieldChange}
            onGenerateSku={() => handleFieldChange('sku', generateSku(form.category))}
          />

          <ProductImageUpload
            images={form.images}
            error={errors.images}
            onChange={(nextImages) => handleFieldChange('images', nextImages)}
            onValidationError={(msg) => setErrors((prev) => ({ ...prev, images: msg }))}
          />

          <ProductVariants
            parentSku={form.sku}
            defaultPrice={form.sellingPrice}
            variants={form.variants}
            error={errors.variants}
            onChange={(nextVariants) => handleFieldChange('variants', nextVariants)}
          />
        </div>

        {/* Right Sidebar Cards */}
        <div className="space-y-5 lg:col-span-4">
          <ProductPricing form={form} errors={errors} onChange={handleFieldChange} />

          <ProductInventory
            form={form}
            errors={errors}
            computedVariantStock={computedVariantStock}
            onChange={handleFieldChange}
          />

          <ProductPublishing form={form} onChange={handleFieldChange} />
        </div>
      </div>
    </div>
  );
}
