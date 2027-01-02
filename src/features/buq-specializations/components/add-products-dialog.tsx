import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  type PaginationState,
  type RowSelectionState,
  type Updater,
  useTable,
} from '@tanstack/react-table';
import { PackageSearchIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadError } from '@/components/app-shell/load-error';
import {
  DataTableEmpty,
  DataTableToolbar,
  dataTableFeatures,
} from '@/components/data-table/data-table';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableSearch } from '@/components/data-table/data-table-search';
import { DialogTable, DialogTableSkeleton } from '@/components/display/dialog-table';
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogDescription,
  FormDialogFooter,
  FormDialogForm,
  FormDialogHeader,
  FormDialogSubmit,
  FormDialogTitle,
} from '@/components/form-dialog/form-dialog';
import { useDialogTarget } from '@/components/form-dialog/use-dialog-target';
import {
  productPickColumns,
  productPickVisibility,
} from '@/components/pickers/product-pick-columns';
import type { SpecializationMember } from '@/features/buq-specializations/lib/types';
import { orderablesSearchOptions } from '@/features/reference-data/api/queries';
import type { Orderable } from '@/features/reference-data/lib/types';
import { useDialogCardLayout } from '@/hooks/use-card-view';

const PAGE_SIZE = 10;

type AddProductsProps = {
  open: boolean;
  rows: readonly SpecializationMember[];
  onAdd: (added: SpecializationMember[]) => void;
  onClose: () => void;
};

export function AddProductsDialog({ open, rows, onAdd, onClose }: AddProductsProps) {
  const { shown, close, dialogProps } = useDialogTarget(open ? 'add' : undefined, onClose);
  return (
    <FormDialog {...dialogProps(false)} height="fixed" size="xl">
      {shown && (
        <AddProductsForm
          rows={rows}
          onAdd={(added) => {
            if (close()) onAdd(added);
          }}
        />
      )}
    </FormDialog>
  );
}

const getRowId = (product: Orderable) => product.id;
const toMember = (product: Orderable): SpecializationMember => ({
  id: product.id,
  code: product.productCode,
  name: product.fullProductName ?? product.productCode,
});
const productLabel = (product: Orderable) => {
  const { code, name } = toMember(product);
  return code === name ? code : `${code} - ${name}`;
};

function AddProductsForm({ rows: listed, onAdd }: Pick<AddProductsProps, 'rows' | 'onAdd'>) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({ name: '', code: '' });
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });
  const [picked, setPicked] = useState<ReadonlyMap<string, SpecializationMember>>(new Map());
  const { measure, width, cards } = useDialogCardLayout('xl');
  const listedIds = useMemo(() => new Set(listed.map(({ id }) => id)), [listed]);

  const results = useQuery({
    ...orderablesSearchOptions({
      ...filters,
      page: pagination.pageIndex,
      size: pagination.pageSize,
    }),
    placeholderData: keepPreviousData,
  });
  const rows = results.data?.content ?? [];
  const total = results.data?.totalElements ?? 0;

  const columns = useMemo(
    () =>
      productPickColumns({
        code: t('buq-specializations.code'),
        product: t('buq-specializations.form.product'),
        unit: t('buq-specializations.form.unit'),
        selectLabel: productLabel,
      }),
    [t],
  );
  const rowSelection = useMemo<RowSelectionState>(
    () => Object.fromEntries([...listedIds, ...picked.keys()].map((id) => [id, true])),
    [listedIds, picked],
  );
  const changeSelection = (updater: Updater<RowSelectionState>) => {
    const next = typeof updater === 'function' ? updater(rowSelection) : updater;
    const shown = new Map(rows.map((product) => [product.id, toMember(product)]));
    setPicked(
      new Map(
        Object.keys(next)
          .filter((id) => next[id] && !listedIds.has(id))
          .flatMap((id) => {
            const product = shown.get(id) ?? picked.get(id);
            return product ? [[id, product] as const] : [];
          }),
      ),
    );
  };
  const filter = (patch: Partial<typeof filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  };
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: rows,
    getRowId,
    rowCount: total,
    manualPagination: true,
    manualSorting: true,
    enableSorting: false,
    enableRowSelection: (row) => !listedIds.has(row.id),
    state: { pagination, rowSelection, columnVisibility: productPickVisibility(cards, width) },
    onPaginationChange: setPagination,
    onRowSelectionChange: changeSelection,
  });

  return (
    <FormDialogForm onSubmit={() => onAdd([...picked.values()])}>
      <FormDialogHeader>
        <FormDialogTitle>{t('buq-specializations.form.add-products')}</FormDialogTitle>
        <FormDialogDescription>
          {t('buq-specializations.form.add-products-description')}
        </FormDialogDescription>
      </FormDialogHeader>
      <FormDialogBody>
        <div className="@container/pick flex flex-col gap-4" ref={measure}>
          <DataTableToolbar>
            <div className="w-full @md/pick:w-56">
              <DataTableSearch
                onValueChange={(code) => filter({ code })}
                placeholder={t('buq-specializations.form.search-code')}
                value={filters.code}
              />
            </div>
            <div className="w-full @md/pick:w-56">
              <DataTableSearch
                onValueChange={(name) => filter({ name })}
                placeholder={t('buq-specializations.form.search-name')}
                value={filters.name}
              />
            </div>
          </DataTableToolbar>
          {results.isError ? (
            <LoadError
              description={t('buq-specializations.form.options-error-description')}
              error={results.error}
              reset={() => void results.refetch()}
              title={t('buq-specializations.form.options-error-title')}
            />
          ) : results.isPending ? (
            <DialogTableSkeleton cards={cards} rowCount={PAGE_SIZE} table={table} title="name" />
          ) : (
            <DialogTable
              busy={results.isPlaceholderData}
              cards={cards}
              empty={
                <DataTableEmpty
                  description={t('buq-specializations.form.no-matches-description')}
                  icon={<PackageSearchIcon />}
                  title={t('buq-specializations.form.no-matches')}
                />
              }
              footer={
                total > 0 && (
                  <DataTablePagination disabled={results.isPlaceholderData} table={table} />
                )
              }
              table={table}
              title="name"
            />
          )}
        </div>
      </FormDialogBody>
      <FormDialogFooter>
        <FormDialogCancel>{t('dialog.cancel')}</FormDialogCancel>
        <FormDialogSubmit disabled={picked.size === 0}>
          {t('buq-specializations.form.add-picked', { count: picked.size })}
        </FormDialogSubmit>
      </FormDialogFooter>
    </FormDialogForm>
  );
}
