import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { createColumnHelper, useTable } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { PencilIcon, StethoscopeIcon } from 'lucide-react';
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
import { RowActions } from '@/components/display/card-actions';
import { CellText, TableCards, TableCardsSkeleton } from '@/components/display/table-cards';
import { specializationsOptions } from '@/features/buq-specializations/api/queries';
import {
  type SpecializationsSearch,
  toSpecializationsQuery,
} from '@/features/buq-specializations/lib/search';
import type { Specialization } from '@/features/buq-specializations/lib/types';
import { usePagedTableSearch } from '@/hooks/use-page-start';
import { type SearchChange, toPaginationState } from '@/lib/table-search';

const columnHelper = createColumnHelper<DataTableFeatures, Specialization>();

function createColumns(t: TFunction) {
  const label = {
    code: t('buq-specializations.code'),
    name: t('buq-specializations.name'),
    description: t('buq-specializations.description-column'),
    products: t('buq-specializations.product-count'),
    facilities: t('buq-specializations.facility-count'),
  };
  return columnHelper.columns([
    columnHelper.accessor('code', {
      header: () => <DataTableHeaderLabel>{label.code}</DataTableHeaderLabel>,
      cell: ({ getValue }) => <CellText overflow="wrap">{getValue()}</CellText>,
      meta: { label: label.code },
    }),
    columnHelper.accessor('name', {
      header: () => <DataTableHeaderLabel>{label.name}</DataTableHeaderLabel>,
      cell: ({ getValue }) => <CellText overflow="wrap">{getValue()}</CellText>,
      meta: { label: label.name },
    }),
    columnHelper.accessor('description', {
      header: () => <DataTableHeaderLabel>{label.description}</DataTableHeaderLabel>,
      cell: ({ getValue }) => {
        const text = getValue();
        return text ? <CellText overflow="wrap">{text}</CellText> : null;
      },
      meta: { label: label.description },
    }),
    columnHelper.accessor((row) => row.orderableIds.length, {
      id: 'products',
      header: () => <DataTableHeaderLabel>{label.products}</DataTableHeaderLabel>,
      meta: { label: label.products },
    }),
    columnHelper.accessor((row) => row.facilityIds.length, {
      id: 'facilities',
      header: () => <DataTableHeaderLabel>{label.facilities}</DataTableHeaderLabel>,
      meta: { label: label.facilities },
    }),
    columnHelper.display({
      id: 'actions',
      header: () => <DataTableHeaderLabel>{t('buq-specializations.actions')}</DataTableHeaderLabel>,
      meta: { className: 'w-24', skeleton: 'control' },
      cell: ({ row: { original } }) => (
        <RowActions
          label={t('buq-specializations.actions-for', { name: original.name })}
          actions={[
            {
              id: 'edit',
              icon: <PencilIcon />,
              label: t('buq-specializations.edit'),
              link: (
                <Link to="/administration/buq-specializations/$id" params={{ id: original.id }} />
              ),
            },
          ]}
        />
      ),
    }),
  ]);
}

const NO_ROWS: Specialization[] = [];
const NO_SORT = { id: 'name', desc: false };
const getRowId = (row: Specialization) => row.id;
const noop = () => {};

function useSpecializationsTable({
  cards,
  data,
  rowCount,
  search,
  onSearchChange,
}: {
  cards: boolean;
  data: Specialization[];
  rowCount: number;
  search: SpecializationsSearch;
  onSearchChange: SearchChange<SpecializationsSearch>;
}) {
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

export function SpecializationsTableSkeleton({
  cards,
  search,
}: {
  cards: boolean;
  search: SpecializationsSearch;
}) {
  const { table } = useSpecializationsTable({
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

export function SpecializationsTable({
  cards,
  search,
  onSearchChange,
}: {
  cards: boolean;
  search: SpecializationsSearch;
  onSearchChange: SearchChange<SpecializationsSearch>;
}) {
  const { t } = useTranslation();
  const deferredSearch = useDeferredValue(search);
  const { data } = useSuspenseQuery(specializationsOptions(toSpecializationsQuery(deferredSearch)));
  const { table, pageStart } = useSpecializationsTable({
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
      description={t('buq-specializations.empty-description')}
      icon={<StethoscopeIcon />}
      title={t('buq-specializations.empty-title')}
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
