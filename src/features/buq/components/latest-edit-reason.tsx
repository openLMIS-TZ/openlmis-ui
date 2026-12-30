import { useQuery } from '@tanstack/react-query';
import { InfoIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { quantityEditOptions } from '@/features/buq/api/queries';

export function LatestEditReason({ forecastId }: { forecastId: string }) {
  const { t } = useTranslation();
  const { data } = useQuery(quantityEditOptions(forecastId));
  if (!data?.reason) return null;
  return (
    <Alert variant="info">
      <InfoIcon />
      <AlertTitle>{t('buq.edit-quantities.latest')}</AlertTitle>
      <AlertDescription>
        <bdi className="whitespace-pre-wrap break-words">{data.reason}</bdi>
      </AlertDescription>
    </Alert>
  );
}
