import { createFileRoute } from '@tanstack/react-router';
import { BellIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/components/app-shell/list-error';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import { DataTableToolbar } from '@/components/data-table/data-table';
import { DataTableSearch } from '@/components/data-table/data-table-search';
import { DataTableViewOptions } from '@/components/data-table/data-table-view-options';
import {
  Workspace,
  WorkspaceContent,
  WorkspaceDescription,
  WorkspaceHeader,
  WorkspaceHeading,
  WorkspaceIcon,
  WorkspaceTitle,
} from '@/components/workspace/workspace';
import { requireRouteRights } from '@/features/auth/lib/access';
import { stockOutNotificationsOptions } from '@/features/orders/msd/api/notifications';
import {
  StockOutNotificationsSkeleton,
  StockOutNotificationsTable,
} from '@/features/orders/msd/components/stock-out-notifications-table';
import {
  DEFAULT_NOTIFICATIONS_SORT,
  isNotificationSortField,
  NOTIFICATION_COLUMNS,
  NOTIFICATION_HIDEABLE_COLUMNS,
  type NotificationsSearch,
  notificationsSearchSchema,
  toNotificationsQuery,
} from '@/features/orders/msd/lib/notifications';
import { useCardView } from '@/hooks/use-card-view';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { RIGHTS } from '@/lib/rights';
import { getSessionUserId } from '@/lib/session-scope';
import { searchSort } from '@/lib/table-search';

const NO_DIALOGS = {};
const usePageCardView = () =>
  useCardView(NOTIFICATION_HIDEABLE_COLUMNS, 'stock-out-notifications.column-visibility');

export const Route = createFileRoute('/(protected)/_protected/orders/stock-out-notifications')({
  staticData: { rights: [RIGHTS.requisitionView] },
  validateSearch: notificationsSearchSchema,
  loaderDeps: ({ search }) => ({ search }),
  loader: async ({ route, context: { queryClient }, deps: { search } }) => {
    await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(
      stockOutNotificationsOptions(toNotificationsQuery(search, getSessionUserId() ?? '')),
    );
  },
  pendingComponent: NotificationsPending,
  component: NotificationsPage,
});

function NotificationsHeader() {
  const { t } = useTranslation();
  return (
    <WorkspaceHeader>
      <WorkspaceHeading>
        <WorkspaceIcon>
          <BellIcon />
        </WorkspaceIcon>
        <WorkspaceTitle>{t('stock-out-notifications.title')}</WorkspaceTitle>
        <WorkspaceDescription>{t('stock-out-notifications.description')}</WorkspaceDescription>
      </WorkspaceHeading>
    </WorkspaceHeader>
  );
}

function NotificationsPending() {
  const { measure, cards, columnView } = usePageCardView();
  return (
    <Workspace>
      <NotificationsHeader />
      <WorkspaceContent>
        <div ref={measure}>
          <StockOutNotificationsSkeleton
            cards={cards}
            columnVisibility={columnView.visibility}
            search={{}}
          />
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}

function NotificationsPage() {
  const { t } = useTranslation();
  const search = Route.useSearch();
  const { measure, cards, columnView, layout } = usePageCardView();
  const { updateSearch } = useSearchNavigation<NotificationsSearch>(NO_DIALOGS);
  return (
    <Workspace>
      <NotificationsHeader />
      <WorkspaceContent>
        <div className="flex flex-col gap-4 @4xl/main:gap-6" ref={measure}>
          <DataTableToolbar>
            <div className="w-full @2xl/main:w-72">
              <DataTableSearch
                size="lg"
                onValueChange={(name) =>
                  updateSearch({ facilityName: name || undefined, page: undefined }, true)
                }
                placeholder={t('stock-out-notifications.search')}
                value={search.facilityName ?? ''}
              />
            </div>
            <div className="@2xl/main:ms-auto">
              <DataTableViewOptions
                size="lg"
                columns={NOTIFICATION_HIDEABLE_COLUMNS.map(({ id, labelKey }) => ({
                  id,
                  label: t(labelKey),
                }))}
                layout={layout}
                {...columnView}
                sort={{
                  columns: NOTIFICATION_COLUMNS.filter(({ id }) => isNotificationSortField(id)).map(
                    ({ id, labelKey }) => ({ id, label: t(labelKey) }),
                  ),
                  ...searchSort(search, DEFAULT_NOTIFICATIONS_SORT, updateSearch),
                }}
              />
            </div>
          </DataTableToolbar>
          <QueryBoundary
            errorComponent={(props) => (
              <ListError
                {...props}
                description={t('error.description')}
                title={t('stock-out-notifications.error-title')}
              />
            )}
            pendingFallback={
              <StockOutNotificationsSkeleton
                cards={cards}
                columnVisibility={columnView.visibility}
                search={search}
              />
            }
            resetKey={JSON.stringify(search)}
          >
            <StockOutNotificationsTable
              cards={cards}
              columnVisibility={columnView.visibility}
              onSearchChange={updateSearch}
              search={search}
            />
          </QueryBoundary>
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}
