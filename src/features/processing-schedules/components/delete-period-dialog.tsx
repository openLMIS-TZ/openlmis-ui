import { Loader2Icon, Trash2Icon } from 'lucide-react';
import { type RefObject, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ErrorAlert } from '@/components/display/dialog-parts';
import { useDialogTarget } from '@/components/form-dialog/use-dialog-target';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { deleteProcessingPeriod } from '@/features/processing-schedules/api/api';
import { isPeriodInUse } from '@/features/processing-schedules/lib/period-form';
import type { ProcessingPeriod } from '@/features/processing-schedules/lib/types';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { reportApiError } from '@/lib/report-error';

type DeletePeriodDialogProps = {
  period: ProcessingPeriod | undefined;
  scheduleCode: string;
  afterDelete: RefObject<HTMLElement | null>;
  onDeleted: () => void;
  onClose: () => void;
};

export function DeletePeriodDialog({
  period,
  scheduleCode,
  afterDelete,
  onDeleted,
  onClose,
}: DeletePeriodDialogProps) {
  const { t } = useTranslation();
  const { shown, close, dialogProps } = useDialogTarget(period, onClose);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const names = { period: shown?.name ?? '', code: scheduleCode };
  const mutation = useSessionMutation({
    mutationFn: deleteProcessingPeriod,
    onSuccess: () => {
      toast.success(t('processing-schedules.periods.deleted-title'), {
        description: t('processing-schedules.periods.deleted', names),
      });
      onDeleted();
      close();
    },
    onError: (error) => {
      if (!isPeriodInUse(error)) reportApiError(error);
    },
  });
  const inUse = isPeriodInUse(mutation.error);
  const props = dialogProps(mutation.isPending);

  return (
    <AlertDialog
      {...props}
      onOpenChangeComplete={(next) => {
        props.onOpenChangeComplete(next);
        if (!next) mutation.reset();
      }}
    >
      <AlertDialogContent
        finalFocus={mutation.isSuccess ? afterDelete : true}
        initialFocus={cancelRef}
      >
        <AlertDialogHeader>
          <AlertDialogMedia>
            <Trash2Icon />
          </AlertDialogMedia>
          <AlertDialogTitle>
            {t('processing-schedules.periods.delete-title', names)}
          </AlertDialogTitle>
          {!inUse && (
            <AlertDialogDescription>
              {t('processing-schedules.periods.delete-description', names)}
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        {mutation.isError && (
          <ErrorAlert
            description={
              inUse
                ? t('processing-schedules.periods.delete-in-use', names)
                : apiErrorText(mutation.error, 'error.description', t, { write: true })
            }
            title={t('processing-schedules.periods.delete-error-title')}
          />
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending} ref={cancelRef}>
            {t(inUse ? 'dialog.close' : 'dialog.cancel')}
          </AlertDialogCancel>
          {!inUse && (
            <Button
              disabled={mutation.isPending}
              focusableWhenDisabled={mutation.isPending}
              onClick={() => shown && mutation.mutate(shown.id)}
              variant="destructive"
            >
              {mutation.isPending && (
                <Loader2Icon className="animate-spin" data-icon="inline-start" />
              )}
              {t('processing-schedules.periods.delete')}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
