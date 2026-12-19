import {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Check, ChevronDown, Loader2, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { filterCountries, getCountryOptions } from '../../lib/countries';
import { useLanguage } from '../../i18n/useLanguage';

const CONTROL_BASE =
  'w-full rounded-xl border border-hairline bg-white px-4 py-3 font-sans text-sm text-ink placeholder:text-ink-subtle/70 transition-colors duration-150 focus:border-brand focus:outline-none focus:ring-2 focus:ring-saffron/30 disabled:cursor-not-allowed disabled:bg-ivory-warm/70 disabled:opacity-70';

const CONTROL_ERROR = 'border-red-500 focus:border-red-600 focus:ring-red-200';

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  ({ hasError = false, className = '', ...rest }, ref) => (
    <input
      ref={ref}
      aria-invalid={hasError || undefined}
      className={`${CONTROL_BASE} ${hasError ? CONTROL_ERROR : ''} ${className}`}
      {...rest}
    />
  ),
);
TextInput.displayName = 'TextInput';

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ hasError = false, className = '', rows = 4, ...rest }, ref) => (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={hasError || undefined}
      className={`${CONTROL_BASE} resize-y leading-relaxed ${hasError ? CONTROL_ERROR : ''} ${className}`}
      {...rest}
    />
  ),
);
TextArea.displayName = 'TextArea';

export interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const SelectInput = forwardRef<HTMLSelectElement, SelectInputProps>(
  ({ hasError = false, className = '', children, ...rest }, ref) => (
    <div className="relative">
      <select
        ref={ref}
        aria-invalid={hasError || undefined}
        className={`${CONTROL_BASE} appearance-none pr-10 ${hasError ? CONTROL_ERROR : ''} ${className}`}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
      />
    </div>
  ),
);
SelectInput.displayName = 'SelectInput';

export interface TagOption {
  value: string;
  label: string;
}

interface MultiSelectTagsProps {
  id: string;
  options: readonly TagOption[];
  value: readonly string[];
  onChange: (next: string[]) => void;
  hasError?: boolean;
}

export function MultiSelectTags({
  id,
  options,
  value,
  onChange,
  hasError = false,
}: MultiSelectTagsProps) {
  const toggle = (optionValue: string) => {
    if (value.includes(optionValue)) {
      onChange(value.filter((item) => item !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  };

  return (
    <div
      id={id}
      role="group"
      aria-invalid={hasError || undefined}
      className={`flex flex-wrap gap-2 rounded-xl border p-3 ${
        hasError ? 'border-red-500 bg-red-50/20' : 'border-hairline bg-ivory/60'
      }`}
    >
      {options.map((opt) => {
        const selected = value.includes(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={selected}
            onClick={() => toggle(opt.value)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-sans text-xs sm:text-[13px] font-medium transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
              selected
                ? 'border-brand bg-brand text-white shadow-xs'
                : 'border-hairline bg-white text-ink-muted hover:border-brand/40 hover:text-brand-deep'
            }`}
          >
            {selected && <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface SearchableCountrySelectProps {
  id: string;
  value: string;
  onChange: (countryCode: string) => void;
  hasError?: boolean;
}

export function SearchableCountrySelect({
  id,
  value,
  onChange,
  hasError = false,
}: SearchableCountrySelectProps) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const countries = useMemo(() => getCountryOptions(language), [language]);
  const filtered = useMemo(() => filterCountries(query, countries), [query, countries]);
  const selectedCountry = useMemo(
    () => countries.find((c) => c.code === value || c.englishName === value),
    [countries, value],
  );

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    requestAnimationFrame(() => searchRef.current?.focus());
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={hasError || undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`${CONTROL_BASE} flex items-center justify-between text-left cursor-pointer ${
          hasError ? CONTROL_ERROR : ''
        }`}
      >
        <span className={selectedCountry ? 'text-ink' : 'text-ink-subtle/75'}>
          {selectedCountry ? selectedCountry.name : t('forms.selectPlaceholder')}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-ink-subtle transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl border border-hairline bg-white shadow-lg">
          <div className="relative border-b border-hairline p-2.5">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
            />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('forms.searchCountry')}
              aria-label={t('forms.searchCountry')}
              className="w-full rounded-lg border border-hairline bg-ivory/70 py-2 pl-9 pr-3 font-sans text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-saffron/30"
            />
          </div>

          <ul role="listbox" className="max-h-60 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-4 py-3 font-sans text-sm text-ink-subtle">
                {t('forms.noCountryFound')}
              </li>
            ) : (
              filtered.map((country) => {
                const isSelected = selectedCountry?.code === country.code;
                return (
                  <li key={country.code} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(country.code);
                        setQuery('');
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-4 py-2.5 text-left font-sans text-sm transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-brand/8 font-medium text-brand-deep'
                          : 'text-ink hover:bg-ivory'
                      }`}
                    >
                      <span>{country.name}</span>
                      {isSelected && <Check aria-hidden="true" className="h-4 w-4 text-saffron" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

interface ConsentCheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
  error?: string;
}

export const ConsentCheckbox = forwardRef<HTMLInputElement, ConsentCheckboxProps>(
  ({ id, error, className = '', ...rest }, ref) => {
    const { t } = useTranslation();
    const translatedError = error ? t(error, { defaultValue: error }) : undefined;

    return (
      <div className={`flex flex-col gap-1.5 ${className}`}>
        <label
          htmlFor={id}
          className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
            translatedError
              ? 'border-red-500 bg-red-50/30'
              : 'border-hairline bg-ivory/60 hover:border-brand/30'
          }`}
        >
          <input
            ref={ref}
            id={id}
            type="checkbox"
            aria-invalid={Boolean(translatedError) || undefined}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-hairline accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
            {...rest}
          />
          <span className="font-sans text-sm leading-relaxed text-ink-muted">
            {t('forms.consentPrefix')}{' '}
            <Link
              to="/privacy"
              className="font-medium text-brand underline decoration-gold/70 underline-offset-4 hover:text-saffron"
            >
              {t('forms.consentLink')}
            </Link>
            {t('forms.consentSuffix')}
            <span className="ml-1 text-saffron" aria-hidden="true">
              *
            </span>
          </span>
        </label>
        {translatedError && (
          <p role="alert" className="font-sans text-xs font-medium text-red-700">
            {translatedError}
          </p>
        )}
      </div>
    );
  },
);
ConsentCheckbox.displayName = 'ConsentCheckbox';

export const HoneypotField = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>((props, ref) => (
  <div className="sr-only" aria-hidden="true">
    <label htmlFor={props.id ?? 'hp-website'}>Website</label>
    <input
      ref={ref}
      id={props.id ?? 'hp-website'}
      type="text"
      tabIndex={-1}
      autoComplete="off"
      {...props}
    />
  </div>
));
HoneypotField.displayName = 'HoneypotField';

interface FormErrorBannerProps {
  message?: string | null;
}

export function FormErrorBanner({ message }: FormErrorBannerProps) {
  const { t } = useTranslation();
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
      <div className="font-sans text-sm leading-relaxed">
        <p className="font-semibold">{t('forms.errorTitle')}</p>
        <p className="mt-1 text-red-800">{message}</p>
      </div>
    </div>
  );
}

export function SubmitButtonContent({
  isSubmitting,
  label,
}: {
  isSubmitting: boolean;
  label: string;
}) {
  const { t } = useTranslation();
  if (isSubmitting) {
    return (
      <>
        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        <span>{t('forms.submitting')}</span>
      </>
    );
  }
  return <span>{label}</span>;
}
