interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'onDark' | 'onLight';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 w-9',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
};

/**
 * Official OjasKumbh 360 emblem cropped cleanly from the uploaded brand mark.
 */
export function BrandMark({ size = 'sm', tone = 'onDark' }: BrandMarkProps) {
  const borderClass = tone === 'onDark' ? 'border border-white/25' : 'border border-brand/15';

  return (
    <img
      src="/assets/aistudio/ojaskumbh-logo.png"
      alt=""
      aria-hidden="true"
      width={256}
      height={256}
      className={`${SIZE_CLASSES[size]} ${borderClass} shrink-0 rounded-lg bg-[#132655] object-cover`}
    />
  );
}
