import type { ProductDrawerFormState, ProductFormErrors } from './productFormTypes';

interface ProductPricingProps {
  form: ProductDrawerFormState;
  errors: ProductFormErrors;
  onChange: <K extends keyof ProductDrawerFormState>(
    field: K,
    value: ProductDrawerFormState[K]
  ) => void;
}

export function ProductPricing({ form, errors, onChange }: ProductPricingProps) {
  const cost = Number(form.costPrice);
  const selling = Number(form.sellingPrice);
  const hasValidNumbers = Number.isFinite(selling) && selling > 0;
  const effectiveCost = Number.isFinite(cost) && cost >= 0 ? cost : 0;
  const profitAmount = hasValidNumbers ? selling - effectiveCost : 0;
  const profitMargin = hasValidNumbers ? (profitAmount / selling) * 100 : 0;

  return (
    <section
      aria-labelledby="section-product-pricing"
      className="rounded-xl border border-[#E0E0E0] bg-white p-4 sm:p-5"
    >
      <div className="mb-4">
        <h3 id="section-product-pricing" className="text-[14px] font-semibold text-[#171717]">
          Pricing
        </h3>
        <p className="mt-0.5 text-[12px] text-[#888888]">
          Set unit cost, storefront price, and automatic margin calculations
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="product-cost-price"
            className="block text-[12px] font-medium text-[#171717]"
          >
            Cost Price ($)
          </label>
          <input
            id="product-cost-price"
            type="number"
            min="0"
            step="0.01"
            value={form.costPrice}
            onChange={(e) => onChange('costPrice', e.target.value)}
            placeholder="0.00"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] tabular-nums text-[#171717] focus:border-[#2799E8] focus:outline-none"
          />
          {errors.costPrice && (
            <p className="mt-1 text-[12px] font-medium text-[#C24141]">{errors.costPrice}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="product-selling-price"
            className="block text-[12px] font-medium text-[#171717]"
          >
            Selling Price ($) <span className="text-[#E66B6B]">*</span>
          </label>
          <input
            id="product-selling-price"
            type="number"
            min="0"
            step="0.01"
            value={form.sellingPrice}
            onChange={(e) => onChange('sellingPrice', e.target.value)}
            placeholder="30.00"
            aria-invalid={Boolean(errors.sellingPrice)}
            className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-[13px] tabular-nums text-[#171717] focus:outline-none ${
              errors.sellingPrice
                ? 'border-[#E66B6B] bg-[#E66B6B]/5 focus:border-[#E66B6B]'
                : 'border-[#E0E0E0] bg-white focus:border-[#2799E8]'
            }`}
          />
          {errors.sellingPrice && (
            <p className="mt-1 text-[12px] font-medium text-[#C24141]">{errors.sellingPrice}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="product-compare-price"
            className="block text-[12px] font-medium text-[#171717]"
          >
            Compare-at Price ($)
          </label>
          <input
            id="product-compare-price"
            type="number"
            min="0"
            step="0.01"
            value={form.compareAtPrice}
            onChange={(e) => onChange('compareAtPrice', e.target.value)}
            placeholder="Optional"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] tabular-nums text-[#171717] focus:border-[#2799E8] focus:outline-none"
          />
          {errors.compareAtPrice && (
            <p className="mt-1 text-[12px] font-medium text-[#C24141]">
              {errors.compareAtPrice}
            </p>
          )}
        </div>
      </div>

      {/* Live Profit & Margin Summary */}
      <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#E0E0E0] bg-[#F0F1F5]/55 p-3.5">
        <div>
          <span className="text-[11px] font-medium text-[#888888]">Profit Amount</span>
          <p
            className={`mt-0.5 tabular-nums text-[16px] font-semibold ${
              profitAmount > 0
                ? 'text-[#2D8A5E]'
                : profitAmount < 0
                  ? 'text-[#C24141]'
                  : 'text-[#171717]'
            }`}
          >
            {profitAmount < 0 ? '-' : ''}${Math.abs(profitAmount).toFixed(2)}
          </p>
        </div>
        <div>
          <span className="text-[11px] font-medium text-[#888888]">Profit Margin</span>
          <p
            className={`mt-0.5 tabular-nums text-[16px] font-semibold ${
              profitMargin > 0
                ? 'text-[#2D8A5E]'
                : profitMargin < 0
                  ? 'text-[#C24141]'
                  : 'text-[#171717]'
            }`}
          >
            {profitMargin.toFixed(1)}%
          </p>
        </div>
      </div>
    </section>
  );
}
