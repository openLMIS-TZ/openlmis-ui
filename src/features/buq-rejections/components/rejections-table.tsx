import { useSuspenseQuery } from '@tanstack/react-query';
import { type ColumnVisibilityState, createColumnHelper, useTable } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { CheckCheckIcon, HistoryIcon, SearchXIcon } from 'lucide-react';
import { type ReactNode, useDeferredValue, useEffect, useMemo } from 'react';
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
import { RowActions, useInCards } from '@/components/display/card-actions';
import { CellText, TableCards, TableCardsSkeleton } from '@/components/display/table-cards';
import { formatTimestamp } from '@/components/form/date-value';
import { Button } from '@/components/ui/button';
import { rejectionsOptions } from '@/features/buq-rejections/api/queries';
import { CorrectiveActionBadge } from '@/features/buq-rejections/components/corrective-action';
import {
  type DateOptions,
  followUpText,
  STAGE_LABELS,
  statusLabel,
} from '@/features/buq-rejections/lib/labels';
import {
  activeRejectionFilters,
  CLEARED_REJECTION_FILTERS,
  DEFAULT_REJECTIONS_SORT,
  isRejectionSortField,
  REJECTION_COLUMNS,
  type RejectionColumnId,
  type RejectionsSearch,
  toRejectionsQuery,
} from '@/features/buq-rejections/lib/search';
import type { BuqRejectionItem } from '@/features/buq-rejections/lib/types';
import { useDeploymentTimeZone } from '@/hooks/use-deployment-time-zone';
import { usePagedTableSearch } from '@/hooks/use-page-start';
import { type SearchChange, toPaginationState } from '@/lib/table-search';
import { cn } from '@/lib/utils';

const columnHelper = createColumnHelper<DataTableFeatures, BuqRejectionItem>();
const COLUMN_WIDTHS: Partial<Record<RejectionColumnId, string>> = {
  rejectedDate: 'w-36',
  correctiveActionStatus: 'w-52',
  reasons: '@4xl/main:w-1/5',
};
const NO_ROWS: BuqRejectionItem[] = [];
const getRowId = ({ rejectionId }: BuqRejectionItem) => rejectionId;
const noop = () => {};

type OpenHistory = (item: BuqRejectionItem) => void;
type CellOptions = { t: TFunction; dates: DateOptions };

function Detailed({ children, detail }: { children: ReactNode; detail: ReactNode }) {
  const cards = useInCards();
  return (
    <span className={cn('flex flex-col gap-0.5', cards ? 'items-end' : 'items-start')}>
      {children}
      {detail && <span className="whitespace-normal text-muted-foreground text-xs">{detail}</span>}
    </span>
  );
}

function cell(id: RejectionColumnId, item: BuqRejectionItem, { t, dates }: CellOptions) {
  switch (id) {
    case 'rejectedDate':
      return (
        <Detailed
          detail={
            item.rejectionCount > 1 &&
            t('buq-rejections.number-of', {
              number: item.rejectionNumber,
              count: item.rejectionCount,
            })
          }
        >
          {formatTimestamp(item.rejectedDate, dates.language, { timeZone: dates.timeZone })}
        </Detailed>
      );
    case 'rejectedByName':
      return (
        <Detailed detail={item.rejectedFromStatus && t(STAGE_LABELS[item.rejectedFromStatus])}>
          <CellText overflow="wrap">{item.rejectedByName ?? item.rejectedByUsername}</CellText>
        </Detailed>
      );
    case 'reasons':
      return (
        <Detailed
          detail={item.generalComments && <span dir="auto">{`“${item.generalComments}”`}</span>}
        >
          {item.reasons.map(({ id: reasonId, name }) => (
            <CellText key={reasonId} overflow="wrap">
              {name ?? reasonId}
            </CellText>
          ))}
        </Detailed>
      );
    case 'currentStatus':
      return statusLabel(t, item.currentStatus);
    case 'correctiveActionStatus':
      return (
        <Detailed detail={followUpText(t, item, dates)}>
          <CorrectiveActionBadge item={item} />
        </Detailed>
      );
    default:
      return item[id] ? (
        <CellText overflow="wrap" strong={id === 'facilityName'}>
          {item[id]}
        </CellText>
      ) : null;
  }
}

function createColumns(options: CellOptions, onHistory: OpenHistory) {
  const { t } = options;
  return columnHelper.columns([
    ...REJECTION_COLUMNS.map(({ id, labelKey }) =>
      columnHelper.accessor((item) => item[id], {
        id,
        enableSorting: isRejectionSortField(id),
        sortDescFirst: id === 'rejectedDate',
        meta: { label: t(labelKey), className: COLUMN_WIDTHS[id] },
        header: ({ column }) => <DataTableColumnHeader column={column} title={t(labelKey)} />,
        cell: ({ row }) => cell(id, row.original, options),
      }),
    ),
    columnHelper.display({
      id: 'actions',
      header: () => <DataTableHeaderLabel>{t('buq-rejections.actions')}</DataTableHeaderLabel>,
      meta: { className: 'w-24' },
      cell: ({ row: { original } }) => {
        const facility = original.facilityName ?? original.facilityCode ?? '';
        return (
          <RowActions
            actions={[
              {
                id: 'history',
                icon: <HistoryIcon />,
                label: t('buq-rejections.history'),
                name: t('buq-rejections.history-of', { facility }),
                onSelect: () => onHistory(original),
              },
            ]}
            label={t('card-actions.actions-for', { name: facility })}
          />
        );
      },
    }),
  ]);
}

type Props = {
  cards: boolean;
  search: RejectionsSearch;
  onSearchChange: SearchChange<RejectionsSearch>;
  onHistory: OpenHistory;
  columnVisibility: ColumnVisibilityState;
};

function useRejectionsTable({
  cards,
  data,
  rowCount,
  search,
  onSearchChange,
  onHistory,
  columnVisibility,
  timeZone,
}: Props & {
  data: BuqRejectionItem[];
  rowCount: number;
  timeZone?: string | undefined;
}) {
  const { t, i18n } = useTranslation();
  const columns = useMemo(
    () => createColumns({ t, dates: { language: i18n.language, timeZone } }, onHistory),
    [t, i18n.language, timeZone, onHistory],
  );
  const { pageStart, searchState } = usePagedTableSearch({
    search,
    defaultSort: DEFAULT_REJECTIONS_SORT,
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

export function RejectionsTableSkeleton({
  cards,
  search,
  columnVisibility,
}: Pick<Props, 'cards' | 'search' | 'columnVisibility'>) {
  const { table } = useRejectionsTable({
    cards: false,
    data: NO_ROWS,
    rowCount: 0,
    search,
    onSearchChange: noop,
    onHistory: noop,
    columnVisibility,
  });
  const rowCount = toPaginationState(search).pageSize;
  if (cards) return <TableCardsSkeleton rowCount={rowCount} table={table} title="facilityName" />;
  return <DataTableSkeleton rowCount={rowCount} table={table} />;
}

export function RejectionsTable(props: Props) {
  const { cards, search, onSearchChange } = props;
  const { t } = useTranslation();
  const deferred = useDeferredValue(search);
  const timeZone = useDeploymentTimeZone();
  const { data } = useSuspenseQuery(rejectionsOptions(toRejectionsQuery(deferred)));
  const { table, pageStart } = useRejectionsTable({
    ...props,
    data: data.content,
    rowCount: data.totalElements,
    search: deferred,
    timeZone,
  });
  const pastEnd = data.content.length === 0 && data.totalElements > 0;
  useEffect(() => {
    if (pastEnd) onSearchChange({ page: data.totalPages > 1 ? data.totalPages : undefined }, true);
  }, [pastEnd, data.totalPages, onSearchChange]);

  const empty = activeRejectionFilters(deferred) ? (
    <DataTableEmpty
      action={
        <Button onClick={() => onSearchChange(CLEARED_REJECTION_FILTERS)} variant="destructive">
          {t('data-table.clear-filters')}
        </Button>
      }
      description={t('buq-rejections.no-results-description')}
      icon={<SearchXIcon />}
      title={t('buq-rejections.no-results-title')}
    />
  ) : (
    <DataTableEmpty
      description={t('buq-rejections.empty-description')}
      icon={<CheckCheckIcon />}
      title={t('buq-rejections.empty-title')}
    />
  );
  const footer = !pastEnd && data.totalElements > 0 && <DataTablePagination table={table} />;
  const stale = search !== deferred;
  return cards ? (
    <TableCards
      busy={stale}
      empty={!pastEnd && empty}
      footer={footer}
      listRef={pageStart.ref}
      table={table}
      title="facilityName"
    />
  ) : (
    <DataTable empty={!pastEnd && empty} footer={footer} isStale={stale} table={table} />
  );
}
