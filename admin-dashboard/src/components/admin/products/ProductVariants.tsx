import { Layers, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ProductVariant, VariantSize } from '../../../types/admin';

const COLOR_OPTIONS = [
  'Port',
  'Deep Forest',
  'Bone',
  'Charcoal',
  'Black',
  'Olive',
  'Washed Indigo',
] as const;

const SIZE_OPTIONS: VariantSize[] = ['S', 'M', 'L', 'XL', 'XXL'];

interface ProductVariantsProps {
  parentSku: string;
  defaultPrice: string;
  variants: ProductVariant[];
  error?: string;
  onChange: (variants: ProductVariant[]) => void;
}

function buildVariantSku(parentSku: string, color: string, size: VariantSize): string {
  const base = (parentSku || 'KV-PROD').trim().toUpperCase();
  const colorCode = color
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 3);
  return `${base}-${colorCode || 'CLR'}-${size}`;
}

export function ProductVariants({
  parentSku,
  defaultPrice,
  variants,
  error,
  onChange,
}: ProductVariantsProps) {
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [selectedColors, setSelectedColors] = useState<string[]>(['Bone', 'Deep Forest']);
  const [selectedSizes, setSelectedSizes] = useState<VariantSize[]>(['S', 'M', 'L', 'XL']);
  const [generatorStock, setGeneratorStock] = useState('15');

  const totalVariantStock = variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);

  const toggleColor = (color: string) => {
    setSelectedColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  const toggleSize = (size: VariantSize) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const handleGenerateCombinations = () => {
    if (selectedColors.length === 0 || selectedSizes.length === 0) return;
    const stockVal = Math.max(0, Math.round(Number(generatorStock) || 0));
    const existingPairs = new Set(variants.map((v) => `${v.color}__${v.size}`));
    const parsedPrice = Number(defaultPrice);
    const overridePrice =
      defaultPrice.trim() && Number.isFinite(parsedPrice) && parsedPrice > 0
        ? parsedPrice
        : undefined;

    const generated: ProductVariant[] = [];
    for (const color of selectedColors) {
      for (const size of selectedSizes) {
        if (existingPairs.has(`${color}__${size}`)) continue;
        generated.push({
          id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          color,
          size,
          sku: buildVariantSku(parentSku, color, size),
          stock: stockVal,
          price: overridePrice,
        });
      }
    }

    if (generated.length > 0) {
      onChange([...variants, ...generated]);
    }
    setGeneratorOpen(false);
  };

  const handleAddVariant = () => {
    const nextSize = SIZE_OPTIONS[variants.length % SIZE_OPTIONS.length];
    const defaultColor = variants[variants.length - 1]?.color ?? 'Bone';
    const nextVariant: ProductVariant = {
      id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      color: defaultColor,
      size: nextSize,
      sku: buildVariantSku(parentSku, defaultColor, nextSize),
      stock: 15,
    };
    onChange([...variants, nextVariant]);
  };

  const handleUpdateVariant = (
    id: string,
    patch: Partial<ProductVariant>,
    autoUpdateSku = false
  ) => {
    onChange(
      variants.map((variant) => {
        if (variant.id !== id) return variant;
        const updated = { ...variant, ...patch };
        if (autoUpdateSku) {
          updated.sku = buildVariantSku(parentSku, updated.color, updated.size);
        }
        return updated;
      })
    );
  };

  const handleRemoveVariant = (id: string) => {
    onChange(variants.filter((variant) => variant.id !== id));
  };

  return (
    <section
      aria-labelledby="section-product-variants"
      className="rounded-xl border border-[#E0E0E0] bg-white p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 id="section-product-variants" className="text-[15px] font-semibold text-[#171717]">
              Product Variants
            </h3>
            {variants.length > 0 && (
              <span className="rounded-full bg-[#E8F4FC] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[#2799E8]">
                {variants.length} variants · {totalVariantStock} total units
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12px] text-[#888888]">
            Configure colors, sizes, SKUs, stock quantities, and optional price overrides
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setGeneratorOpen((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[12px] font-medium text-[#171717] transition-colors hover:border-[#2799E8] hover:text-[#2799E8]"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Generate Combinations</span>
          </button>

          <button
            type="button"
            onClick={handleAddVariant}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#2799E8]/40 bg-[#E8F4FC] px-3 text-[12px] font-medium text-[#2799E8] transition-colors hover:bg-[#2799E8] hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Variant</span>
          </button>
        </div>
      </div>

      {/* Bulk Combination Generator */}
      {generatorOpen && (
        <div className="mb-4 rounded-xl border border-[#2799E8]/30 bg-[#E8F4FC]/35 p-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <span className="block text-[12px] font-medium text-[#171717]">Select Colors</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {COLOR_OPTIONS.map((color) => {
                  const active = selectedColors.includes(color);
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => toggleColor(color)}
                      className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors ${
                        active
                          ? 'bg-[#2799E8] text-white'
                          : 'border border-[#E0E0E0] bg-white text-[#171717] hover:border-[#2799E8]'
                      }`}
                    >
                      {color}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-[12px] font-medium text-[#171717]">Select Sizes</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SIZE_OPTIONS.map((size) => {
                  const active = selectedSizes.includes(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => toggleSize(size)}
                      className={`min-w-[40px] rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors ${
                        active
                          ? 'bg-[#171717] text-white'
                          : 'border border-[#E0E0E0] bg-white text-[#171717] hover:border-[#171717]'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-[#E0E0E0]/80 pt-3">
            <div className="w-40">
              <label className="block text-[11px] font-medium text-[#171717]">
                Initial Stock Each
              </label>
              <input
                type="number"
                min={0}
                value={generatorStock}
                onChange={(e) => setGeneratorStock(e.target.value)}
                className="mt-1 h-8 w-full rounded-lg border border-[#E0E0E0] bg-white px-2.5 text-[12px] tabular-nums focus:border-[#2799E8] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGeneratorOpen(false)}
                className="h-8 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[12px] font-medium text-[#171717] hover:bg-[#F0F1F5]"
              >
                Close
              </button>
              <button
                type="button"
                disabled={selectedColors.length === 0 || selectedSizes.length === 0}
                onClick={handleGenerateCombinations}
                className="h-8 rounded-lg bg-[#2799E8] px-3.5 text-[12px] font-medium text-white hover:bg-[#1E87D1] disabled:opacity-45"
              >
                Generate ({selectedColors.length * selectedSizes.length} combinations)
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <p className="mb-3 text-[12px] font-medium text-[#C24141]">{error}</p>}

      {variants.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E0E0E0] bg-[#F0F1F5]/40 px-4 py-6 text-center">
          <p className="text-[13px] font-medium text-[#171717]">No variants added yet</p>
          <p className="mt-1 text-[12px] text-[#888888]">
            Use &ldquo;Add Variant&rdquo; or &ldquo;Generate Combinations&rdquo; to add Color × Size rows.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {variants.map((variant, index) => (
            <div
              key={variant.id}
              className="rounded-xl border border-[#E0E0E0] bg-[#F0F1F5]/35 p-3"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#888888]">
                  Variant #{index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveVariant(variant.id)}
                  aria-label={`Remove variant ${index + 1}`}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[#888888] transition-colors hover:bg-[#E66B6B]/12 hover:text-[#C24141]"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium text-[#888888]">Color</label>
                  <select
                    value={variant.color}
                    onChange={(e) =>
                      handleUpdateVariant(variant.id, { color: e.target.value }, true)
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-[#E0E0E0] bg-white px-2.5 text-[12px] text-[#171717] focus:border-[#2799E8] focus:outline-none"
                  >
                    {COLOR_OPTIONS.map((color) => (
                      <option key={color} value={color}>
                        {color}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#888888]">Size</label>
                  <select
                    value={variant.size}
                    onChange={(e) =>
                      handleUpdateVariant(
                        variant.id,
                        { size: e.target.value as VariantSize },
                        true
                      )
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-[#E0E0E0] bg-white px-2 text-[12px] text-[#171717] focus:border-[#2799E8] focus:outline-none"
                  >
                    {SIZE_OPTIONS.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium text-[#888888]">
                    Variant SKU
                  </label>
                  <input
                    type="text"
                    value={variant.sku}
                    onChange={(e) =>
                      handleUpdateVariant(variant.id, { sku: e.target.value.toUpperCase() })
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-[#E0E0E0] bg-white px-2.5 font-mono text-[12px] uppercase text-[#171717] focus:border-[#2799E8] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#888888]">Stock</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={variant.stock}
                    onChange={(e) =>
                      handleUpdateVariant(variant.id, {
                        stock: Math.max(0, Math.round(Number(e.target.value) || 0)),
                      })
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-[#E0E0E0] bg-white px-2.5 text-[12px] tabular-nums text-[#171717] focus:border-[#2799E8] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#888888]">
                    Price ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder={defaultPrice || 'Default'}
                    value={variant.price ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value;
                      handleUpdateVariant(variant.id, {
                        price: raw === '' ? undefined : Math.max(0, Number(raw)),
                      });
                    }}
                    className="mt-1 h-9 w-full rounded-lg border border-[#E0E0E0] bg-white px-2.5 text-[12px] tabular-nums text-[#171717] placeholder:text-[#888888] focus:border-[#2799E8] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
