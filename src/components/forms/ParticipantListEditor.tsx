import { Plus, Trash2 } from 'lucide-react';
import {
  useFieldArray,
  type ArrayPath,
  type Control,
  type FieldArray,
  type FieldErrors,
  type FieldValues,
  type Path,
  type UseFormRegister,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '../Button';
import { FormField } from './FormField';
import { TextInput } from './FormControls';

const MAX_PARTICIPANTS = 100;

interface ParticipantRowShape {
  fullName: string;
  email: string;
  phone: string;
  department?: string;
  year?: string;
}

interface ParticipantListEditorProps<TForm extends FieldValues> {
  control: Control<TForm>;
  register: UseFormRegister<TForm>;
  name: ArrayPath<TForm>;
  errors: FieldErrors<TForm>;
  title: string;
  helperText: string;
  roleLabel: string;
  noteLabel: string;
  minRows?: number;
}

export function ParticipantListEditor<TForm extends FieldValues>({
  control,
  register,
  name,
  errors,
  title,
  helperText,
  roleLabel,
  noteLabel,
  minRows = 0,
}: ParticipantListEditorProps<TForm>) {
  const { t } = useTranslation();
  const { fields, append, remove } = useFieldArray({ control, name });

  const listError = errors[name as keyof FieldErrors<TForm>] as
    | { message?: string; root?: { message?: string } }
    | Array<{
        fullName?: { message?: string };
        email?: { message?: string };
        phone?: { message?: string };
        department?: { message?: string };
        year?: { message?: string };
      }>
    | undefined;

  const rootErrorMessage =
    !Array.isArray(listError) && (listError?.message || listError?.root?.message)
      ? listError?.message || listError?.root?.message
      : undefined;

  const rowErrors = Array.isArray(listError) ? listError : [];

  const handleAdd = () => {
    if (fields.length >= MAX_PARTICIPANTS) return;
    append({
      fullName: '',
      email: '',
      phone: '',
      department: '',
      year: '',
    } as ParticipantRowShape as FieldArray<TForm, ArrayPath<TForm>>);
  };

  return (
    <div className="rounded-2xl border border-hairline bg-ivory/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg sm:text-xl font-medium text-brand-deep">
            {title}
          </h3>
          <p className="mt-1 font-sans text-xs sm:text-sm text-ink-muted">{helperText}</p>
        </div>
        <span
          data-testid="participant-counter"
          className="rounded-lg border border-hairline bg-white px-3 py-1.5 font-sans text-xs font-medium text-brand-deep"
        >
          {t('forms.participantCount', { count: fields.length, max: MAX_PARTICIPANTS })}
        </span>
      </div>

      {rootErrorMessage && (
        <p role="alert" className="mt-3 font-sans text-xs font-medium text-red-700">
          {t(rootErrorMessage, { defaultValue: rootErrorMessage })}
        </p>
      )}

      <div className="mt-5 space-y-4">
        {fields.map((field, index) => {
          const prefix = `${name}.${index}` as const;
          const rowErr = rowErrors[index];
          return (
            <div
              key={field.id}
              className="rounded-xl border border-hairline bg-white p-4 sm:p-5"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink-subtle">
                  #{index + 1}
                </span>
                {fields.length > minRows && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="inline-flex items-center gap-1 font-sans text-xs font-medium text-red-700 hover:text-red-900 cursor-pointer"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>{t('forms.removeParticipant')}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField
                  id={`${prefix}-fullName`}
                  label={t('volunteerRegister.fields.fullName')}
                  required
                  error={rowErr?.fullName?.message}
                >
                  <TextInput
                    id={`${prefix}-fullName`}
                    hasError={Boolean(rowErr?.fullName)}
                    {...register(`${prefix}.fullName` as Path<TForm>)}
                  />
                </FormField>

                <FormField
                  id={`${prefix}-email`}
                  label={t('volunteerRegister.fields.email')}
                  required
                  error={rowErr?.email?.message}
                >
                  <TextInput
                    id={`${prefix}-email`}
                    type="email"
                    hasError={Boolean(rowErr?.email)}
                    {...register(`${prefix}.email` as Path<TForm>)}
                  />
                </FormField>

                <FormField
                  id={`${prefix}-phone`}
                  label={t('volunteerRegister.fields.phone')}
                  required
                  error={rowErr?.phone?.message}
                >
                  <TextInput
                    id={`${prefix}-phone`}
                    type="tel"
                    hasError={Boolean(rowErr?.phone)}
                    {...register(`${prefix}.phone` as Path<TForm>)}
                  />
                </FormField>

                <FormField
                  id={`${prefix}-department`}
                  label={roleLabel}
                  optional
                  error={rowErr?.department?.message}
                >
                  <TextInput
                    id={`${prefix}-department`}
                    hasError={Boolean(rowErr?.department)}
                    {...register(`${prefix}.department` as Path<TForm>)}
                  />
                </FormField>

                <FormField
                  id={`${prefix}-year`}
                  label={noteLabel}
                  optional
                  error={rowErr?.year?.message}
                >
                  <TextInput
                    id={`${prefix}-year`}
                    hasError={Boolean(rowErr?.year)}
                    {...register(`${prefix}.year` as Path<TForm>)}
                  />
                </FormField>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4">
        <Button
          variant="secondary"
          size="sm"
          onClick={handleAdd}
          disabled={fields.length >= MAX_PARTICIPANTS}
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>{t('forms.addParticipant')}</span>
        </Button>
      </div>
    </div>
  );
}
