import { DownloadIcon, Loader2Icon, PlusIcon, SearchXIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { DataTableEmpty, DataTableToolbar } from '@/components/data-table/data-table';
import { DataTableSelectFilter } from '@/components/data-table/data-table-filters';
import { DataTableSearch } from '@/components/data-table/data-table-search';
import { Button } from '@/components/ui/button';
import { downloadForecast, FORECAST_CSV_FILENAME } from '@/features/buq/api/api';
import type { ForecastSearch } from '@/features/buq/lib/search';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { downloadFile } from '@/lib/download-file';
import { reportApiError } from '@/lib/report-error';
import type { SearchChange } from '@/lib/table-search';

type SearchProps = { onSearchChange: SearchChange<ForecastSearch> };

export function ForecastToolbar({
  forecastId,
  categories,
  search,
  pending,
  onSearchChange,
  onAddProducts,
}: SearchProps & {
  forecastId: string;
  categories: readonly string[];
  search: ForecastSearch;
  pending: boolean;
  onAddProducts: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  return (
    <DataTableToolbar>
      <div className="w-full @2xl/main:w-72">
        <DataTableSearch
          onValueChange={(query) =>
            onSearchChange({ query: query || undefined, page: undefined }, true)
          }
          placeholder={t('requisitions.edit.products.search-items')}
          value={search.query ?? ''}
        />
      </div>
      <div className="w-full @2xl/main:w-64">
        <DataTableSelectFilter
          allLabel={t('buq.forecast.every-category')}
          label={t('buq.forecast.category')}
          onValueChange={(category) =>
            onSearchChange({ category: category || undefined, page: undefined }, true)
          }
          options={categories.map((category) => ({ value: category, label: category }))}
          value={search.category ?? ''}
        />
      </div>
      <div className="flex flex-wrap gap-2 @2xl/main:ms-auto">
        <ExportButton forecastId={forecastId} />
        {onAddProducts && (
          <Button disabled={pending} onClick={onAddProducts}>
            <PlusIcon data-icon="inline-start" />
            {t('requisitions.edit.products.add-products')}
          </Button>
        )}
      </div>
    </DataTableToolbar>
  );
}

function ExportButton({ forecastId }: { forecastId: string }) {
  const { t } = useTranslation();
  const download = useSessionMutation({
    mutationFn: downloadForecast,
    onSuccess: (blob) => downloadFile(blob, FORECAST_CSV_FILENAME),
    onError: (error) => {
      reportApiError(error);
      const description = apiErrorText(error, 'error.description', t, { write: false });
      if (description !== null) toast.error(t('buq.prepare.download-error-title'), { description });
    },
  });
  return (
    <Button
      disabled={download.isPending}
      focusableWhenDisabled
      onClick={() => download.mutate(forecastId)}
      variant="outline"
    >
      {download.isPending ? (
        <Loader2Icon className="animate-spin" data-icon="inline-start" />
      ) : (
        <DownloadIcon data-icon="inline-start" />
      )}
      {t('buq.forecast.export')}
    </Button>
  );
}

export function ForecastNoMatches({ onSearchChange }: SearchProps) {
  const { t } = useTranslation();
  return (
    <DataTableEmpty
      action={
        <Button
          onClick={() =>
            onSearchChange({ query: undefined, category: undefined, page: undefined }, true)
          }
          variant="destructive"
        >
          {t('requisitions.edit.products.clear-search')}
        </Button>
      }
      icon={<SearchXIcon />}
      title={t('requisitions.edit.products.no-matches')}
    />
  );
}
