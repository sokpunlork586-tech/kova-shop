import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ASSETS } from '../data/products';
import type { Category } from '../types/product';

interface HeroSlide {
  id: string;
  title: string;
  description: string;
  ctaLabel: string;
  imageSrc: string;
  imageAlt: string;
  imagePositionClass: string;
  bgClass: string;
  scrimLeftClass: string;
  scrimBottomClass: string;
  targetCategory?: Category;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'essential-collection',
    title: 'New Essential Collection',
    description: 'Discover everyday essentials crafted from organic heavyweight cotton.',
    ctaLabel: 'Learn More',
    imageSrc: ASSETS.hero,
    imageAlt:
      'Model wearing organic bone cotton essential tee next to folded minimalist tees on a warm beige backdrop',
    imagePositionClass: 'object-[76%_20%] sm:object-[72%_20%] lg:object-center',
    bgClass: 'bg-[#C9A38F]',
    scrimLeftClass:
      'from-[#C9A38F]/92 via-[#C9A38F]/55 to-transparent sm:from-[#C9A38F]/75 sm:via-[#C9A38F]/20 sm:to-transparent',
    scrimBottomClass: 'from-[#B9927D]/55 to-transparent',
  },
  {
    id: 'heavyweight-fleece',
    title: 'Heavyweight Fleece Layers',
    description: '380gsm brushed organic cotton crewnecks built for warmth and structure.',
    ctaLabel: "Shop Men's Fleece",
    imageSrc: ASSETS.heroFleece,
    imageAlt:
      'Model wearing deep forest heavyweight crewneck sweatshirt beside folded port and bone layers',
    imagePositionClass: 'object-[74%_15%] sm:object-[70%_18%] lg:object-center',
    bgClass: 'bg-[#D5CEC5]',
    scrimLeftClass:
      'from-[#D5CEC5]/92 via-[#D5CEC5]/55 to-transparent sm:from-[#D5CEC5]/75 sm:via-[#D5CEC5]/20 sm:to-transparent',
    scrimBottomClass: 'from-[#C5BDB3]/55 to-transparent',
    targetCategory: 'Men',
  },
  {
    id: 'workspace-objects',
    title: 'Tactile Workspace Objects',
    description: 'Solid American walnut, speckled stoneware, and waxed canvas for calmer desks.',
    ctaLabel: 'Explore Objects',
    imageSrc: ASSETS.heroObjects,
    imageAlt:
      'American walnut desk organizer tray, speckled stoneware mug, and khaki waxed canvas tote in morning light',
    imagePositionClass: 'object-[72%_65%] sm:object-[68%_55%] lg:object-center',
    bgClass: 'bg-[#E3DDD5]',
    scrimLeftClass:
      'from-[#E3DDD5]/92 via-[#E3DDD5]/55 to-transparent sm:from-[#E3DDD5]/75 sm:via-[#E3DDD5]/20 sm:to-transparent',
    scrimBottomClass: 'from-[#D4CCC2]/55 to-transparent',
    targetCategory: 'Objects',
  },
];

const AUTO_ADVANCE_MS = 6500;

interface HeroProps {
  onLearnMore: () => void;
  onExploreCategory?: (category: Category) => void;
}

export function Hero({ onLearnMore, onExploreCategory }: HeroProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const slideCount = HERO_SLIDES.length;
  const activeSlide = HERO_SLIDES[activeIndex];

  const goToSlide = useCallback(
    (nextIndex: number) => {
      setActiveIndex(((nextIndex % slideCount) + slideCount) % slideCount);
    },
    [slideCount],
  );

  const handleNext = useCallback(() => {
    goToSlide(activeIndex + 1);
  }, [activeIndex, goToSlide]);

  const handlePrev = useCallback(() => {
    goToSlide(activeIndex - 1);
  }, [activeIndex, goToSlide]);

  useEffect(() => {
    if (isPaused || slideCount <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [isPaused, slideCount]);

  const handleCtaClick = (slide: HeroSlide) => {
    if (slide.targetCategory && onExploreCategory) {
      onExploreCategory(slide.targetCategory);
      return;
    }
    onLearnMore();
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured collections"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleNext();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handlePrev();
        }
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const deltaX = endX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(deltaX) > 40) {
          if (deltaX < 0) handleNext();
          else handlePrev();
        }
      }}
      className={`relative w-full overflow-hidden transition-colors duration-700 ${activeSlide.bgClass}`}
    >
      <div className="relative mx-auto h-[360px] max-w-[1440px] sm:h-[400px] lg:h-[440px]">
        {HERO_SLIDES.map((slide, index) => {
          const isActive = index === activeIndex;
          const HeadingTag = isActive ? 'h1' : 'h2';

          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${slideCount}: ${slide.title}`}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-opacity duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isActive ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
              }`}
            >
              {/* Full-bleed campaign photography framed cleanly on the editorial backdrop */}
              <img
                src={slide.imageSrc}
                alt={slide.imageAlt}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover transition-transform duration-1000 ease-out ${
                  slide.imagePositionClass
                } ${isActive ? 'scale-100' : 'scale-[1.02]'}`}
              />

              {/* Subtle directional scrim on mobile/left edge to guarantee >=4.5:1 typography legibility */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${slide.scrimLeftClass}`}
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t sm:hidden ${slide.scrimBottomClass}`}
              />

              {/* Bottom-left editorial copy block matching the UGMONK visual hierarchy */}
              <div className="absolute inset-0 mx-auto flex max-w-[1320px] items-end px-5 pb-14 sm:px-8 sm:pb-12 lg:px-10 lg:pb-14">
                <div
                  className={`max-w-md text-[#202020] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isActive ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
                  }`}
                >
                  <HeadingTag className="text-[clamp(1.85rem,3.4vw,2.75rem)] font-medium leading-[1.12] tracking-[-0.025em] text-[#202020] [text-wrap:balance]">
                    {slide.title}
                  </HeadingTag>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-[#202020]/85 sm:text-[16px]">
                    {slide.description}
                  </p>
                  <div className="mt-6">
                    <button
                      type="button"
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => handleCtaClick(slide)}
                      className="group inline-flex items-center gap-2.5 whitespace-nowrap border-b border-[#202020] pb-1.5 text-[14px] font-medium tracking-[0.01em] text-[#202020] transition-opacity duration-150 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020]"
                    >
                      <span>{slide.ctaLabel}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                        strokeWidth={1.75}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Quiet bottom-right slide controls & progress indicators */}
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 mx-auto flex max-w-[1320px] items-center justify-end px-5 sm:bottom-8 sm:px-8 lg:bottom-12 lg:px-10">
          <div className="pointer-events-auto flex items-center gap-3 bg-white/75 px-3 py-1.5 backdrop-blur-sm">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Choose slide">
              {HERO_SLIDES.map((slide, index) => {
                const isSelected = index === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={`Go to slide ${index + 1}: ${slide.title}`}
                    onClick={() => goToSlide(index)}
                    className="group py-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
                  >
                    <span
                      className={`block h-[2px] transition-all duration-300 ${
                        isSelected
                          ? 'w-7 bg-[#202020]'
                          : 'w-3.5 bg-[#202020]/30 group-hover:bg-[#202020]/60'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <span className="h-3 w-px bg-[#202020]/15" aria-hidden="true" />

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous slide"
                className="flex h-7 w-7 items-center justify-center text-[#202020]/80 transition-colors hover:bg-[#202020]/10 hover:text-[#202020] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next slide"
                className="flex h-7 w-7 items-center justify-center text-[#202020]/80 transition-colors hover:bg-[#202020]/10 hover:text-[#202020] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#202020]"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
