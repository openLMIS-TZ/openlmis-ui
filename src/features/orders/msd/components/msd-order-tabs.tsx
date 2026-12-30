import { DownloadIcon, FileTextIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateValue } from '@/components/form/date-value';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fetchStockOutDocument } from '@/features/orders/msd/api/api';
import { MsdLinesTable } from '@/features/orders/msd/components/msd-lines-table';
import { msdLinesCsv } from '@/features/orders/msd/lib/csv';
import {
  deliveryLines,
  invoiceLines,
  isDeliveryDifferent,
  type MsdColumn,
  SHORT_SUPPLY_COLUMNS,
  STOCK_OUT_COLUMNS,
} from '@/features/orders/msd/lib/lines';
import type { MsdLine, MsdOrder } from '@/features/orders/msd/lib/types';
import { useCardLayout } from '@/hooks/use-card-view';
import { usePrintReport } from '@/hooks/use-print-report';
import { downloadFile } from '@/lib/download-file';
import { openReport } from '@/lib/open-report';
import { getSessionUserId } from '@/lib/session-scope';

export const MSD_TABS = ['stock-out', 'invoices', 'proof-of-delivery'] as const;
export type MsdTab = (typeof MSD_TABS)[number];

function StockOutDocumentButton({ order }: { order: MsdOrder }) {
  const { t } = useTranslation();
  const id = order.stockOutNotificationId;
  const print = usePrintReport({
    serverAuthorized: true,
    userId: getSessionUserId() ?? '',
    request: () => fetchStockOutDocument(id ?? ''),
    onReport: () =>
      openReport(`${order.orderNumber}_out-of-stock.pdf`, t('msd-status.msd-document')),
    successTitle: t('orders.print-success-title'),
    successDescription: t('orders.print-success-description'),
    errorTitle: t('msd-status.document-error-title'),
    errorDescription: t('error.description'),
    refusedDescription: t('msd-status.document-refused'),
  });
  return (
    <Button
      variant="outline"
      disabled={!id || print.isPending || print.offline}
      onClick={print.print}
    >
      <FileTextIcon data-icon="inline-start" />
      {t('msd-status.msd-document')}
    </Button>
  );
}

function CsvButton({
  filename,
  columns,
  lines,
}: {
  filename: string;
  columns: readonly MsdColumn[];
  lines: readonly MsdLine[];
}) {
  const { t } = useTranslation();
  return (
    <Button
      variant="outline"
      disabled={!lines.length}
      onClick={() =>
        downloadFile(
          new Blob([msdLinesCsv(columns, lines, t)], { type: 'text/csv;charset=utf-8' }),
          filename,
        )
      }
    >
      <DownloadIcon data-icon="inline-start" />
      {t('msd-status.download')}
    </Button>
  );
}

function TabSection({ action, children }: { action: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">{action}</div>
      {children}
    </div>
  );
}

export function MsdOrderTabs({
  order,
  tab,
  onTabChange,
}: {
  order: MsdOrder;
  tab: MsdTab;
  onTabChange: (tab: MsdTab) => void;
}) {
  const { t, i18n } = useTranslation();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  const stockOut = order.stockOutItems ?? [];
  const shortSupply = [
    { title: t('msd-status.rationing'), lines: order.rationingItems ?? [] },
    { title: t('msd-status.insufficient-funding'), lines: order.insufficientFundingItems ?? [] },
  ].filter(({ lines }) => lines.length);
  const invoices = invoiceLines(order);
  const deliveries = deliveryLines(order);
  const counts = {
    'stock-out': shortSupply.reduce((total, { lines }) => total + lines.length, stockOut.length),
    invoices: order.invoices?.length ?? 0,
    'proof-of-delivery': order.proofsOfDelivery?.length ?? 0,
  };
  const date = formatDateValue(order.stockOutNotificationDate ?? '', i18n.language);
  return (
    <div className="@container" ref={measure}>
      <Tabs spacing="page" value={tab} onValueChange={(value) => onTabChange(value as MsdTab)}>
        <TabsList size="lg" wrap="column">
          {MSD_TABS.map((name) => (
            <TabsTrigger key={name} value={name}>
              {t(`msd-status.tab.${name}`)} ({counts[name]})
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="stock-out">
          <TabSection
            action={
              <>
                <StockOutDocumentButton order={order} />
                {date && <p>{t('msd-status.notified-on', { date })}</p>}
              </>
            }
          >
            <MsdLinesTable
              cards={cards}
              columns={STOCK_OUT_COLUMNS}
              lines={stockOut}
              empty={t('msd-status.no-stock-out')}
            />
            {shortSupply.map(({ title, lines }) => (
              <section className="flex flex-col gap-2" key={title}>
                <h2 className="font-medium text-base">{title}</h2>
                <MsdLinesTable
                  cards={cards}
                  columns={SHORT_SUPPLY_COLUMNS}
                  lines={lines}
                  empty=""
                />
              </section>
            ))}
          </TabSection>
        </TabsContent>
        <TabsContent value="invoices">
          <TabSection
            action={<CsvButton filename={`${order.orderNumber}_invoices.csv`} {...invoices} />}
          >
            <MsdLinesTable
              cards={cards}
              {...invoices}
              empty={t(counts.invoices ? 'msd-status.no-invoice-lines' : 'msd-status.no-invoices')}
            />
          </TabSection>
        </TabsContent>
        <TabsContent value="proof-of-delivery">
          <TabSection
            action={
              <CsvButton filename={`${order.orderNumber}_proof-of-delivery.csv`} {...deliveries} />
            }
          >
            <MsdLinesTable
              cards={cards}
              {...deliveries}
              isDifferent={isDeliveryDifferent}
              empty={t(
                counts['proof-of-delivery']
                  ? 'msd-status.no-delivery-lines'
                  : 'msd-status.no-proof-of-delivery',
              )}
            />
          </TabSection>
        </TabsContent>
      </Tabs>
    </div>
  );
}
