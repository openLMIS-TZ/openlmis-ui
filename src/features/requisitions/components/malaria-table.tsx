import { createColumnHelper, useTable } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';
import {
  DataTable,
  type DataTableFeatures,
  dataTableFeatures,
} from '@/components/data-table/data-table';
import { CellText, TableCards } from '@/components/display/table-cards';
import type { MalariaRow } from '@/features/requisitions/api/malaria';
import { useCardLayout } from '@/hooks/use-card-view';

const helper = createColumnHelper<DataTableFeatures, MalariaRow>();

export function MalariaTable({ rows }: { rows: MalariaRow[] }) {
  const { t, i18n } = useTranslation();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  const number = new Intl.NumberFormat(i18n.language);
  const text = (key: 'productCode' | 'fullProductName' | 'dispensingUnit', label: string) =>
    helper.accessor(key, {
      header: label,
      meta: { label },
      cell: ({ getValue }) => (getValue() ? <CellText>{getValue()}</CellText> : null),
    });
  const quantity = (key: 'totalPatient' | 'totalConsumption', label: string) =>
    helper.accessor(key, {
      header: label,
      meta: { label },
      cell: ({ getValue }) => number.format(getValue() ?? 0),
    });
  const table = useTable({
    features: dataTableFeatures,
    columns: helper.columns([
      text('productCode', t('requisitions.malaria.product-code')),
      text('fullProductName', t('requisitions.malaria.product')),
      text('dispensingUnit', t('requisitions.malaria.dispensing-unit')),
      quantity('totalPatient', t('requisitions.malaria.patients')),
      quantity('totalConsumption', t('requisitions.malaria.consumption')),
    ]),
    data: rows,
    getRowId: (row) => row.productId,
  });
  return (
    <div ref={measure}>
      {cards ? (
        <TableCards table={table} title="fullProductName" />
      ) : (
        <DataTable table={table} density="compact" layout="auto" />
      )}
    </div>
  );
}
