import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Landmark } from 'lucide-react';
import { getResponsiveSrcSet } from '../data/siteConfig';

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
      className={`group flex h-full flex-col overflow-hidden rounded-lg border border-hairline bg-white transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-saffron ${className}`}
    >
      <Link
        to={to}
        className={`relative block overflow-hidden bg-ivory ${
          imageHeightClass ?? (featured ? 'aspect-[16/10] lg:aspect-[16/9]' : 'aspect-[4/3]')
        }`}
        tabIndex={-1}
        aria-hidden="true"
      >
        {!imageFailed ? (
          <img
            src={image}
            srcSet={getResponsiveSrcSet(image)}
            sizes={
              featured
                ? '(min-width: 1024px) 66vw, 100vw'
                : '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw'
            }
            alt={imageAlt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${imagePosition}`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-brand p-6 text-white">
            <Landmark className="h-8 w-8 stroke-[1.5]" aria-hidden="true" />
            <span className="font-serif text-lg">{title}</span>
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between p-6">
        <div className="min-w-0">
          {location && (
            <p className="mb-2 font-sans text-xs font-medium tracking-[0.08em] text-warning uppercase break-words">
              {location}
            </p>
          )}
          <h3
            className={`font-serif font-semibold text-brand leading-[1.2] break-words ${
              featured ? 'text-2xl sm:text-[1.75rem]' : 'text-xl sm:text-[1.35rem]'
            }`}
          >
            {title}
          </h3>
          <p className="mt-3 font-sans text-sm leading-[1.65] text-ink-muted break-words">
            {description}
          </p>
        </div>

        <div className="mt-6 border-t border-hairline pt-4">
          <Link
            to={to}
            className="inline-flex items-center gap-2 font-sans text-sm font-medium text-brand transition-colors duration-200 hover:text-warning focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            <span>{linkLabel}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
