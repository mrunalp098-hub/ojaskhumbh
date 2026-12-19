import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  optional?: boolean;
  helperText?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  required = false,
  optional = false,
  helperText,
  error,
  className = '',
  children,
}: FormFieldProps) {
  const { t } = useTranslation();

  // Translate Zod error keys dynamically so switching languages updates errors in place.
  const translatedError = error ? t(error, { defaultValue: error }) : undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label
        htmlFor={id}
        className="flex flex-wrap items-baseline justify-between gap-2 font-sans text-sm font-medium text-brand-deep"
      >
        <span>
          {label}
          {required && (
            <span
              className="ml-1 text-saffron"
              aria-hidden="true"
            >
              *
            </span>
          )}
          {required && <span className="sr-only"> ({t('forms.requiredIndicator')})</span>}
        </span>
        {optional && !required && (
          <span className="text-xs font-normal text-ink-subtle">
            {t('forms.optionalLabel')}
          </span>
        )}
      </label>

      {children}

      {helperText && !translatedError && (
        <p id={`${id}-helper`} className="font-sans text-xs leading-relaxed text-ink-subtle">
          {helperText}
        </p>
      )}

      {translatedError && (
        <p
          id={`${id}-error`}
          role="alert"
          className="font-sans text-xs font-medium leading-relaxed text-red-700"
        >
          {translatedError}
        </p>
      )}
    </div>
  );
}
