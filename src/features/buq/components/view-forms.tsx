import { useSuspenseQuery } from '@tanstack/react-query';
import { FileSearchIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/components/app-shell/list-error';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import { DataTableEmpty, DataTableToolbar } from '@/components/data-table/data-table';
import { DataTableSelectFilter } from '@/components/data-table/data-table-filters';
import {
  FacilitySearchPicker,
  FacilitySearchPickerSkeleton,
} from '@/components/pickers/facility-search-picker';
import { facilityBuqsOptions } from '@/features/buq/api/queries';
import { usePeriodNames } from '@/features/buq/components/use-buq-periods';
import { FormsTable, FormsTableSkeleton } from '@/features/buq/components/view-forms-table';
import { BUQ_STATUS } from '@/features/buq/lib/buq-status';
import { buqRows } from '@/features/buq/lib/rows';
import { VIEW_STATUSES, type ViewSearch } from '@/features/buq/lib/search';
import { type ViewScope, viewableForms } from '@/features/buq/lib/view-access';
import {
  facilitiesByIdsOptions,
  minimalFacilitiesOptions,
} from '@/features/reference-data/api/queries';
import { useCardLayout } from '@/hooks/use-card-view';
import type { Permissions } from '@/lib/permissions';
import type { SearchChange } from '@/lib/table-search';

// Above this it is quicker to list every facility than to ask for them by id.
const BY_ID_LIMIT = 100;

type Facility = { id: string; name: string | null; code: string };

type ViewFormsProps = {
  scope: ViewScope;
  permissions: Permissions;
  search: ViewSearch;
  onSearchChange: SearchChange<ViewSearch>;
};

export function ViewForms(props: ViewFormsProps) {
  const { t } = useTranslation();
  return (
    <QueryBoundary
      errorComponent={({ error, reset }) => (
        <ListError
          description={t('error.check-connection')}
          error={error}
          reset={reset}
          title={t('buq.view.facilities-error-title')}
        />
      )}
      pendingFallback={<FacilitySearchPickerSkeleton label={t('buq.view.facility')} />}
      resetKey="buq-view-facilities"
    >
      {props.scope === 'all' || props.scope.length > BY_ID_LIMIT ? (
        <EveryFacility {...props} />
      ) : (
        <OwnFacilities {...props} ids={props.scope} />
      )}
    </QueryBoundary>
  );
}

function EveryFacility(props: ViewFormsProps) {
  const { data } = useSuspenseQuery(minimalFacilitiesOptions());
  const facilities = useMemo(() => {
    if (props.scope === 'all') return data;
    const covered = new Set(props.scope);
    return data.filter(({ id }) => covered.has(id));
  }, [data, props.scope]);
  return <LoadedForms {...props} facilities={facilities} />;
}

function OwnFacilities({ ids, ...props }: ViewFormsProps & { ids: string[] }) {
  const { data } = useSuspenseQuery(facilitiesByIdsOptions(ids));
  return <LoadedForms {...props} facilities={data} />;
}

function LoadedForms({
  facilities,
  permissions,
  search,
  onSearchChange,
}: ViewFormsProps & { facilities: readonly Facility[] }) {
  const { t } = useTranslation();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  const options = useMemo(
    () => facilities.toSorted((a, b) => (a.name ?? '').localeCompare(b.name ?? '')),
    [facilities],
  );
  const only = options.length === 1 ? options[0]?.id : undefined;
  const applied = search.facility ?? only;
  const facility = options.find(({ id }) => id === applied);
  return (
    <div className="flex flex-col gap-4 @4xl/main:gap-6" ref={measure}>
      <FacilitySearchPicker
        applied={facility?.id}
        clearLabel={t('buq.view.clear-facility')}
        emptyMessage={t('buq.view.no-facilities')}
        label={t('buq.view.facility')}
        onDraftChange={noop}
        onSearch={(id) =>
          onSearchChange({ facility: id, period: undefined, status: undefined, page: undefined })
        }
        options={options}
        placeholder={t('buq.view.facility-placeholder')}
      />
      {facility ? (
        <QueryBoundary
          errorComponent={({ error, reset }) => (
            <ListError
              description={t('buq.view.list-error')}
              error={error}
              reset={reset}
              title={t('buq.list-error-title')}
            />
          )}
          pendingFallback={<FormsTableSkeleton cards={cards} search={search} />}
          resetKey={facility.id}
        >
          <FacilityForms
            cards={cards}
            facility={facility}
            onSearchChange={onSearchChange}
            permissions={permissions}
            search={search}
          />
        </QueryBoundary>
      ) : (
        <DataTableEmpty
          description={t('buq.view.choose-description')}
          icon={<FileSearchIcon />}
          title={t('buq.view.choose')}
        />
      )}
    </div>
  );
}

const noop = () => {};

function FacilityForms({
  facility,
  permissions,
  cards,
  search,
  onSearchChange,
}: Omit<ViewFormsProps, 'scope'> & { facility: Facility; cards: boolean }) {
  const { t } = useTranslation();
  const periods = usePeriodNames();
  const { data: buqs } = useSuspenseQuery(facilityBuqsOptions(facility.id));
  const forms = useMemo(
    () => buqRows(viewableForms(buqs, permissions, facility.id), periods ?? []).toReversed(),
    [buqs, permissions, facility.id, periods],
  );
  const { period, status } = search;
  const rows = useMemo(
    () =>
      forms.filter(
        (form) =>
          (!period || form.processingPeriodId === period) && (!status || form.status === status),
      ),
    [forms, period, status],
  );
  if (!periods) return <FormsTableSkeleton cards={cards} search={search} />;
  const periodOptions = [
    ...new Map(forms.map((form) => [form.processingPeriodId, form.periodName])),
  ].map(([value, label]) => ({ value, label }));
  return (
    <div className="flex flex-col gap-4">
      <DataTableToolbar>
        <div className="w-full @2xl/main:w-72">
          <DataTableSelectFilter
            label={t('buq.prepare.quantification-period')}
            onValueChange={(next) => onSearchChange({ period: next || undefined, page: undefined })}
            options={periodOptions}
            value={period ?? ''}
          />
        </div>
        <div className="w-full @2xl/main:w-56">
          <DataTableSelectFilter
            label={t('buq.create.status')}
            onValueChange={(next) =>
              onSearchChange({
                status: VIEW_STATUSES.find((value) => value === next),
                page: undefined,
              })
            }
            options={VIEW_STATUSES.map((value) => ({
              value,
              label: t(BUQ_STATUS[value].labelKey),
            }))}
            value={status ?? ''}
          />
        </div>
      </DataTableToolbar>
      <FormsTable
        cards={cards}
        facilityName={facility.name ?? facility.code}
        filtered={forms.length > 0}
        onSearchChange={onSearchChange}
        rows={rows}
        search={search}
      />
    </div>
  );
}
