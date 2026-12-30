import { revalidateLogic } from '@tanstack/react-form';
import { SearchIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAppForm } from '@/components/form/form';
import {
  SelectorFrame,
  SelectorSkeletonField,
} from '@/components/pickers/facility-program-selector/facility-program-selector';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { LookupState } from '@/features/orders/hooks/use-pod-filter-options';
import type { PodListSearch } from '@/features/orders/lib/pod-search';

export type PodSelection = Pick<
  PodListSearch,
  'programId' | 'requestingFacilityId' | 'supplyingFacilityId' | 'processingPeriodId'
>;
type Option = { id: string; name: string | null };
const schema = z
  .object({
    programId: z.string().nullable().refine(Boolean, 'orders.required'),
    requestingFacilityId: z.string().nullable(),
    supplyingFacilityId: z.string().nullable(),
    processingPeriodId: z.string().nullable(),
  })
  .superRefine((value, context) => {
    if (!value.requestingFacilityId && !value.supplyingFacilityId)
      for (const path of ['requestingFacilityId', 'supplyingFacilityId'])
        context.addIssue({ code: 'custom', path: [path], message: 'orders.required' });
  });
export function PodSearchPicker({
  applied,
  requesting,
  requestingState = 'ready',
  supplying,
  programs,
  periods = [],
  periodsState = 'ready',
  onDraftChange,
  onSearch,
}: {
  applied: PodSelection;
  requesting: Option[];
  requestingState?: LookupState;
  supplying: Option[];
  programs: Option[];
  periods?: Option[];
  periodsState?: LookupState;
  onDraftChange: (value: PodSelection) => void;
  onSearch: (value: PodSelection) => void;
}) {
  const { t } = useTranslation();
  const formRef = useRef<HTMLFormElement>(null);
  const form = useAppForm({
    defaultValues: {
      programId: (applied.programId ?? '') as string | null,
      requestingFacilityId: (applied.requestingFacilityId ?? '') as string | null,
      supplyingFacilityId: (applied.supplyingFacilityId ?? '') as string | null,
      processingPeriodId: (applied.processingPeriodId ?? '') as string | null,
    },
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: schema },
    listeners: {
      onChange: ({ formApi }) => {
        const v = formApi.state.values;
        onDraftChange({
          programId: v.programId || undefined,
          requestingFacilityId: v.requestingFacilityId || undefined,
          supplyingFacilityId: v.supplyingFacilityId || undefined,
          processingPeriodId: v.processingPeriodId || undefined,
        });
      },
    },
    onSubmit: ({ value }) =>
      onSearch({
        programId: value.programId || undefined,
        requestingFacilityId: value.requestingFacilityId || undefined,
        supplyingFacilityId: value.supplyingFacilityId || undefined,
        processingPeriodId: value.processingPeriodId || undefined,
      }),
    onSubmitInvalid: () => {
      toast.error(t('orders.pod.invalid-form'), {
        description: t('orders.pod.search-invalid-description'),
      });
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
    },
  });
  // A facility the newly chosen depot does not serve is dropped, as it could never match.
  useEffect(() => {
    const chosen = form.getFieldValue('requestingFacilityId');
    if (requestingState === 'ready' && chosen && !requesting.some(({ id }) => id === chosen))
      form.setFieldValue('requestingFacilityId', '');
  }, [form, requesting, requestingState]);
  const fields = [
    {
      name: 'supplyingFacilityId',
      label: t('orders.pod.supplying-facility'),
      options: supplying,
      state: 'ready',
    },
    {
      name: 'requestingFacilityId',
      label: t('orders.pod.requesting-facility'),
      options: requesting,
      state: requestingState,
    },
    { name: 'programId', label: t('orders.pod.program'), options: programs, state: 'ready' },
    {
      name: 'processingPeriodId',
      label: t('orders.pod.columns.period'),
      options: periods,
      state: periodsState,
    },
  ] as const;
  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <SelectorFrame
        search={
          <Button size="lg" type="submit">
            <SearchIcon data-icon="inline-start" />
            {t('facility-program.search')}
          </Button>
        }
      >
        {fields
          .filter(
            ({ name, options, state }) =>
              name === 'programId' || options.length > 0 || state !== 'ready',
          )
          .map(({ name, label, options, state }) => (
            <form.AppField key={name} name={name}>
              {(field) => (
                <field.ComboboxField
                  label={label}
                  placeholder={t('orders.pod.select', { label })}
                  clearLabel={t('orders.pod.clear', { label })}
                  emptyMessage={t(
                    state === 'failed' ? 'orders.pod.options-failed' : 'orders.no-options',
                  )}
                  loading={state === 'loading'}
                  virtualized
                  size="lg"
                  required={name === 'programId'}
                  items={options.map((option) => ({
                    value: option.id,
                    label: option.name ?? option.id,
                  }))}
                />
              )}
            </form.AppField>
          ))}
      </SelectorFrame>
    </form>
  );
}
export function PodSearchPickerSkeleton() {
  const { t } = useTranslation();
  return (
    <div aria-busy>
      <SelectorFrame
        search={
          <div className="h-9 w-24">
            <Skeleton fill />
          </div>
        }
      >
        {(
          [
            'orders.pod.supplying-facility',
            'orders.pod.requesting-facility',
            'orders.pod.program',
            'orders.pod.columns.period',
          ] as const
        ).map((key) => (
          <SelectorSkeletonField key={key} label={t(key)} />
        ))}
      </SelectorFrame>
    </div>
  );
}
