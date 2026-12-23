import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outlineLight'
  | 'primaryLight'
  | 'brand'
  | 'danger'
  | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}

interface ButtonAsLink extends BaseProps {
  to: string;
  type?: never;
  onClick?: () => void;
}

interface ButtonAsNative
  extends BaseProps,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> {
  to?: undefined;
}

export type ButtonProps = ButtonAsLink | ButtonAsNative;

const BASE_CLASSES =
  'inline-flex max-w-full items-center justify-center gap-2 whitespace-normal text-center sm:whitespace-nowrap shrink-0 rounded-lg font-sans font-medium tracking-[0.01em] transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  // Charcoal #1F2328 on #E07B00 yields >5.9:1 WCAG AA contrast
  primary:
    'border border-saffron bg-saffron text-ink hover:bg-saffron-hover hover:border-saffron-hover hover:text-ink',
  secondary:
    'border border-brand bg-white text-brand hover:bg-brand hover:text-white',
  outlineLight:
    'border border-white bg-brand text-white hover:bg-white hover:text-brand',
  primaryLight:
    'border border-white bg-white text-brand hover:bg-ivory hover:border-ivory',
  brand:
    'border border-brand bg-brand text-white hover:bg-ink hover:border-ink',
  danger:
    'border border-danger bg-danger text-white hover:bg-ink hover:border-ink',
  ghost: 'border border-transparent bg-transparent text-brand hover:text-warning px-0',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-4 py-2 text-xs',
  md: 'px-6 py-3 text-sm',
  lg: 'px-7 py-3.5 text-sm sm:text-[15px]',
};

export function Button(props: ButtonProps) {
  const { variant = 'primary', size = 'md', className = '', children } = props;
  const resolvedSize = variant === 'ghost' ? 'text-sm py-1' : SIZE_CLASSES[size];
  const classes = `${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${resolvedSize} ${className}`;

  if ('to' in props && props.to !== undefined) {
    return (
      <Link to={props.to} onClick={props.onClick} className={classes}>
        {children}
      </Link>
    );
  }

  const { variant: _v, size: _s, className: _c, children: _ch, to: _t, type = 'button', ...rest } =
    props;

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
