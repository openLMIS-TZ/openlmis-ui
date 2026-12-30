import { useSuspenseQuery } from '@tanstack/react-query';
import { type ColumnVisibilityState, createColumnHelper, useTable } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { BellIcon, PrinterIcon, SearchXIcon } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo } from 'react';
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
import { RowActions } from '@/components/display/card-actions';
import { CellText, TableCards, TableCardsSkeleton } from '@/components/display/table-cards';
import { formatDateValue } from '@/components/form/date-value';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { stockOutNotificationsOptions } from '@/features/orders/msd/api/notifications';
import { useStockOutDocument } from '@/features/orders/msd/hooks/use-stock-out-document';
import {
  DEFAULT_NOTIFICATIONS_SORT,
  isNotificationSortField,
  NOTIFICATION_COLUMNS,
  type NotificationsSearch,
  type StockOutNotification,
  toNotificationsQuery,
} from '@/features/orders/msd/lib/notifications';
import { usePagedTableSearch } from '@/hooks/use-page-start';
import { getSessionUserId } from '@/lib/session-scope';
import { type SearchChange, toPaginationState } from '@/lib/table-search';

const columnHelper = createColumnHelper<DataTableFeatures, StockOutNotification>();
const COLUMN_WIDTHS: Partial<Record<string, string>> = {
  elmisOrderNumber: 'w-44',
  notificationDate: 'w-44',
};
const NO_ROWS: StockOutNotification[] = [];
const getRowId = ({ id }: StockOutNotification) => id;
const noop = () => {};

function cellText(
  id: (typeof NOTIFICATION_COLUMNS)[number]['id'],
  row: StockOutNotification,
  language: string,
) {
  const zone = row.facility?.geographicZone;
  switch (id) {
    case 'customerName':
      return row.facility?.name ?? row.customerName;
    case 'district':
      return zone?.name;
    case 'region':
      return zone?.parent?.name;
    case 'program':
      return row.program?.name;
    case 'period':
      return row.processingPeriod?.name;
    case 'elmisOrderNumber':
      return row.facilityOrderNumber;
    case 'notificationDate':
      return row.notificationDate && formatDateValue(row.notificationDate, language);
    default:
      return row[id];
  }
}

function createColumns(t: TFunction, language: string) {
  return columnHelper.columns([
    ...NOTIFICATION_COLUMNS.map(({ id, labelKey }) =>
      columnHelper.accessor((row) => cellText(id, row, language), {
        id,
        enableSorting: isNotificationSortField(id),
        sortDescFirst: id === 'notificationDate',
        meta: { label: t(labelKey), className: COLUMN_WIDTHS[id] },
        header: ({ column }) => <DataTableColumnHeader column={column} title={t(labelKey)} />,
        cell: ({ getValue }) => {
          const value = getValue();
          return value ? (
            <CellText dir="auto" strong={id === 'customerName'}>
              {value}
            </CellText>
          ) : null;
        },
      }),
    ),
    columnHelper.display({
      id: 'actions',
      header: () => (
        <DataTableHeaderLabel>{t('stock-out-notifications.actions')}</DataTableHeaderLabel>
      ),
      meta: { className: 'w-24' },
      cell: ({ row }) => <PrintButton notification={row.original} />,
    }),
  ]);
}

function PrintButton({ notification }: { notification: StockOutNotification }) {
  const { t } = useTranslation();
  const order = notification.facilityOrderNumber ?? notification.id;
  const print = useStockOutDocument(notification.id, order);
  return (
    <RowActions
      label={t('card-actions.actions-for', { name: order })}
      actions={[
        {
          id: 'print',
          icon: print.isPending ? <Spinner /> : <PrinterIcon />,
          label: t('orders.print'),
          name: t('orders.action-for', { action: t('orders.print'), order }),
          disabled: print.isPending || print.offline,
          onSelect: print.print,
        },
      ]}
    />
  );
}

type Props = {
  cards: boolean;
  search: NotificationsSearch;
  onSearchChange: SearchChange<NotificationsSearch>;
  columnVisibility: ColumnVisibilityState;
};

function useNotificationsTable({
  cards,
  data,
  rowCount,
  search,
  onSearchChange,
  columnVisibility,
}: Props & { data: StockOutNotification[]; rowCount: number }) {
  const { t, i18n } = useTranslation();
  const columns = useMemo(() => createColumns(t, i18n.language), [t, i18n.language]);
  const { pageStart, searchState } = usePagedTableSearch({
    search,
    defaultSort: DEFAULT_NOTIFICATIONS_SORT,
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

export function StockOutNotificationsSkeleton({
  cards,
  search,
  columnVisibility,
}: Omit<Props, 'onSearchChange'>) {
  const { table } = useNotificationsTable({
    cards: false,
    data: NO_ROWS,
    rowCount: 0,
    search,
    onSearchChange: noop,
    columnVisibility,
  });
  const rowCount = toPaginationState(search).pageSize;
  if (cards) return <TableCardsSkeleton rowCount={rowCount} table={table} title="customerName" />;
  return <DataTableSkeleton rowCount={rowCount} table={table} />;
}

export function StockOutNotificationsTable({
  cards,
  search,
  onSearchChange,
  columnVisibility,
}: Props) {
  const { t } = useTranslation();
  const deferred = useDeferredValue(search);
  const { data } = useSuspenseQuery(
    stockOutNotificationsOptions(toNotificationsQuery(deferred, getSessionUserId() ?? '')),
  );
  const { table, pageStart } = useNotificationsTable({
    cards,
    data: data.content,
    rowCount: data.totalElements,
    search: deferred,
    onSearchChange,
    columnVisibility,
  });
  const pastEnd = data.content.length === 0 && data.totalElements > 0;
  useEffect(() => {
    if (pastEnd) onSearchChange({ page: data.totalPages > 1 ? data.totalPages : undefined }, true);
  }, [pastEnd, data.totalPages, onSearchChange]);

  const empty = deferred.facilityName ? (
    <DataTableEmpty
      action={
        <Button
          onClick={() => onSearchChange({ facilityName: undefined, page: undefined })}
          variant="destructive"
        >
          {t('stock-out-notifications.clear-search')}
        </Button>
      }
      description={t('stock-out-notifications.no-results-description')}
      icon={<SearchXIcon />}
      title={t('stock-out-notifications.no-results-title')}
    />
  ) : (
    <DataTableEmpty
      description={t('stock-out-notifications.empty-description')}
      icon={<BellIcon />}
      title={t('stock-out-notifications.empty-title')}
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
      title="customerName"
    />
  ) : (
    <DataTable empty={!pastEnd && empty} footer={footer} isStale={stale} table={table} />
  );
}
