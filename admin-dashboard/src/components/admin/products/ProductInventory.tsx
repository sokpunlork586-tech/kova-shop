import { AlertTriangle } from 'lucide-react';
import type { ProductDrawerFormState, ProductFormErrors } from './productFormTypes';

interface ProductInventoryProps {
  form: ProductDrawerFormState;
  errors: ProductFormErrors;
  computedVariantStock: number | null;
  onChange: <K extends keyof ProductDrawerFormState>(
    field: K,
    value: ProductDrawerFormState[K]
  ) => void;
}

export function ProductInventory({
  form,
  errors,
  computedVariantStock,
  onChange,
}: ProductInventoryProps) {
  const effectiveStock =
    computedVariantStock !== null ? computedVariantStock : Number(form.totalStock) || 0;
  const minLevel = Number(form.minStockLevel) || 0;
  const isLowStock =
    form.trackInventory && form.lowStockWarning && effectiveStock > 0 && effectiveStock <= minLevel;
  const isOutOfStock = form.trackInventory && effectiveStock === 0;

  return (
    <section
      aria-labelledby="section-product-inventory"
      className="rounded-xl border border-[#E0E0E0] bg-white p-4 sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 id="section-product-inventory" className="text-[14px] font-semibold text-[#171717]">
            Inventory
          </h3>
          <p className="mt-0.5 text-[12px] text-[#888888]">
            Stock tracking, minimum threshold, and low-stock alerts
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2.5">
          <span className="text-[12px] font-medium text-[#171717]">Track Inventory</span>
          <button
            type="button"
            role="switch"
            aria-checked={form.trackInventory}
            onClick={() => onChange('trackInventory', !form.trackInventory)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              form.trackInventory ? 'bg-[#2799E8]' : 'bg-[#E0E0E0]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                form.trackInventory ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </label>
      </div>

      {form.trackInventory && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="product-total-stock"
                  className="block text-[12px] font-medium text-[#171717]"
                >
                  Total Stock
                </label>
                {computedVariantStock !== null && (
                  <span className="rounded-full bg-[#E8F4FC] px-2 py-0.5 text-[10px] font-medium text-[#2799E8]">
                    Synced from variants
                  </span>
                )}
              </div>
              <input
                id="product-total-stock"
                type="number"
                min="0"
                step="1"
                readOnly={computedVariantStock !== null}
                value={computedVariantStock !== null ? String(computedVariantStock) : form.totalStock}
                onChange={(e) => onChange('totalStock', e.target.value)}
                aria-invalid={Boolean(errors.totalStock)}
                className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-[13px] tabular-nums focus:outline-none ${
                  computedVariantStock !== null
                    ? 'border-[#E0E0E0] bg-[#F0F1F5] text-[#171717]'
                    : errors.totalStock
                      ? 'border-[#E66B6B] bg-[#E66B6B]/5 text-[#171717] focus:border-[#E66B6B]'
                      : 'border-[#E0E0E0] bg-white text-[#171717] focus:border-[#2799E8]'
                }`}
              />
              {errors.totalStock && (
                <p className="mt-1 text-[12px] font-medium text-[#C24141]">{errors.totalStock}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="product-min-stock"
                className="block text-[12px] font-medium text-[#171717]"
              >
                Minimum Stock Level
              </label>
              <input
                id="product-min-stock"
                type="number"
                min="0"
                step="1"
                value={form.minStockLevel}
                onChange={(e) => onChange('minStockLevel', e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] tabular-nums text-[#171717] focus:border-[#2799E8] focus:outline-none"
              />
              {errors.minStockLevel && (
                <p className="mt-1 text-[12px] font-medium text-[#C24141]">
                  {errors.minStockLevel}
                </p>
              )}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E0E0E0] bg-[#F0F1F5]/40 px-3.5 py-2.5">
            <div>
              <span className="block text-[12px] font-medium text-[#171717]">
                Low Stock Warning
              </span>
              <span className="block text-[11px] text-[#888888]">
                Flag product in dashboard when stock drops to or below minimum level
              </span>
            </div>
            <input
              type="checkbox"
              checked={form.lowStockWarning}
              onChange={(e) => onChange('lowStockWarning', e.target.checked)}
              className="h-4 w-4 rounded border-[#E0E0E0] accent-[#2799E8]"
            />
          </label>

          {(isLowStock || isOutOfStock) && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[12px] font-medium ${
                isOutOfStock
                  ? 'bg-[#E66B6B]/12 text-[#C24141]'
                  : 'bg-[#F2B84B]/18 text-[#B27B14]'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {isOutOfStock
                  ? 'Out of stock: 0 units available for storefront checkout.'
                  : `Low stock warning: ${effectiveStock} units is at or below the minimum level (${minLevel}).`}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
