import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

export type ButtonVariant = 'primary' | 'secondary' | 'outlineLight' | 'primaryLight' | 'ghost';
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
  'inline-flex max-w-full items-center justify-center gap-2 whitespace-normal text-center sm:whitespace-nowrap shrink-0 rounded-full font-sans font-medium tracking-[0.01em] transition-all duration-200 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-saffron disabled:opacity-50 disabled:cursor-not-allowed';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-saffron text-white hover:bg-saffron-hover shadow-sm hover:shadow-md active:scale-[0.99]',
  secondary:
    'border border-brand/25 bg-transparent text-brand hover:bg-brand hover:text-white hover:border-brand',
  outlineLight:
    'border border-white/60 bg-white/10 text-white backdrop-blur-xs hover:bg-white hover:text-brand-deep hover:border-white',
  primaryLight:
    'bg-white text-brand-deep hover:bg-ivory-warm shadow-sm hover:shadow-md active:scale-[0.99]',
  ghost: 'text-brand hover:text-saffron bg-transparent px-0',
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
