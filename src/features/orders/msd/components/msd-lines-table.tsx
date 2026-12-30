import { createColumnHelper, useTable } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { PackageIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DataTable,
  DataTableEmpty,
  type DataTableFeatures,
  DataTableHeaderLabel,
  dataTableFeatures,
} from '@/components/data-table/data-table';
import { CellText, TableCards } from '@/components/display/table-cards';
import { formatDateValue, formatTimestamp } from '@/components/form/date-value';
import type { MsdColumn } from '@/features/orders/msd/lib/lines';
import type { MsdLine } from '@/features/orders/msd/lib/types';

const helper = createColumnHelper<DataTableFeatures, MsdLine>();

function lineText({ type, value }: MsdColumn, line: MsdLine, language: string, t: TFunction) {
  const cell = value(line);
  if (cell === null || cell === undefined || cell === '') return null;
  if (type === 'boolean') return t(cell ? 'orders.yes' : 'orders.no');
  const text = String(cell);
  if (type === 'date') return formatDateValue(text.slice(0, 10), language) || text;
  if (type === 'datetime')
    return formatTimestamp(text.slice(0, 19), language, { time: 'short' }) || text;
  return text;
}

export function MsdLinesTable({
  cards,
  columns,
  lines,
  empty,
  isDifferent,
}: {
  cards: boolean;
  columns: readonly MsdColumn[];
  lines: MsdLine[];
  empty: string;
  isDifferent?: (line: MsdLine) => boolean;
}) {
  const { t, i18n } = useTranslation();
  const defs = useMemo(
    () =>
      helper.columns(
        columns.map((column) =>
          helper.display({
            id: column.id,
            meta: { label: t(column.label) },
            header: () => <DataTableHeaderLabel>{t(column.label)}</DataTableHeaderLabel>,
            cell: ({ row }) => {
              const text = lineText(column, row.original, i18n.language, t);
              return (
                text && (
                  <CellText overflow="nowrap">
                    <bdi>{text}</bdi>
                  </CellText>
                )
              );
            },
          }),
        ),
      ),
    [columns, t, i18n.language],
  );
  const table = useTable({ features: dataTableFeatures, columns: defs, data: lines });
  const none = <DataTableEmpty icon={<PackageIcon />} title={empty} />;
  const title = columns.find(({ id }) => id === 'itemCode' || id === 'productCode')?.id ?? '';
  return cards ? (
    <TableCards empty={none} table={table} title={title} />
  ) : (
    <DataTable
      density="default"
      empty={none}
      isRowInvalid={isDifferent}
      layout="auto"
      table={table}
    />
  );
}
