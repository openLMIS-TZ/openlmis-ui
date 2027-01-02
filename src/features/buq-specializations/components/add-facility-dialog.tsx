import { revalidateLogic } from '@tanstack/react-form';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { LookupBoundary } from '@/components/display/dialog-parts';
import { useAppForm } from '@/components/form/form';
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogDescription,
  FormDialogFooter,
  FormDialogForm,
  FormDialogHeader,
  FormDialogSubmit,
  FormDialogTitle,
} from '@/components/form-dialog/form-dialog';
import { useDialogTarget } from '@/components/form-dialog/use-dialog-target';
import { FieldGroup } from '@/components/ui/field';
import type { SpecializationMember } from '@/features/buq-specializations/lib/types';
import { minimalFacilitiesOptions } from '@/features/reference-data/api/queries';

type AddFacilityProps = {
  open: boolean;
  rows: readonly SpecializationMember[];
  onAdd: (added: SpecializationMember[]) => void;
  onClose: () => void;
};

export function AddFacilityDialog({ open, rows, onAdd, onClose }: AddFacilityProps) {
  const { shown, close, dialogProps } = useDialogTarget(open ? 'add' : undefined, onClose);
  return (
    <FormDialog {...dialogProps(false)}>
      {shown && (
        <AddFacilityForm
          rows={rows}
          onAdd={(added) => {
            if (close()) onAdd(added);
          }}
        />
      )}
    </FormDialog>
  );
}

const schema = z.object({
  facilityId: z.string().nullable().refine(Boolean, 'buq-specializations.form.facility-required'),
});

function useFacilityForm(onAdd: AddFacilityProps['onAdd']) {
  const queryClient = useQueryClient();
  return useAppForm({
    defaultValues: { facilityId: null as string | null },
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => {
      const facility = queryClient
        .getQueryData(minimalFacilitiesOptions().queryKey)
        ?.find(({ id }) => id === value.facilityId);
      if (facility) onAdd([{ id: facility.id, code: facility.code, name: facility.name }]);
    },
  });
}

function AddFacilityForm({ rows, onAdd }: Pick<AddFacilityProps, 'rows' | 'onAdd'>) {
  const { t } = useTranslation();
  const form = useFacilityForm(onAdd);
  return (
    <FormDialogForm onSubmit={form.handleSubmit}>
      <FormDialogHeader>
        <FormDialogTitle>{t('buq-specializations.form.add-facility')}</FormDialogTitle>
        <FormDialogDescription>
          {t('buq-specializations.form.add-facility-description')}
        </FormDialogDescription>
      </FormDialogHeader>
      <FormDialogBody>
        <FieldGroup>
          <LookupBoundary
            errorDescription={t('buq-specializations.form.options-error-description')}
            errorTitle={t('buq-specializations.form.options-error-title')}
            label={t('buq-specializations.form.facility')}
            required
          >
            <FacilityField form={form} rows={rows} />
          </LookupBoundary>
        </FieldGroup>
      </FormDialogBody>
      <FormDialogFooter>
        <FormDialogCancel>{t('dialog.cancel')}</FormDialogCancel>
        <FormDialogSubmit>{t('buq-specializations.form.add')}</FormDialogSubmit>
      </FormDialogFooter>
    </FormDialogForm>
  );
}

function FacilityField({
  form,
  rows,
}: {
  form: ReturnType<typeof useFacilityForm>;
  rows: readonly SpecializationMember[];
}) {
  const { t } = useTranslation();
  const { data } = useSuspenseQuery(minimalFacilitiesOptions());
  const items = useMemo(() => {
    const listed = new Set(rows.map(({ id }) => id));
    return data
      .filter(({ id }) => !listed.has(id))
      .map(({ id, name, code }) => ({ value: id, label: name, description: code }));
  }, [data, rows]);
  return (
    <form.AppField name="facilityId">
      {(field) => (
        <field.ComboboxField
          required
          clearLabel={t('buq-specializations.form.clear-facility')}
          emptyMessage={t('buq-specializations.form.no-options')}
          items={items}
          label={t('buq-specializations.form.facility')}
          placeholder={t('buq-specializations.form.pick-facility')}
        />
      )}
    </form.AppField>
  );
}
