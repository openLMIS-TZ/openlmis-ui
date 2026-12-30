import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { orderReturnState } from '@/features/orders/lib/order-return';
import type { ViewOrdersSearch } from '@/features/orders/lib/order-search';
import { MSD_STATUS } from '@/features/orders/msd/lib/status';
import type { MsdOrderStatus } from '@/features/orders/msd/lib/types';

export function MsdStatusBadge({ status }: { status: MsdOrderStatus }) {
  const { t } = useTranslation();
  return <Badge variant={MSD_STATUS[status].tone}>{t(MSD_STATUS[status].label)}</Badge>;
}

export function MsdStatusLink({
  orderNumber,
  status,
  search,
}: {
  orderNumber: string;
  status: MsdOrderStatus | 'loading' | 'unavailable';
  search: ViewOrdersSearch;
}) {
  const { t } = useTranslation();
  const known = status === 'loading' || status === 'unavailable' ? undefined : MSD_STATUS[status];
  const text =
    status === 'loading' ? '…' : t(known ? known.label : 'msd-status.status.unavailable');
  return (
    <Badge
      variant={known?.tone ?? 'outline'}
      render={
        <Link
          to="/orders/view/msd-status/$orderNumber"
          params={{ orderNumber }}
          state={orderReturnState({ to: '/orders/view', search })}
          aria-label={t('msd-status.open', { order: orderNumber, status: text })}
        />
      }
    >
      <span className="underline underline-offset-2">{text}</span>
    </Badge>
  );
}
