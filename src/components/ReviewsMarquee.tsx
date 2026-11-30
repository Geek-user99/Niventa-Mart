import React from 'react';
import { Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const ReviewsMarquee: React.FC = () => {
  const { reviews } = useStore();

  if (reviews.length === 0) return null;

  const hasSampleReviews = reviews.some((r) => r.isSample);

  return (
    <section
      className="border-t border-[#E4E7E5] bg-[#F8F9F8] py-14 sm:py-16 overflow-hidden"
      aria-label="Customer Reviews"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#00875A]">
            Community Feedback
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0D0C]">
            Customer Impressions
          </h2>
        </div>
        {hasSampleReviews && (
          <p className="text-xs text-[#525855]">
            Sample preview reviews shown · Manage or disable in Admin Settings before launch
          </p>
        )}
      </div>

      {/* Continuous Right-to-Left Marquee */}
      <div className="relative w-full overflow-hidden">
        <div
          className="animate-marquee gap-5 px-4"
          style={{ ['--marquee-duration' as string]: '38s' }}
        >
          {[...reviews, ...reviews].map((review, idx) => (
            <article
              key={`${review.id}-${idx}`}
              className="w-[310px] sm:w-[360px] shrink-0 rounded-xl border border-[#E4E7E5] bg-white p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-[#00875A]" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: review.rating }).map((_, sIdx) => (
                      <Star key={sIdx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  {review.isSample && (
                    <span className="text-[11px] font-medium text-[#525855]">Sample</span>
                  )}
                </div>

                <p className="mt-3 text-sm text-[#0B0D0C] leading-relaxed">
                  &ldquo;{review.reviewText}&rdquo;
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E4E7E5]/80">
                <p className="text-xs font-semibold text-[#0B0D0C]">{review.authorName}</p>
                <p className="text-xs text-[#525855] truncate">
                  {review.location} · {review.productTitle}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
