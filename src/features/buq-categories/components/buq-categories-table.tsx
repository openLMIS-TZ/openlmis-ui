import { useSuspenseQuery } from '@tanstack/react-query';
import { createColumnHelper, useTable } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { TagsIcon } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DataTable,
  DataTableEmpty,
  type DataTableFeatures,
  DataTableHeaderLabel,
  DataTableSkeleton,
  dataTableFeatures,
} from '@/components/data-table/data-table';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { CellText, TableCards, TableCardsSkeleton } from '@/components/display/table-cards';
import type { BuqCategory } from '@/features/buq-categories/api/api';
import { buqCategoriesOptions } from '@/features/buq-categories/api/queries';
import {
  type BuqCategoriesSearch,
  toBuqCategoriesQuery,
} from '@/features/buq-categories/lib/search';
import { usePagedTableSearch } from '@/hooks/use-page-start';
import { type SearchChange, toPaginationState } from '@/lib/table-search';

const columnHelper = createColumnHelper<DataTableFeatures, BuqCategory>();

function createColumns(t: TFunction) {
  const code = t('buq-categories.code');
  const name = t('buq-categories.name');
  return columnHelper.columns([
    columnHelper.accessor('code', {
      header: () => <DataTableHeaderLabel>{code}</DataTableHeaderLabel>,
      cell: ({ getValue }) => <CellText overflow="wrap">{getValue()}</CellText>,
      meta: { className: 'w-32 @2xl/main:w-60', label: code },
    }),
    columnHelper.accessor('name', {
      header: () => <DataTableHeaderLabel>{name}</DataTableHeaderLabel>,
      cell: ({ getValue }) => <CellText overflow="wrap">{getValue()}</CellText>,
      meta: { label: name },
    }),
  ]);
}

type TableProps = {
  cards: boolean;
  search: BuqCategoriesSearch;
  onSearchChange: SearchChange<BuqCategoriesSearch>;
};

const NO_ROWS: BuqCategory[] = [];
const NO_SORT = { id: 'name', desc: false };
const getRowId = (row: BuqCategory) => row.id;
const noop = () => {};

function useBuqCategoriesTable({
  cards,
  data,
  rowCount,
  search,
  onSearchChange,
}: TableProps & { data: BuqCategory[]; rowCount: number }) {
  const { t } = useTranslation();
  const columns = useMemo(() => createColumns(t), [t]);
  const { pageStart, searchState } = usePagedTableSearch({
    search,
    defaultSort: NO_SORT,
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
    enableSorting: false,
    ...searchState,
  });
  return { table, pageStart };
}

export function BuqCategoriesTableSkeleton({ cards, search }: Omit<TableProps, 'onSearchChange'>) {
  const { table } = useBuqCategoriesTable({
    cards: false,
    data: NO_ROWS,
    rowCount: 0,
    search,
    onSearchChange: noop,
  });
  const rowCount = toPaginationState(search).pageSize;
  if (cards) return <TableCardsSkeleton rowCount={rowCount} table={table} title="name" />;
  return <DataTableSkeleton rowCount={rowCount} table={table} />;
}

export function BuqCategoriesTable({ cards, search, onSearchChange }: TableProps) {
  const { t } = useTranslation();
  const deferredSearch = useDeferredValue(search);
  const { data } = useSuspenseQuery(buqCategoriesOptions(toBuqCategoriesQuery(deferredSearch)));
  const { table, pageStart } = useBuqCategoriesTable({
    cards,
    data: data.content,
    rowCount: data.totalElements,
    search: deferredSearch,
    onSearchChange,
  });
  const isPastLastPage = data.content.length === 0 && data.totalElements > 0;
  useEffect(() => {
    if (isPastLastPage)
      onSearchChange({ page: data.totalPages > 1 ? data.totalPages : undefined }, true);
  }, [isPastLastPage, data.totalPages, onSearchChange]);

  const empty = !isPastLastPage && (
    <DataTableEmpty
      description={t('buq-categories.empty-description')}
      icon={<TagsIcon />}
      title={t('buq-categories.empty-title')}
    />
  );
  const footer = data.content.length > 0 && <DataTablePagination table={table} />;
  const isStale = search !== deferredSearch;
  if (cards)
    return (
      <TableCards
        busy={isStale}
        empty={empty}
        footer={footer}
        listRef={pageStart.ref}
        table={table}
        title="name"
      />
    );
  return <DataTable empty={empty} footer={footer} isStale={isStale} table={table} />;
}
