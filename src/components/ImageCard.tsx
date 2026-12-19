import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Landmark } from 'lucide-react';

interface ImageCardProps {
  image: string;
  imageAlt: string;
  imagePosition?: string;
  title: string;
  location?: string;
  description: string;
  linkLabel: string;
  to: string;
  featured?: boolean;
  imageHeightClass?: string;
  className?: string;
}

export function ImageCard({
  image,
  imageAlt,
  imagePosition = 'object-center',
  title,
  location,
  description,
  linkLabel,
  to,
  featured = false,
  imageHeightClass,
  className = '',
}: ImageCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden bg-white border border-hairline/90 rounded-xl transition-shadow duration-300 hover:shadow-[0_18px_40px_-20px_rgba(41,19,77,0.22)] ${className}`}
    >
      <Link
        to={to}
        className={`relative block overflow-hidden bg-ivory-warm ${
          imageHeightClass ?? (featured ? 'aspect-[16/10] lg:aspect-[16/9]' : 'aspect-[4/3]')
        }`}
        tabIndex={-1}
        aria-hidden="true"
      >
        {!imageFailed ? (
          <img
            src={image}
            alt={imageAlt}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className={`h-full w-full object-cover ${imagePosition} transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-brand-deep via-brand to-saffron/80 p-6 text-white/90">
            <Landmark className="h-8 w-8 stroke-[1.5]" aria-hidden="true" />
            <span className="font-serif text-lg">{title}</span>
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between p-6 sm:p-7">
        <div className="min-w-0">
          {location && (
            <p className="mb-2 font-sans text-xs font-medium tracking-[0.08em] text-gold uppercase break-words">
              {location}
            </p>
          )}
          <h3
            className={`font-serif font-medium text-brand-deep leading-[1.2] break-words ${
              featured ? 'text-2xl sm:text-[1.75rem]' : 'text-xl sm:text-[1.4rem]'
            }`}
          >
            {title}
          </h3>
          <p className="mt-3 font-sans text-sm sm:text-[15px] leading-[1.65] text-ink-muted break-words">
            {description}
          </p>
        </div>

        <div className="mt-6 pt-4 border-t border-hairline/70">
          <Link
            to={to}
            className="inline-flex items-center gap-2 font-sans text-sm font-medium text-brand transition-colors duration-200 hover:text-saffron focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            <span>{linkLabel}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
