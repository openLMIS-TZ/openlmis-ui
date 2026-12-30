import { revalidateLogic } from '@tanstack/react-form';
import { useIsMutating } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorAlert } from '@/components/display/dialog-parts';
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
import { BuqMovedError } from '@/features/buq/api/api';
import { editReasonSchema } from '@/features/buq/lib/quantity-edit';
import type { BuqForecast } from '@/features/buq/lib/types';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText, isSilentApiError } from '@/lib/api-error';
import { queryKeys } from '@/lib/key-factory';
import { reportApiError } from '@/lib/report-error';

type EditReasonHandlers = {
  save: (reason: string) => Promise<BuqForecast>;
  onSaved: (saved: BuqForecast, reason: string) => void;
  onFailed: () => void;
};

export const editQuantitiesKey = (id: string) => [...queryKeys.buq.detail(id), 'edit-quantities'];

export function EditReasonDialog({
  forecastId,
  open,
  onClose,
  ...handlers
}: EditReasonHandlers & { forecastId: string; open: boolean; onClose: () => void }) {
  const saving = useIsMutating({ mutationKey: editQuantitiesKey(forecastId) }) > 0;
  const { shown, dialogProps } = useDialogTarget(open ? forecastId : undefined, onClose);
  return (
    <FormDialog {...dialogProps(saving)}>
      {shown && <EditReasonForm {...handlers} forecastId={shown} />}
    </FormDialog>
  );
}

function EditReasonForm({
  forecastId,
  save,
  onSaved,
  onFailed,
}: EditReasonHandlers & { forecastId: string }) {
  const { t } = useTranslation();
  const mutation = useSessionMutation({
    mutationKey: editQuantitiesKey(forecastId),
    mutationFn: save,
    onSuccess: onSaved,
    onError: (error) => {
      if (!(error instanceof BuqMovedError)) reportApiError(error);
      if (!isSilentApiError(error)) onFailed();
    },
  });
  const form = useAppForm({
    defaultValues: { reason: '' },
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: editReasonSchema },
    onSubmit: ({ value }) => mutation.mutateAsync(value.reason.trim()).catch(() => undefined),
  });
  return (
    <FormDialogForm onSubmit={form.handleSubmit}>
      <FormDialogHeader>
        <FormDialogTitle>{t('buq.edit-quantities.title')}</FormDialogTitle>
        <FormDialogDescription>{t('buq.edit-quantities.description')}</FormDialogDescription>
      </FormDialogHeader>
      <FormDialogBody>
        <FieldGroup>
          {mutation.isError && (
            <ErrorAlert
              description={
                mutation.error instanceof BuqMovedError
                  ? t('buq.forecast.moved')
                  : apiErrorText(mutation.error, 'error.description', t)
              }
              title={t('buq.edit-quantities.error-title')}
            />
          )}
          <form.AppField name="reason">
            {(field) => (
              <field.TextareaField dir="auto" label={t('buq.edit-quantities.reason')} required />
            )}
          </form.AppField>
        </FieldGroup>
      </FormDialogBody>
      <FormDialogFooter>
        <FormDialogCancel disabled={mutation.isPending}>{t('dialog.cancel')}</FormDialogCancel>
        <FormDialogSubmit pending={mutation.isPending}>{t('buq.forecast.save')}</FormDialogSubmit>
      </FormDialogFooter>
    </FormDialogForm>
  );
}
