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
import { type FacilityFormValues, programInUseKey } from '@/features/facilities/lib/facility-form';
import { programName } from '@/features/reference-data/lib/programs';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { reportApiError } from '@/lib/report-error';

type RemoveFacilityProgramDialogProps = {
  facility: string;
  program: FacilityFormValues['programs'][number] | undefined;
  remove: (programId: string) => Promise<void>;
  afterRemove: RefObject<HTMLElement | null>;
  onRemoved: (programId: string) => void;
  onClose: () => void;
};

export function RemoveFacilityProgramDialog({
  facility,
  program,
  remove,
  afterRemove,
  onRemoved,
  onClose,
}: RemoveFacilityProgramDialogProps) {
  const { t } = useTranslation();
  const { shown, close, dialogProps } = useDialogTarget(program, onClose);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const names = { facility, program: shown ? programName(shown) : '' };
  const mutation = useSessionMutation({
    mutationFn: remove,
    onSuccess: (_result, programId) => {
      toast.success(t('facilities.form.program-removed-title'), {
        description: t('facilities.form.program-removed', names),
      });
      onRemoved(programId);
      close();
    },
    onError: (error) => {
      if (!programInUseKey(error)) reportApiError(error);
    },
  });
  const inUse = programInUseKey(mutation.error);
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
        finalFocus={mutation.isSuccess ? afterRemove : true}
        initialFocus={cancelRef}
      >
        <AlertDialogHeader>
          <AlertDialogMedia>
            <Trash2Icon />
          </AlertDialogMedia>
          <AlertDialogTitle>{t('facilities.form.remove-program-title', names)}</AlertDialogTitle>
          {!inUse && (
            <AlertDialogDescription>
              {t('facilities.form.remove-program-description', names)}
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        {mutation.isError && (
          <ErrorAlert
            description={
              inUse
                ? t(inUse, names)
                : apiErrorText(mutation.error, 'error.description', t, { write: true })
            }
            title={t('facilities.form.remove-program-error-title')}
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
              {t('facilities.form.remove-program-confirm')}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
