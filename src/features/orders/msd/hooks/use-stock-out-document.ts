import { useTranslation } from 'react-i18next';
import { fetchStockOutDocument } from '@/features/orders/msd/api/api';
import { usePrintReport } from '@/hooks/use-print-report';
import { openReport } from '@/lib/open-report';
import { getSessionUserId } from '@/lib/session-scope';

/** Opens the out of stock document MSD sent for an order; the server makes it as a web page. */
export function useStockOutDocument(notificationId: string, orderNumber: string) {
  const { t } = useTranslation();
  return usePrintReport({
    serverAuthorized: true,
    userId: getSessionUserId() ?? '',
    request: () => fetchStockOutDocument(notificationId),
    onReport: () => openReport(`${orderNumber}_out-of-stock.html`, t('msd-status.msd-document')),
    successTitle: t('orders.print-success-title'),
    successDescription: t('orders.print-success-description'),
    errorTitle: t('msd-status.document-error-title'),
    errorDescription: t('error.description'),
    refusedDescription: t('msd-status.document-refused'),
  });
}
