import { Sparkles } from 'lucide-react';
import type { Category, ProductPublicationStatus } from '../../../types/admin';
import type { ProductDrawerFormState, ProductFormErrors } from './productFormTypes';

interface ProductBasicInfoProps {
  form: ProductDrawerFormState;
  errors: ProductFormErrors;
  onChange: <K extends keyof ProductDrawerFormState>(
    field: K,
    value: ProductDrawerFormState[K]
  ) => void;
  onGenerateSku: () => void;
}

const CATEGORIES: Category[] = ['Men', 'Women', 'Objects'];
const STATUSES: ProductPublicationStatus[] = ['Active', 'Draft', 'Archived'];

export function ProductBasicInfo({
  form,
  errors,
  onChange,
  onGenerateSku,
}: ProductBasicInfoProps) {
  return (
    <section
      aria-labelledby="section-basic-info"
      className="rounded-xl border border-[#E0E0E0] bg-white p-4 sm:p-5"
    >
      <div className="mb-4">
        <h3 id="section-basic-info" className="text-[14px] font-semibold text-[#171717]">
          Basic Information
        </h3>
        <p className="mt-0.5 text-[12px] text-[#888888]">
          Core catalog details, SKU identifier, and storefront visibility
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="product-name"
            className="block text-[12px] font-medium text-[#171717]"
          >
            Product Name <span className="text-[#E66B6B]">*</span>
          </label>
          <input
            id="product-name"
            type="text"
            value={form.name}
            onChange={(e) => onChange('name', e.target.value)}
            placeholder="e.g. Heavyweight Organic Cotton Tee"
            aria-invalid={Boolean(errors.name)}
            className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-[13px] text-[#171717] placeholder:text-[#888888] focus:outline-none ${
              errors.name
                ? 'border-[#E66B6B] bg-[#E66B6B]/5 focus:border-[#E66B6B]'
                : 'border-[#E0E0E0] bg-white focus:border-[#2799E8]'
            }`}
          />
          {errors.name && (
            <p className="mt-1 text-[12px] font-medium text-[#C24141]">{errors.name}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="product-sku" className="block text-[12px] font-medium text-[#171717]">
                SKU
              </label>
              <button
                type="button"
                onClick={onGenerateSku}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2799E8] hover:underline"
              >
                <Sparkles className="h-3 w-3" />
                Auto-generate
              </button>
            </div>
            <input
              id="product-sku"
              type="text"
              value={form.sku}
              onChange={(e) => onChange('sku', e.target.value)}
              placeholder="e.g. KV-M-204"
              aria-invalid={Boolean(errors.sku)}
              className={`mt-1.5 h-10 w-full rounded-lg border px-3 font-mono text-[13px] uppercase text-[#171717] placeholder:text-[#888888] focus:outline-none ${
                errors.sku
                  ? 'border-[#E66B6B] bg-[#E66B6B]/5 focus:border-[#E66B6B]'
                  : 'border-[#E0E0E0] bg-white focus:border-[#2799E8]'
              }`}
            />
            {errors.sku && (
              <p className="mt-1 text-[12px] font-medium text-[#C24141]">{errors.sku}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="product-subcategory"
              className="block text-[12px] font-medium text-[#171717]"
            >
              Collection / Type
            </label>
            <input
              id="product-subcategory"
              type="text"
              value={form.subcategory}
              onChange={(e) => onChange('subcategory', e.target.value)}
              placeholder="e.g. Essential Tees, Fleece"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] text-[#171717] placeholder:text-[#888888] focus:border-[#2799E8] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="product-category"
              className="block text-[12px] font-medium text-[#171717]"
            >
              Category <span className="text-[#E66B6B]">*</span>
            </label>
            <select
              id="product-category"
              value={form.category}
              onChange={(e) => onChange('category', e.target.value as Category)}
              aria-invalid={Boolean(errors.category)}
              className={`mt-1.5 h-10 w-full rounded-lg border bg-white px-3 text-[13px] text-[#171717] focus:outline-none ${
                errors.category
                  ? 'border-[#E66B6B] focus:border-[#E66B6B]'
                  : 'border-[#E0E0E0] focus:border-[#2799E8]'
              }`}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="mt-1 text-[12px] font-medium text-[#C24141]">{errors.category}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="product-status"
              className="block text-[12px] font-medium text-[#171717]"
            >
              Product Status
            </label>
            <select
              id="product-status"
              value={form.publicationStatus}
              onChange={(e) =>
                onChange('publicationStatus', e.target.value as ProductPublicationStatus)
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] text-[#171717] focus:border-[#2799E8] focus:outline-none"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="product-description"
              className="block text-[12px] font-medium text-[#171717]"
            >
              Description
            </label>
            <span className="text-[11px] tabular-nums text-[#888888]">
              {form.description.length}/600
            </span>
          </div>
          <textarea
            id="product-description"
            rows={3}
            maxLength={600}
            value={form.description}
            onChange={(e) => onChange('description', e.target.value)}
            placeholder="Describe fabric weight, fit, origin, and care details..."
            className="mt-1.5 w-full resize-y rounded-lg border border-[#E0E0E0] bg-white px-3 py-2.5 text-[13px] leading-relaxed text-[#171717] placeholder:text-[#888888] focus:border-[#2799E8] focus:outline-none"
          />
        </div>
      </div>
    </section>
  );
}
