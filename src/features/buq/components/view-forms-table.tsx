import { Link } from '@tanstack/react-router';
import { createColumnHelper } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { EyeIcon, FileSearchIcon, SearchXIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DataTable,
  DataTableEmpty,
  type DataTableFeatures,
  DataTableHeaderLabel,
  DataTableSkeleton,
} from '@/components/data-table/data-table';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { CardActions, useInCards } from '@/components/display/card-actions';
import { CellText, TableCards, TableCardsSkeleton } from '@/components/display/table-cards';
import { Button } from '@/components/ui/button';
import { buqStatusBadge } from '@/features/buq/components/buq-status-badge';
import { useBuqTable } from '@/features/buq/components/use-buq-table';
import type { BuqRow } from '@/features/buq/lib/rows';
import type { ViewSearch } from '@/features/buq/lib/search';
import type { SearchChange } from '@/lib/table-search';

const columnHelper = createColumnHelper<DataTableFeatures, BuqRow>();
const NO_ROWS: BuqRow[] = [];
const NO_SEARCH: ViewSearch = {};
const noop = () => {};

function ViewAction({ row, search }: { row: BuqRow; search: ViewSearch }) {
  const { t } = useTranslation();
  const cards = useInCards();
  const link = (
    <Link params={{ id: row.id }} state={{ buqListSearch: search }} to="/buq/view/$id" />
  );
  const name = t('buq.view.open-label', { period: row.periodName });
  if (cards) {
    return (
      <CardActions
        actions={[{ id: 'view', icon: <EyeIcon />, label: t('buq.view.open'), name, link }]}
        label={t('buq.create.actions-for', { period: row.periodName })}
      />
    );
  }
  return (
    <Button aria-label={name} nativeButton={false} render={link} size="sm" variant="outline">
      {t('buq.view.open')}
    </Button>
  );
}

function createColumns(t: TFunction, facilityName: string, search: ViewSearch) {
  return columnHelper.columns([
    columnHelper.display({
      id: 'facility',
      header: t('buq.prepare.facility-name'),
      cell: () => <CellText overflow="clamp">{facilityName}</CellText>,
      meta: { label: t('buq.prepare.facility-name') },
    }),
    columnHelper.accessor('targetYear', {
      header: t('buq.prepare.forecasted-period'),
      meta: { label: t('buq.prepare.forecasted-period') },
    }),
    columnHelper.accessor('periodName', {
      header: t('buq.prepare.quantification-period'),
      cell: ({ getValue }) => <CellText overflow="clamp">{getValue()}</CellText>,
      meta: { label: t('buq.prepare.quantification-period') },
    }),
    columnHelper.accessor('status', {
      header: t('buq.prepare.status'),
      cell: ({ getValue }) => buqStatusBadge(t, getValue()),
      meta: { label: t('buq.prepare.status') },
    }),
    columnHelper.display({
      id: 'actions',
      header: () => <DataTableHeaderLabel>{t('buq.prepare.actions')}</DataTableHeaderLabel>,
      cell: ({ row }) => <ViewAction row={row.original} search={search} />,
      meta: { className: 'w-28', skeleton: 'control' },
    }),
  ]);
}

export function FormsTableSkeleton({ cards, search }: { cards: boolean; search: ViewSearch }) {
  const { t } = useTranslation();
  const columns = useMemo(() => createColumns(t, '', NO_SEARCH), [t]);
  const { table } = useBuqTable(NO_ROWS, columns, { search, onSearchChange: noop, cards: false });
  if (cards) {
    return <TableCardsSkeleton actions={1} rowCount={1} table={table} title="periodName" />;
  }
  return <DataTableSkeleton rowCount={1} table={table} />;
}

export function FormsTable({
  rows,
  facilityName,
  filtered,
  cards,
  search,
  onSearchChange,
}: {
  rows: readonly BuqRow[];
  facilityName: string;
  filtered: boolean;
  cards: boolean;
  search: ViewSearch;
  onSearchChange: SearchChange<ViewSearch>;
}) {
  const { t } = useTranslation();
  const columns = useMemo(() => createColumns(t, facilityName, search), [t, facilityName, search]);
  const { table, pageStart, isPastLastPage } = useBuqTable(rows, columns, {
    search,
    onSearchChange,
    cards,
  });
  const footer = !isPastLastPage && rows.length > 0 && <DataTablePagination table={table} />;
  const empty = !isPastLastPage && (
    <DataTableEmpty
      action={
        filtered && (
          <Button
            onClick={() =>
              onSearchChange({ period: undefined, status: undefined, page: undefined })
            }
            variant="destructive"
          >
            {t('buq.view.clear-filters')}
          </Button>
        )
      }
      icon={filtered ? <SearchXIcon /> : <FileSearchIcon />}
      title={t('buq.view.empty')}
    />
  );
  if (cards) {
    return (
      <TableCards
        empty={empty}
        footer={footer}
        listRef={pageStart.ref}
        table={table}
        title="periodName"
      />
    );
  }
  return <DataTable empty={empty} footer={footer} table={table} />;
}
