import { Calendar, Eye } from 'lucide-react';
import type { ProductPublicationStatus, ProductVisibility } from '../../../types/admin';
import type { ProductDrawerFormState } from './productFormTypes';

interface ProductPublishingProps {
  form: ProductDrawerFormState;
  onChange: <K extends keyof ProductDrawerFormState>(
    field: K,
    value: ProductDrawerFormState[K]
  ) => void;
}

const STATUSES: ProductPublicationStatus[] = ['Active', 'Draft', 'Archived'];
const VISIBILITIES: ProductVisibility[] = ['Online Store', 'Storefront & POS', 'Hidden'];

export function ProductPublishing({ form, onChange }: ProductPublishingProps) {
  return (
    <section
      aria-labelledby="section-product-publishing"
      className="rounded-xl border border-[#E0E0E0] bg-white p-5"
    >
      <div className="mb-4">
        <h3 id="section-product-publishing" className="text-[15px] font-semibold text-[#171717]">
          Publishing
        </h3>
        <p className="mt-0.5 text-[12px] text-[#888888]">
          Control catalog status, storefront visibility, and optional schedule
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="publishing-status"
            className="block text-[12px] font-medium text-[#171717]"
          >
            Product Status
          </label>
          <select
            id="publishing-status"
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

        <div>
          <label
            htmlFor="publishing-visibility"
            className="block text-[12px] font-medium text-[#171717]"
          >
            Visibility
          </label>
          <div className="relative mt-1.5">
            <Eye className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
            <select
              id="publishing-visibility"
              value={form.visibility}
              onChange={(e) => onChange('visibility', e.target.value as ProductVisibility)}
              className="h-10 w-full rounded-lg border border-[#E0E0E0] bg-white pl-9 pr-3 text-[13px] text-[#171717] focus:border-[#2799E8] focus:outline-none"
            >
              {VISIBILITIES.map((vis) => (
                <option key={vis} value={vis}>
                  {vis}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="publishing-date"
            className="block text-[12px] font-medium text-[#171717]"
          >
            Publish Date <span className="text-[11px] font-normal text-[#888888]">(Optional)</span>
          </label>
          <div className="relative mt-1.5">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
            <input
              id="publishing-date"
              type="date"
              value={form.publishDate}
              onChange={(e) => onChange('publishDate', e.target.value)}
              className="h-10 w-full rounded-lg border border-[#E0E0E0] bg-white pl-9 pr-3 text-[13px] text-[#171717] focus:border-[#2799E8] focus:outline-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
