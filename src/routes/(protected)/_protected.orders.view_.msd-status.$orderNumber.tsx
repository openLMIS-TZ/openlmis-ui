import { useSuspenseQuery } from '@tanstack/react-query';
import {
  createFileRoute,
  type ErrorComponentProps,
  Link,
  useRouterState,
} from '@tanstack/react-router';
import { TruckIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { ErrorFallback } from '@/components/app-shell/error-fallback';
import {
  RecordSummary,
  RecordSummaryField,
  RecordSummaryFieldSkeleton,
  RecordSummaryFields,
  RecordSummaryHeading,
} from '@/components/display/record-summary';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Workspace,
  WorkspaceActions,
  WorkspaceContent,
  WorkspaceDescription,
  WorkspaceHeader,
  WorkspaceHeading,
  WorkspaceIcon,
  WorkspaceTitle,
} from '@/components/workspace/workspace';
import { requireRouteRights } from '@/features/auth/lib/access';
import { orderReturnTarget } from '@/features/orders/lib/order-return';
import { msdOrderOptions } from '@/features/orders/msd/api/queries';
import { MSD_TABS, MsdOrderTabs } from '@/features/orders/msd/components/msd-order-tabs';
import { MsdStatusBadge } from '@/features/orders/msd/components/msd-status-badge';
import type { MsdOrder } from '@/features/orders/msd/lib/types';
import { isNotFound } from '@/lib/http';
import { RIGHTS } from '@/lib/rights';

export const Route = createFileRoute(
  '/(protected)/_protected/orders/view_/msd-status/$orderNumber',
)({
  staticData: {
    rights: [RIGHTS.ordersView, RIGHTS.podsManage],
    crumbKey: 'msd-status.title',
  },
  validateSearch: z.object({ tab: z.enum(MSD_TABS).optional().catch(undefined) }),
  loader: async ({ route, context: { queryClient }, params }) => {
    await requireRouteRights(queryClient, route);
    await queryClient.fetchQuery({ ...msdOrderOptions(params.orderNumber), staleTime: 0 });
  },
  preload: false,
  pendingComponent: MsdOrderPending,
  errorComponent: MsdOrderError,
  component: MsdOrderPage,
});

function Page({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const state = useRouterState({ select: (router) => router.location.state });
  return (
    <Workspace width="wide">
      <WorkspaceHeader>
        <WorkspaceHeading>
          <WorkspaceIcon>
            <TruckIcon />
          </WorkspaceIcon>
          <WorkspaceTitle>{t('msd-status.title')}</WorkspaceTitle>
          <WorkspaceDescription>{t('msd-status.description')}</WorkspaceDescription>
        </WorkspaceHeading>
        <WorkspaceActions>
          <Button
            nativeButton={false}
            render={<Link {...orderReturnTarget(state, { to: '/orders/view', search: {} })} />}
            size="lg"
            variant="outline"
          >
            {t('msd-status.back')}
          </Button>
        </WorkspaceActions>
      </WorkspaceHeader>
      <WorkspaceContent>
        <div className="flex flex-col gap-4 @4xl/main:gap-6">{children}</div>
      </WorkspaceContent>
    </Workspace>
  );
}

function OrderNumber({ children }: { children: string }) {
  const { t } = useTranslation();
  return (
    <RecordSummaryHeading>
      <span className="font-normal text-muted-foreground text-xs">
        {t('orders.view.columns.order-code')}
      </span>
      <span className="break-words">
        <bdi>{children}</bdi>
      </span>
    </RecordSummaryHeading>
  );
}

function OrderSummary({ order }: { order: MsdOrder }) {
  const { t } = useTranslation();
  const numbers = order.msdOrderNumbers ?? [];
  const erp =
    order.erpSystem === 'EPICOR'
      ? t('msd-status.erp.epicor')
      : order.erpSystem === 'NEW_ERP'
        ? t('msd-status.erp.new-erp')
        : order.erpSystem;
  return (
    <RecordSummary>
      <OrderNumber>{order.orderNumber}</OrderNumber>
      <RecordSummaryFields>
        <RecordSummaryField label={t('msd-status.msd-status')}>
          <MsdStatusBadge status={order.status} />
        </RecordSummaryField>
        {numbers.length > 0 && (
          <RecordSummaryField label={t('msd-status.columns.msd-order-number')}>
            <bdi>{numbers.join(', ')}</bdi>
          </RecordSummaryField>
        )}
        {erp && <RecordSummaryField label={t('msd-status.sent-to')}>{erp}</RecordSummaryField>}
        {erp && order.erpCorrelationId && (
          <RecordSummaryField label={t('msd-status.transaction-id')}>
            <bdi>{order.erpCorrelationId}</bdi>
          </RecordSummaryField>
        )}
      </RecordSummaryFields>
    </RecordSummary>
  );
}

function MsdOrderPage() {
  const { t } = useTranslation();
  const { orderNumber } = Route.useParams();
  const { tab = 'stock-out' } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: order } = useSuspenseQuery(msdOrderOptions(orderNumber));
  const notSent = !!order.erpTransmitStatus && order.erpTransmitStatus !== 'SENT';
  return (
    <Page>
      <OrderSummary order={order} />
      {notSent && (
        <Alert variant="destructive">
          <AlertTitle>{t('msd-status.not-sent')}</AlertTitle>
          <AlertDescription>{order.erpTransmitMessage}</AlertDescription>
        </Alert>
      )}
      {order.status === 'NONE' && !notSent && (
        <Alert variant="info">
          <AlertDescription>{t('msd-status.nothing-reported')}</AlertDescription>
        </Alert>
      )}
      {order.erpMissingProducts && (
        <Alert variant="warning">
          <AlertTitle>{t('msd-status.missing-products')}</AlertTitle>
          <AlertDescription>
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a long list scrolls by keyboard */}
            <div className="max-h-40 overflow-y-auto" tabIndex={0}>
              {order.erpMissingProducts}
            </div>
          </AlertDescription>
        </Alert>
      )}
      <MsdOrderTabs
        order={order}
        tab={tab}
        onTabChange={(next) =>
          void navigate({
            search: { tab: next === 'stock-out' ? undefined : next },
            replace: true,
            state: (previous) => previous,
          })
        }
      />
    </Page>
  );
}

function MsdOrderPending() {
  const { t } = useTranslation();
  const { orderNumber } = Route.useParams();
  return (
    <Page>
      <RecordSummary aria-busy>
        <OrderNumber>{orderNumber}</OrderNumber>
        <RecordSummaryFields>
          <RecordSummaryFieldSkeleton label={t('msd-status.msd-status')} />
          <RecordSummaryFieldSkeleton label={t('msd-status.columns.msd-order-number')} />
        </RecordSummaryFields>
      </RecordSummary>
    </Page>
  );
}

function MsdOrderError(props: ErrorComponentProps) {
  const { t } = useTranslation();
  if (isNotFound(props.error))
    return (
      <Page>
        <Alert>
          <AlertDescription>{t('msd-status.not-found')}</AlertDescription>
        </Alert>
      </Page>
    );
  return (
    <ErrorFallback
      {...props}
      title={t('msd-status.load-error-title')}
      description={t('error.description')}
      back={
        <Button nativeButton={false} render={<Link to="/orders/view" search={{}} />} size="lg">
          {t('orders.view.title')}
        </Button>
      }
    />
  );
}
