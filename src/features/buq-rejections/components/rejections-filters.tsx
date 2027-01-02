import { useQuery } from '@tanstack/react-query';
import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DataTableComboboxFilter,
  DataTableSelectFilter,
} from '@/components/data-table/data-table-filters';
import { DataTableFilters } from '@/components/data-table/data-table-filters-popover';
import { Checkbox } from '@/components/ui/checkbox';
import { forecastingPeriodsOptions } from '@/features/buq-rejections/api/queries';
import { ACTION_LABELS, STAGE_LABELS } from '@/features/buq-rejections/lib/labels';
import {
  activeRejectionFilters,
  CLEARED_REJECTION_FILTERS,
  CORRECTIVE_ACTIONS,
  REJECTION_STAGES,
  type RejectionsSearch,
} from '@/features/buq-rejections/lib/search';
import {
  geographicZonesOptions,
  minimalFacilitiesOptions,
  rejectionReasonsOptions,
} from '@/features/reference-data/api/queries';
import type { SearchChange } from '@/lib/table-search';

const REGION_LEVEL = 3;
const DISTRICT_LEVEL = 4;

type Option = { value: string; label: string; description?: string };

const byLabel = (options: Option[]) => options.toSorted((a, b) => a.label.localeCompare(b.label));

function useFilterOptions(region: string | undefined) {
  const periods = useQuery(forecastingPeriodsOptions());
  const zones = useQuery(geographicZonesOptions());
  const facilities = useQuery(minimalFacilitiesOptions());
  const reasons = useQuery(rejectionReasonsOptions());
  const zoneOptions = useMemo(() => {
    const atLevel = (level: number) =>
      (zones.data ?? []).filter((zone) => zone.level.levelNumber === level);
    const toOption = ({ id, name }: { id: string; name: string }) => ({ value: id, label: name });
    return {
      regions: byLabel(atLevel(REGION_LEVEL).map(toOption)),
      districts: byLabel(
        atLevel(DISTRICT_LEVEL)
          .filter((zone) => !region || zone.parent?.id === region)
          .map(toOption),
      ),
    };
  }, [zones.data, region]);
  const facilityOptions = useMemo(
    () =>
      byLabel(
        (facilities.data ?? []).map(({ id, name, code }) => ({
          value: id,
          label: name ?? code,
          description: code,
        })),
      ),
    [facilities.data],
  );
  const reasonOptions = (reasons.data ?? [])
    .filter(({ rejectionReasonCategory }) => rejectionReasonCategory?.name === 'BUQ')
    .map(({ id, name }) => ({ value: id, label: name }));
  return {
    periods: {
      options: (periods.data ?? []).map(({ id, name }) => ({ value: id, label: name })),
      failed: periods.isError,
    },
    regions: { options: zoneOptions.regions, failed: zones.isError },
    districts: { options: zoneOptions.districts, failed: zones.isError },
    facilities: { options: facilityOptions, failed: facilities.isError },
    reasons: { options: reasonOptions, failed: reasons.isError },
  };
}

export function RejectionsFilters({
  search,
  onSearchChange,
}: {
  search: RejectionsSearch;
  onSearchChange: SearchChange<RejectionsSearch>;
}) {
  const { t } = useTranslation();
  const latestId = useId();
  const lookups = useFilterOptions(search.region);
  const change = (patch: Partial<RejectionsSearch>) =>
    onSearchChange({ ...patch, page: undefined });
  const lookup = ({ options, failed }: { options: Option[]; failed: boolean }) => ({
    options,
    ...(failed && { emptyMessage: t('buq-rejections.filter-error') }),
  });
  return (
    <DataTableFilters
      activeCount={activeRejectionFilters(search)}
      onClear={() => change(CLEARED_REJECTION_FILTERS)}
      size="lg"
    >
      <DataTableComboboxFilter
        {...lookup(lookups.periods)}
        label={t('buq-rejections.forecasting-period')}
        onValueChange={(value) => change({ period: value || undefined })}
        value={search.period ?? ''}
      />
      <DataTableComboboxFilter
        {...lookup(lookups.regions)}
        label={t('buq-rejections.region')}
        onValueChange={(value) => change({ region: value || undefined, district: undefined })}
        value={search.region ?? ''}
      />
      <DataTableComboboxFilter
        {...lookup(lookups.districts)}
        label={t('buq-rejections.district')}
        onValueChange={(value) => change({ district: value || undefined })}
        value={search.district ?? ''}
      />
      <DataTableComboboxFilter
        {...lookup(lookups.facilities)}
        label={t('buq-rejections.facility')}
        onValueChange={(value) => change({ facility: value || undefined })}
        value={search.facility ?? ''}
      />
      <DataTableComboboxFilter
        {...lookup(lookups.reasons)}
        label={t('buq-rejections.reason')}
        onValueChange={(value) => change({ reason: value || undefined })}
        value={search.reason ?? ''}
      />
      <DataTableSelectFilter
        label={t('buq-rejections.rejected-at')}
        onValueChange={(value) =>
          change({ stage: REJECTION_STAGES.find((stage) => stage === value) })
        }
        options={REJECTION_STAGES.map((stage) => ({ value: stage, label: t(STAGE_LABELS[stage]) }))}
        value={search.stage ?? ''}
      />
      <DataTableSelectFilter
        label={t('buq-rejections.corrective-action')}
        onValueChange={(value) =>
          change({ action: CORRECTIVE_ACTIONS.find((action) => action === value) })
        }
        options={CORRECTIVE_ACTIONS.map((action) => ({
          value: action,
          label: t(ACTION_LABELS[action]),
        }))}
        value={search.action ?? ''}
      />
      <label className="flex min-h-8 cursor-pointer items-center gap-2 text-sm" htmlFor={latestId}>
        <Checkbox
          checked={search.latest === true}
          id={latestId}
          onCheckedChange={(checked) => change({ latest: checked || undefined })}
        />
        {t('buq-rejections.latest-only')}
      </label>
    </DataTableFilters>
  );
}
