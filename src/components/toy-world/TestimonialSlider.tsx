import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import type { ToyTestimonial } from './testimonialsHelper';

interface TestimonialSliderProps {
  reviews: ToyTestimonial[];
  onPreviewImage: (img: { url: string; name: string }) => void;
  paused?: boolean;
  autoSlideMs?: number;
}

const SliderCardImage: React.FC<{
  src: string;
  alt: string;
  onClick: () => void;
}> = ({ src, alt, onClick }) => {
  const [loaded, setLoaded] = useState(false);

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-2xl overflow-hidden border-[2.5px] border-[#221B4D] bg-white cursor-zoom-in group block"
      title="বড় করে দেখতে ক্লিক করুন"
    >
      <div className="relative aspect-[4/3] w-full flex items-center justify-center bg-white">
        {!loaded && (
          <div
            className="absolute inset-0 toy-shimmer bg-[#FBF1DC]/60"
            aria-hidden="true"
          />
        )}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={`w-full h-full object-contain p-1 group-hover:scale-[1.03] transition-all duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    </button>
  );
};

function getCardsPerView(width: number): number {
  if (width >= 1024) return 3;
  if (width >= 640) return 2;
  return 1;
}

export const TestimonialSlider: React.FC<TestimonialSliderProps> = ({
  reviews,
  onPreviewImage,
  paused = false,
  autoSlideMs = 3500,
}) => {
  const [cardsPerView, setCardsPerView] = useState<number>(() =>
    typeof window !== 'undefined' ? getCardsPerView(window.innerWidth) : 3
  );
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [gapPx, setGapPx] = useState<number>(24);
  const touchStartX = useRef<number | null>(null);

  // Track responsive cards-per-view and gap
  useEffect(() => {
    const handleResize = () => {
      const next = getCardsPerView(window.innerWidth);
      setCardsPerView(next);
      setGapPx(window.innerWidth >= 640 ? 24 : 16);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const total = reviews.length;
  const maxIndex = Math.max(0, total - cardsPerView);
  const canSlide = total > cardsPerView;
  const safeIndex = Math.min(currentIndex, maxIndex);

  const handleNext = useCallback(() => {
    if (!canSlide) return;
    setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  }, [canSlide, maxIndex]);

  const handlePrev = useCallback(() => {
    if (!canSlide) return;
    setCurrentIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  }, [canSlide, maxIndex]);

  // Automatic sliding loop (pauses on hover or lightbox open)
  useEffect(() => {
    if (!canSlide || isHovered || paused) return;
    const timer = setInterval(handleNext, autoSlideMs);
    return () => clearInterval(timer);
  }, [canSlide, isHovered, paused, handleNext, autoSlideMs]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    setIsHovered(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current !== null) {
      const diff = touchStartX.current - e.changedTouches[0].clientX;
      if (diff > 45) handleNext();
      else if (diff < -45) handlePrev();
    }
    touchStartX.current = null;
    setIsHovered(false);
  };

  const stepPercent = 100 / cardsPerView;
  const cardBasisStyle: React.CSSProperties = {
    flex: `0 0 calc((100% - ${(cardsPerView - 1) * gapPx}px) / ${cardsPerView})`,
  };
  const trackTransform = `translateX(calc(-${safeIndex} * (${stepPercent}% + ${gapPx / cardsPerView}px)))`;

  return (
    <div
      className="relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top-Right Prev/Next Controls (when scrollable) */}
      {canSlide && (
        <div className="flex items-center justify-between mb-5 px-1">
          <span className="text-xs font-extrabold text-[#221B4D]/70 bg-white/80 px-3 py-1 rounded-full border-[2px] border-[#221B4D]">
            মোট {total}টি রিভিউ
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="আগের রিভিউ"
              className="neo-btn w-10 h-10 rounded-full bg-white hover:bg-[#FDCF3E] border-[2.5px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] flex items-center justify-center text-[#221B4D] cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="পরের রিভিউ"
              className="neo-btn w-10 h-10 rounded-full bg-[#FDCF3E] hover:bg-[#E04F1F] hover:text-white border-[2.5px] border-[#221B4D] shadow-[3px_3px_0_#221B4D] flex items-center justify-center text-[#221B4D] cursor-pointer"
            >
              <ChevronRight className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>
        </div>
      )}

      {/* Single-Row Viewport (Extra bottom & right padding so offset shadows + bubble tails never clip!) */}
      <div className="overflow-hidden -mx-1 px-1 pt-1 pb-6 pr-2.5">
        <motion.div
          className="flex items-stretch transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            gap: `${gapPx}px`,
            transform: trackTransform,
          }}
        >
          {reviews.map((review) => (
            <article
              key={review.id}
              style={cardBasisStyle}
              className="relative bg-white rounded-[22px] border-[3px] border-[#221B4D] shadow-[5px_5px_0_#221B4D] p-5 sm:p-6 flex flex-col gap-3 min-w-0"
            >
              {/* Star Rating */}
              <div
                className="flex items-center gap-0.5 text-[#E04F1F]"
                aria-label={`${review.rating || 5} স্টার রেটিং`}
              >
                {Array.from({ length: 5 }).map((_, s) => (
                  <Star
                    key={s}
                    className={`w-4 h-4 ${
                      s < (review.rating || 5)
                        ? 'fill-[#E04F1F] text-[#E04F1F]'
                        : 'text-[#221B4D]/20'
                    }`}
                  />
                ))}
              </div>

              {/* Optional Review Image (object-contain so full Messenger screenshots are readable!) */}
              {review.imageUrl && (
                <SliderCardImage
                  src={review.imageUrl}
                  alt={review.customerName}
                  onClick={() =>
                    onPreviewImage({
                      url: review.imageUrl!,
                      name: review.customerName,
                    })
                  }
                />
              )}

              {/* Optional Review Text */}
              {review.text && (
                <p className="text-sm text-[#221B4D]/85 font-semibold leading-relaxed whitespace-pre-wrap">
                  {review.text}
                </p>
              )}

              {/* Customer Name */}
              <p className="text-sm font-extrabold text-[#221B4D] pt-1 mt-auto">
                {review.customerName}
              </p>

              {/* Speech Bubble Tail */}
              <span
                className="absolute -bottom-[14px] left-8 w-5 h-5 bg-white border-r-[3px] border-b-[3px] border-[#221B4D] rotate-45"
                aria-hidden="true"
              />
            </article>
          ))}
        </motion.div>
      </div>

      {/* Dot Indicators */}
      {canSlide && (
        <div className="flex items-center justify-center gap-2 pt-2">
          {Array.from({ length: maxIndex + 1 }).map((_, dotIdx) => {
            const isActive = safeIndex === dotIdx;
            return (
              <button
                key={dotIdx}
                type="button"
                onClick={() => setCurrentIndex(dotIdx)}
                aria-label={`স্লাইড ${dotIdx + 1}`}
                className={`h-3 rounded-full border-[2px] border-[#221B4D] transition-all cursor-pointer ${
                  isActive
                    ? 'w-8 bg-[#E04F1F] shadow-[2px_2px_0_#221B4D]'
                    : 'w-3 bg-white hover:bg-[#FDCF3E]'
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
