import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Loader2Icon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { createFacility } from '@/features/facilities/api/api';
import { markUpdateApplied } from '@/features/facilities/api/facility-updates';
import { FACILITY_FIELD_ERRORS } from '@/features/facilities/lib/facility-form';
import { type FacilityUpdate, toNewFacility } from '@/features/facilities/lib/facility-updates';
import {
  facilityTypesOptions,
  geographicZonesOptions,
} from '@/features/reference-data/api/queries';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText, fieldErrorFor } from '@/lib/api-error';
import { queryKeys } from '@/lib/key-factory';
import { reportApiError } from '@/lib/report-error';

export function AcceptUpdateDialog({
  update,
  onClose,
}: {
  update: FacilityUpdate;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const accept = useSessionMutation({
    mutationFn: async () => {
      const [types, zones] = await Promise.all([
        queryClient.ensureQueryData(facilityTypesOptions()),
        queryClient.ensureQueryData(geographicZonesOptions()),
      ]);
      const facility = await createFacility(toNewFacility(update, types, zones));
      // The facility exists from here on, so a failure to clear the update must not read as a failed accept.
      const cleared = await markUpdateApplied(update.id).then(
        () => true,
        (error) => {
          reportApiError(error);
          return false;
        },
      );
      return { facility, cleared };
    },
    onSuccess: ({ facility, cleared }) => {
      const name = facility.name || facility.code;
      if (cleared)
        toast.success(t('facility-updates.accepted-title'), {
          description: t('facility-updates.accepted', { name }),
        });
      else
        toast.warning(t('facility-updates.accepted-title'), {
          description: t('facility-updates.not-cleared', { name }),
        });
      void queryClient.invalidateQueries({ queryKey: queryKeys.facilities.all });
      void navigate({ to: '/administration/facilities/$id', params: { id: facility.id } });
    },
    onError: (error) => {
      reportApiError(error);
      const description = fieldErrorFor(error, FACILITY_FIELD_ERRORS)
        ? t('facility-updates.code-exists', { code: update.facilityCode })
        : apiErrorText(error, 'error.description', t, { write: true });
      if (description !== null) toast.error(t('facility-updates.accept-error'), { description });
      onClose();
    },
  });
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !accept.isPending) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('facility-updates.accept-title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('facility-updates.accept-description', {
              name: update.facilityName,
              code: update.facilityCode,
              number: update.facilityNumber,
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={accept.isPending}>{t('dialog.cancel')}</AlertDialogCancel>
          <Button disabled={accept.isPending} onClick={() => accept.mutate()}>
            {accept.isPending && <Loader2Icon className="animate-spin" data-icon="inline-start" />}
            {t('facility-updates.create')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
