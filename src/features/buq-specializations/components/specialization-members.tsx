import { useStore } from '@tanstack/react-form';
import { createColumnHelper, useTable } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { BuildingIcon, PackageIcon, PlusIcon, SearchXIcon, Trash2Icon } from 'lucide-react';
import { type Ref, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DataTable,
  DataTableColumnHeader,
  DataTableEmpty,
  type DataTableFeatures,
  DataTableHeaderLabel,
  DataTableSkeleton,
  DataTableToolbar,
  dataTableFeatures,
} from '@/components/data-table/data-table';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableSearch } from '@/components/data-table/data-table-search';
import { RowActions } from '@/components/display/card-actions';
import { CellText, TableCards, TableCardsSkeleton } from '@/components/display/table-cards';
import { Button } from '@/components/ui/button';
import { AddFacilityDialog } from '@/features/buq-specializations/components/add-facility-dialog';
import { AddProductsDialog } from '@/features/buq-specializations/components/add-products-dialog';
import type { SpecializationForm } from '@/features/buq-specializations/components/specialization-editor';
import {
  DEFAULT_MEMBER_SORT,
  memberPage,
  type SpecializationEditorSearch,
} from '@/features/buq-specializations/lib/search';
import type { SpecializationMember } from '@/features/buq-specializations/lib/types';
import { useCardLayout } from '@/hooks/use-card-view';
import { usePagedTableSearch } from '@/hooks/use-page-start';
import type { SearchChange } from '@/lib/table-search';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

export type MemberKind = 'products' | 'facilities';

const KINDS = {
  products: {
    name: 'buq-specializations.form.product',
    add: 'buq-specializations.form.add-products',
    empty: 'buq-specializations.form.no-products',
    emptyDescription: 'buq-specializations.form.no-products-description',
    icon: PackageIcon,
  },
  facilities: {
    name: 'buq-specializations.form.facility',
    add: 'buq-specializations.form.add-facility',
    empty: 'buq-specializations.form.no-facilities',
    emptyDescription: 'buq-specializations.form.no-facilities-description',
    icon: BuildingIcon,
  },
} as const;

const columnHelper = createColumnHelper<DataTableFeatures, SpecializationMember>();
const NO_MEMBERS: SpecializationMember[] = [];
const getRowId = (row: SpecializationMember) => row.id;
const noop = () => {};

function createColumns(t: TFunction, kind: MemberKind, remove: (id: string) => void) {
  const code = t('buq-specializations.code');
  const name = t(KINDS[kind].name);
  return columnHelper.columns([
    columnHelper.accessor('code', {
      header: ({ column }) => <DataTableColumnHeader column={column} title={code} />,
      cell: ({ getValue }) => (
        <CellText dir="ltr" overflow="wrap">
          {getValue()}
        </CellText>
      ),
      meta: { className: 'w-32 @2xl/main:w-48', label: code },
    }),
    columnHelper.accessor('name', {
      header: ({ column }) => <DataTableColumnHeader column={column} title={name} />,
      cell: ({ getValue }) => <CellText overflow="wrap">{getValue()}</CellText>,
      meta: { label: name },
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
              id: 'remove',
              icon: <Trash2Icon />,
              label: t('buq-specializations.form.remove'),
              destructive: true,
              onSelect: () => remove(original.id),
            },
          ]}
        />
      ),
    }),
  ]);
}

export function SpecializationMembers({
  form,
  kind,
  search,
  onSearchChange,
}: {
  form: SpecializationForm;
  kind: MemberKind;
  search: SpecializationEditorSearch;
  onSearchChange: SearchChange<SpecializationEditorSearch>;
}) {
  const { t } = useTranslation();
  const rows = useStore(form.store, (state) => state.values[kind]);
  const [adding, setAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  const page = useMemo(() => memberPage(rows, search), [rows, search]);
  const remove = useCallback(
    (id: string) => {
      form.setFieldValue(kind, (current) => current.filter((row) => row.id !== id));
      requestAnimationFrame(() => addButton.current?.focus());
    },
    [form, kind],
  );
  const columns = useMemo(() => createColumns(t, kind, remove), [t, kind, remove]);
  const { pageStart, searchState } = usePagedTableSearch({
    search,
    defaultSort: DEFAULT_MEMBER_SORT,
    onSearchChange,
    cards,
    page: `${page.page}:${search.size ?? 10}`,
  });
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: page.data,
    getRowId,
    rowCount: page.total,
    manualPagination: true,
    manualSorting: true,
    enableSortingRemoval: false,
    ...searchState,
    state: {
      ...searchState.state,
      pagination: { ...searchState.state.pagination, pageIndex: page.page - 1 },
    },
  });
  useEffect(() => {
    if ((search.page ?? 1) !== page.page)
      onSearchChange({ page: page.page > 1 ? page.page : undefined }, true, { resetScroll: false });
  }, [page.page, search.page, onSearchChange]);

  const add = (added: SpecializationMember[]) =>
    form.setFieldValue(kind, (current) => [...current, ...added]);
  const AddDialog = kind === 'products' ? AddProductsDialog : AddFacilityDialog;
  const Icon = KINDS[kind].icon;
  const empty = search.q ? (
    <DataTableEmpty
      action={
        <Button
          onClick={() => onSearchChange({ q: undefined, page: undefined }, true)}
          variant="destructive"
        >
          {t('buq-specializations.form.clear-filter')}
        </Button>
      }
      description={t('buq-specializations.form.no-matches-description')}
      icon={<SearchXIcon />}
      title={t('buq-specializations.form.no-matches')}
    />
  ) : (
    <DataTableEmpty
      description={t(KINDS[kind].emptyDescription)}
      icon={<Icon />}
      title={t(KINDS[kind].empty)}
    />
  );
  const footer = page.total > 0 && <DataTablePagination table={table} />;
  return (
    <div className="flex flex-col gap-4" ref={measure}>
      <MembersToolbar
        addRef={addButton}
        kind={kind}
        onAdd={() => setAdding(true)}
        onQueryChange={(q) =>
          onSearchChange({ q: q || undefined, page: undefined }, true, { resetScroll: false })
        }
        query={search.q}
      />
      <AddDialog onAdd={add} onClose={() => setAdding(false)} open={adding} rows={rows} />
      {cards ? (
        <TableCards
          empty={empty}
          footer={footer}
          listRef={pageStart.ref}
          table={table}
          title="name"
        />
      ) : (
        <DataTable empty={empty} footer={footer} table={table} />
      )}
    </div>
  );
}

function MembersToolbar({
  kind,
  query,
  disabled = false,
  addRef,
  onAdd,
  onQueryChange = noop,
}: {
  kind: MemberKind;
  query: string | undefined;
  disabled?: boolean;
  addRef?: Ref<HTMLButtonElement>;
  onAdd?: () => void;
  onQueryChange?: (query: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <DataTableToolbar>
      <div className="w-full @2xl/main:w-72">
        <DataTableSearch
          disabled={disabled}
          onValueChange={onQueryChange}
          placeholder={t('buq-specializations.form.member-search')}
          size="lg"
          value={query ?? ''}
        />
      </div>
      <div className="ms-auto">
        <Button
          data-tour={disabled ? undefined : TOUR_ANCHORS.editorAdd}
          disabled={disabled}
          onClick={onAdd}
          ref={addRef}
          size="lg"
          variant="outline"
        >
          <PlusIcon data-icon="inline-start" />
          {t(KINDS[kind].add)}
        </Button>
      </div>
    </DataTableToolbar>
  );
}

export function SpecializationMembersSkeleton({
  kind,
  search,
}: {
  kind: MemberKind;
  search: SpecializationEditorSearch;
}) {
  const { t } = useTranslation();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  const columns = useMemo(() => createColumns(t, kind, noop), [t, kind]);
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: NO_MEMBERS,
    enableSorting: false,
  });
  const rowCount = search.size ?? 10;
  return (
    <div className="flex flex-col gap-4" ref={measure}>
      <MembersToolbar disabled kind={kind} query={search.q} />
      {cards ? (
        <TableCardsSkeleton rowCount={rowCount} table={table} title="name" />
      ) : (
        <DataTableSkeleton rowCount={rowCount} table={table} />
      )}
    </div>
  );
}
