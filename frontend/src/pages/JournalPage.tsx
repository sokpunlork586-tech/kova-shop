import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { StudioProductImage } from '../components/StudioProductImage';
import { JOURNAL_ARTICLES, PRODUCTS } from '../data/products';
import type { JournalArticle, Product } from '../types/product';

interface JournalPageProps {
  onSelectProduct: (product: Product) => void;
  onBackToShop: () => void;
}

export function JournalPage({ onSelectProduct, onBackToShop }: JournalPageProps) {
  const [activeArticle, setActiveArticle] = useState<JournalArticle | null>(null);

  if (activeArticle) {
    const featured = PRODUCTS.filter((p) => activeArticle.featuredProductIds.includes(p.id));
    return (
      <article className="mx-auto max-w-[820px] px-4 py-10 sm:px-6 lg:py-16">
        <button
          type="button"
          onClick={() => setActiveArticle(null)}
          className="inline-flex items-center gap-1.5 text-[13px] text-[#888888] transition-colors hover:text-[#202020]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All Journal Notes</span>
        </button>

        <div className="mt-6 flex items-center gap-2 text-[12px] text-[#888888]">
          <span>{activeArticle.category}</span>
          <span aria-hidden="true">·</span>
          <span>{activeArticle.date}</span>
          <span aria-hidden="true">·</span>
          <span>{activeArticle.readTime}</span>
        </div>

        <h1 className="mt-3 text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#202020] sm:text-[36px] [text-wrap:balance]">
          {activeArticle.title}
        </h1>
        <p className="mt-3 text-[16px] text-[#888888]">{activeArticle.subtitle}</p>

        <div className="mt-8 aspect-[16/10] w-full overflow-hidden bg-[#F5F5F5]">
          <img
            src={activeArticle.imageSrc}
            alt={activeArticle.title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="mt-8 space-y-5 text-[16px] leading-[1.75] text-[#202020]/85">
          {activeArticle.paragraphs.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </div>

        {featured.length > 0 && (
          <div className="mt-14 border-t border-[#202020]/10 pt-10">
            <h2 className="text-[16px] font-medium text-[#202020]">Mentioned in this Note</h2>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {featured.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProduct(item)}
                  className="group flex flex-col text-left"
                >
                  <div className="aspect-square w-full overflow-hidden bg-[#F5F5F5]">
                    <StudioProductImage
                      src={item.imageSrc}
                      alt={item.name}
                      dyeSpec={item.dyeSpec}
                      colorHex={item.colorHex}
                      className="group-hover:scale-[1.03]"
                    />
                  </div>
                  <span className="mt-2.5 text-[13px] font-medium text-[#202020] group-hover:underline underline-offset-4">
                    {item.name}
                  </span>
                  <span className="mt-0.5 tabular-nums text-[12px] text-[#888888]">
                    ${(item.salePrice ?? item.price).toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
      <div className="flex flex-col justify-between gap-4 border-b border-[#202020]/10 pb-8 sm:flex-row sm:items-end">
        <div className="max-w-xl">
          <span className="text-[12px] text-[#888888]">Editorial Notes</span>
          <h1 className="mt-2 text-[28px] font-medium tracking-[-0.02em] text-[#202020] sm:text-[34px]">
            Studio Journal
          </h1>
          <p className="mt-2 text-[15px] text-[#888888]">
            Essays on material sourcing, organic cotton milling, and calm workspace architecture.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToShop}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#202020] hover:opacity-70"
        >
          <span>Return to Collection</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 md:grid-cols-3">
        {JOURNAL_ARTICLES.map((article) => (
          <article key={article.id} className="group flex flex-col">
            <button
              type="button"
              onClick={() => setActiveArticle(article)}
              className="aspect-[4/3] w-full overflow-hidden bg-[#F5F5F5] text-left"
            >
              <img
                src={article.imageSrc}
                alt={article.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
              />
            </button>

            <div className="mt-4 flex items-center gap-2 text-[12px] text-[#888888]">
              <span>{article.category}</span>
              <span aria-hidden="true">·</span>
              <span>{article.date}</span>
              <span aria-hidden="true">·</span>
              <span>{article.readTime}</span>
            </div>

            <button
              type="button"
              onClick={() => setActiveArticle(article)}
              className="mt-2 text-left text-[18px] font-medium leading-snug text-[#202020] transition-opacity hover:opacity-75"
            >
              {article.title}
            </button>

            <p className="mt-2 flex-1 text-[14px] leading-relaxed text-[#888888]">
              {article.excerpt}
            </p>

            <button
              type="button"
              onClick={() => setActiveArticle(article)}
              className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#202020] hover:opacity-70"
            >
              <span>Read Note</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
