interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  tone?: 'dark' | 'light';
  as?: 'h1' | 'h2';
  className?: string;
  id?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  tone = 'dark',
  as = 'h2',
  className = '',
  id,
}: SectionHeadingProps) {
  const isCenter = align === 'center';
  const isLight = tone === 'light';
  const HeadingTag = as;

  return (
    <div
      className={`${isCenter ? 'mx-auto text-center max-w-2xl' : 'max-w-2xl'} ${className}`}
    >
      {eyebrow && (
        <div
          className={`mb-4 flex items-center gap-3 ${isCenter ? 'justify-center' : 'justify-start'}`}
        >
          <span
            aria-hidden="true"
            className={`h-px w-8 shrink-0 ${isLight ? 'bg-gold-light' : 'bg-gold'}`}
          />
          <span
            className={`font-sans text-xs font-medium tracking-[0.16em] uppercase ${
              isLight ? 'text-gold-light' : 'text-saffron'
            }`}
          >
            {eyebrow}
          </span>
        </div>
      )}

      <HeadingTag
        id={id}
        className={`font-serif text-[clamp(2rem,3.4vw,3.1rem)] font-medium leading-[1.14] tracking-[-0.015em] ${
          isLight ? 'text-white' : 'text-brand-deep'
        }`}
      >
        {title}
      </HeadingTag>

      {subtitle && (
        <p
          className={`mt-5 font-sans text-[15px] sm:text-base leading-[1.7] ${
            isLight ? 'text-white/85' : 'text-ink-muted'
          }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
