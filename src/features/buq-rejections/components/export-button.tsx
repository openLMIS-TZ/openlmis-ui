import { useQuery } from '@tanstack/react-query';
import { DownloadIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { exportRejections } from '@/features/buq-rejections/api/api';
import { rejectionSummaryOptions } from '@/features/buq-rejections/api/queries';
import {
  DEFAULT_REJECTIONS_SORT,
  type RejectionsSearch,
  toRejectionFilters,
} from '@/features/buq-rejections/lib/search';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { downloadFile } from '@/lib/download-file';
import { reportApiError } from '@/lib/report-error';
import { toSortParam } from '@/lib/table-search';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

/** Downloads every rejection the filters match, not only the page shown. */
export function ExportButton({ search }: { search: RejectionsSearch }) {
  const { t } = useTranslation();
  const filters = toRejectionFilters(search);
  const summary = useQuery(rejectionSummaryOptions(filters));
  const exporting = useSessionMutation({
    mutationFn: exportRejections,
    onSuccess: ({ blob, filename }) => {
      downloadFile(blob, filename);
      toast.success(t('buq-rejections.exported'));
    },
    onError: (error) => {
      reportApiError(error);
      const description = apiErrorText(error, 'error.description', t, { write: false });
      if (description !== null) toast.error(t('buq-rejections.export-error'), { description });
    },
  });
  return (
    <Button
      data-tour={TOUR_ANCHORS.buqRejectionsExport}
      disabled={exporting.isPending || summary.data?.totalRejections === 0}
      focusableWhenDisabled={exporting.isPending}
      onClick={() =>
        exporting.mutate({ ...filters, sort: toSortParam(search, DEFAULT_REJECTIONS_SORT) })
      }
      size="lg"
      variant="outline"
      width="full"
    >
      {exporting.isPending ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <DownloadIcon data-icon="inline-start" />
      )}
      {t('buq-rejections.export')}
    </Button>
  );
}
