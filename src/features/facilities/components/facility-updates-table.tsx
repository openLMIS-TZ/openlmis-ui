import { useSuspenseQuery } from '@tanstack/react-query';
import { type ColumnVisibilityState, createColumnHelper, useTable } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { BuildingIcon, CheckIcon } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DataTable,
  DataTableColumnHeader,
  DataTableEmpty,
  type DataTableFeatures,
  DataTableHeaderLabel,
  DataTableSkeleton,
  dataTableFeatures,
} from '@/components/data-table/data-table';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { CellText, TableCards, TableCardsSkeleton } from '@/components/display/table-cards';
import { FlagBadge } from '@/components/shared/flag-badge';
import { Button } from '@/components/ui/button';
import { facilityUpdatesOptions } from '@/features/facilities/api/facility-updates';
import { AcceptUpdateDialog } from '@/features/facilities/components/accept-update-dialog';
import {
  DEFAULT_UPDATES_SORT,
  type FacilityUpdate,
  isUpdateSortField,
  toUpdatesQuery,
  UPDATE_COLUMNS,
  type UpdatesSearch,
} from '@/features/facilities/lib/facility-updates';
import { usePagedTableSearch } from '@/hooks/use-page-start';
import { type SearchChange, toPaginationState } from '@/lib/table-search';

const columnHelper = createColumnHelper<DataTableFeatures, FacilityUpdate>();
const NO_ROWS: FacilityUpdate[] = [];
const getRowId = ({ id }: FacilityUpdate) => id;
const noop = () => {};

function createColumns(t: TFunction, onAccept: (update: FacilityUpdate) => void) {
  return columnHelper.columns([
    ...UPDATE_COLUMNS.map(({ id, labelKey }) =>
      columnHelper.accessor((update) => update[id], {
        id,
        enableSorting: isUpdateSortField(id),
        meta: {
          label: t(labelKey),
          className: id === 'facilityName' ? '@4xl/main:w-1/5' : undefined,
        },
        header: ({ column }) => <DataTableColumnHeader column={column} title={t(labelKey)} />,
        cell: ({ getValue }) => {
          const value = getValue();
          if (id === 'status')
            return (
              <FlagBadge
                value={Boolean(value)}
                trueLabel={t('facilities.status-active')}
                falseLabel={t('facilities.status-inactive')}
              />
            );
          return value ? (
            <CellText dir="auto" strong={id === 'facilityName'}>
              {String(value)}
            </CellText>
          ) : null;
        },
      }),
    ),
    columnHelper.display({
      id: 'actions',
      meta: { className: 'w-32' },
      header: () => <DataTableHeaderLabel>{t('facility-updates.actions')}</DataTableHeaderLabel>,
      cell: ({ row: { original } }) => (
        <div className="flex justify-end">
          <Button
            aria-label={t('facility-updates.accept-name', { name: original.facilityName })}
            onClick={() => onAccept(original)}
            size="sm"
            variant="outline"
          >
            <CheckIcon data-icon="inline-start" />
            {t('facility-updates.accept')}
          </Button>
        </div>
      ),
    }),
  ]);
}

type Props = {
  cards: boolean;
  search: UpdatesSearch;
  onSearchChange: SearchChange<UpdatesSearch>;
  columnVisibility: ColumnVisibilityState;
};

function useUpdatesTable({
  cards,
  data,
  rowCount,
  search,
  onSearchChange,
  columnVisibility,
  onAccept,
}: Props & {
  data: FacilityUpdate[];
  rowCount: number;
  onAccept: (update: FacilityUpdate) => void;
}) {
  const { t } = useTranslation();
  const columns = useMemo(() => createColumns(t, onAccept), [t, onAccept]);
  const { pageStart, searchState } = usePagedTableSearch({
    search,
    defaultSort: DEFAULT_UPDATES_SORT,
    onSearchChange,
    cards,
  });
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId,
    rowCount,
    manualPagination: true,
    manualSorting: true,
    enableSortingRemoval: false,
    ...searchState,
    state: { ...searchState.state, columnVisibility },
  });
  return { table, pageStart };
}

export function FacilityUpdatesSkeleton({
  cards,
  search,
  columnVisibility,
}: Omit<Props, 'onSearchChange'>) {
  const { table } = useUpdatesTable({
    cards: false,
    data: NO_ROWS,
    rowCount: 0,
    search,
    onSearchChange: noop,
    columnVisibility,
    onAccept: noop,
  });
  const rowCount = toPaginationState(search).pageSize;
  if (cards) return <TableCardsSkeleton rowCount={rowCount} table={table} title="facilityName" />;
  return <DataTableSkeleton rowCount={rowCount} table={table} />;
}

export function FacilityUpdatesTable({ cards, search, onSearchChange, columnVisibility }: Props) {
  const { t } = useTranslation();
  const [accepting, setAccepting] = useState<FacilityUpdate>();
  const deferred = useDeferredValue(search);
  const { data } = useSuspenseQuery(facilityUpdatesOptions(toUpdatesQuery(deferred)));
  const { table, pageStart } = useUpdatesTable({
    cards,
    data: data.content,
    rowCount: data.totalElements,
    search: deferred,
    onSearchChange,
    columnVisibility,
    onAccept: setAccepting,
  });
  const pastEnd = data.content.length === 0 && data.totalElements > 0;
  useEffect(() => {
    if (pastEnd) onSearchChange({ page: data.totalPages > 1 ? data.totalPages : undefined }, true);
  }, [pastEnd, data.totalPages, onSearchChange]);

  const empty = !pastEnd && (
    <DataTableEmpty
      description={t('facility-updates.empty-description')}
      icon={<BuildingIcon />}
      title={t('facility-updates.empty-title')}
    />
  );
  const footer = !pastEnd && data.totalElements > 0 && <DataTablePagination table={table} />;
  const stale = search !== deferred;
  return (
    <>
      {cards ? (
        <TableCards
          busy={stale}
          empty={empty}
          footer={footer}
          listRef={pageStart.ref}
          table={table}
          title="facilityName"
        />
      ) : (
        <DataTable empty={empty} footer={footer} isStale={stale} table={table} />
      )}
      {accepting && (
        <AcceptUpdateDialog onClose={() => setAccepting(undefined)} update={accepting} />
      )}
    </>
  );
}
