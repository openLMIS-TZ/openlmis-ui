import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { FileXIcon } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/components/app-shell/list-error';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import { DataTableToolbar } from '@/components/data-table/data-table';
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
import { rejectionSummaryOptions, rejectionsOptions } from '@/features/buq-rejections/api/queries';
import { OverdueDaysContext } from '@/features/buq-rejections/components/corrective-action';
import { ExportButton } from '@/features/buq-rejections/components/export-button';
import { HistoryDialog } from '@/features/buq-rejections/components/history-dialog';
import { RejectionsFilters } from '@/features/buq-rejections/components/rejections-filters';
import {
  RejectionsSummary,
  RejectionsSummarySkeleton,
} from '@/features/buq-rejections/components/rejections-summary';
import {
  RejectionsTable,
  RejectionsTableSkeleton,
} from '@/features/buq-rejections/components/rejections-table';
import {
  DEFAULT_REJECTIONS_SORT,
  isRejectionSortField,
  REJECTION_COLUMNS,
  REJECTION_HIDEABLE_COLUMNS,
  REJECTIONS_DIALOGS,
  type RejectionsSearch,
  rejectionsSearchSchema,
  toRejectionFilters,
  toRejectionsQuery,
} from '@/features/buq-rejections/lib/search';
import type { BuqRejectionItem } from '@/features/buq-rejections/lib/types';
import { deploymentTimeZoneOptions } from '@/features/reference-data/api/queries';
import { useCardView } from '@/hooks/use-card-view';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { RIGHTS } from '@/lib/rights';
import { searchSort } from '@/lib/table-search';

const usePageCardView = () =>
  useCardView(REJECTION_HIDEABLE_COLUMNS, 'buq-rejections.column-visibility');

export const Route = createFileRoute('/(protected)/_protected/reports_/buq-rejections')({
  staticData: {
    crumbKey: 'buq-rejections.title',
    rights: [
      RIGHTS.approveBuq,
      RIGHTS.createForecasting,
      RIGHTS.authorizeForecasting,
      RIGHTS.mohApproval,
      RIGHTS.poralgApproval,
      RIGHTS.manageBuq,
    ],
  },
  validateSearch: rejectionsSearchSchema,
  loaderDeps: ({ search: { history: _history, rejection: _rejection, ...search } }) => ({ search }),
  loader: async ({ route, context: { queryClient }, deps: { search } }) => {
    await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(deploymentTimeZoneOptions());
    queryClient.prefetchQuery(rejectionsOptions(toRejectionsQuery(search)));
    queryClient.prefetchQuery(rejectionSummaryOptions(toRejectionFilters(search)));
  },
  pendingComponent: RejectionsPending,
  component: RejectionsPage,
});

function RejectionsHeader() {
  const { t } = useTranslation();
  return (
    <WorkspaceHeader>
      <WorkspaceHeading>
        <WorkspaceIcon>
          <FileXIcon />
        </WorkspaceIcon>
        <WorkspaceTitle>{t('buq-rejections.title')}</WorkspaceTitle>
        <WorkspaceDescription>{t('buq-rejections.description')}</WorkspaceDescription>
      </WorkspaceHeading>
    </WorkspaceHeader>
  );
}

function RejectionsPending() {
  const { measure, cards, columnView } = usePageCardView();
  return (
    <Workspace>
      <RejectionsHeader />
      <WorkspaceContent>
        <div className="flex flex-col gap-4 @4xl/main:gap-6" ref={measure}>
          <RejectionsSummarySkeleton />
          <RejectionsTableSkeleton
            cards={cards}
            columnVisibility={columnView.visibility}
            search={{}}
          />
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}

function RejectionsPage() {
  const { t } = useTranslation();
  const { history, rejection, ...search } = Route.useSearch();
  const { measure, cards, columnView, layout } = usePageCardView();
  const { updateSearch, openDialog, closeDialog } =
    useSearchNavigation<RejectionsSearch>(REJECTIONS_DIALOGS);
  const summary = useQuery(rejectionSummaryOptions(toRejectionFilters(search)));
  const openHistory = useCallback(
    (item: BuqRejectionItem) =>
      void openDialog({ history: item.bottomUpQuantificationId, rejection: item.rejectionId }),
    [openDialog],
  );
  return (
    <OverdueDaysContext value={summary.data?.overdueDays}>
      <Workspace>
        <RejectionsHeader />
        <WorkspaceContent>
          <div className="flex flex-col gap-4 @4xl/main:gap-6" ref={measure}>
            <QueryBoundary
              errorComponent={() => null}
              pendingFallback={<RejectionsSummarySkeleton />}
              resetKey={JSON.stringify(toRejectionFilters(search))}
            >
              <RejectionsSummary search={search} />
            </QueryBoundary>
            <DataTableToolbar>
              <div className="flex-1 @2xl/main:flex-none">
                <RejectionsFilters onSearchChange={updateSearch} search={search} />
              </div>
              <div className="flex-1 @2xl/main:ms-auto @2xl/main:flex-none">
                <ExportButton search={search} />
              </div>
              <div className="flex-1 @2xl/main:flex-none">
                <DataTableViewOptions
                  columns={REJECTION_HIDEABLE_COLUMNS.map(({ id, labelKey }) => ({
                    id,
                    label: t(labelKey),
                  }))}
                  layout={layout}
                  size="lg"
                  {...columnView}
                  sort={{
                    columns: REJECTION_COLUMNS.filter(({ id }) => isRejectionSortField(id)).map(
                      ({ id, labelKey }) => ({ id, label: t(labelKey) }),
                    ),
                    ...searchSort(search, DEFAULT_REJECTIONS_SORT, updateSearch),
                  }}
                />
              </div>
            </DataTableToolbar>
            <QueryBoundary
              errorComponent={(props) => (
                <ListError
                  {...props}
                  description={t('error.description')}
                  title={t('buq-rejections.error-title')}
                />
              )}
              pendingFallback={
                <RejectionsTableSkeleton
                  cards={cards}
                  columnVisibility={columnView.visibility}
                  search={search}
                />
              }
              resetKey={JSON.stringify(search)}
            >
              <RejectionsTable
                cards={cards}
                columnVisibility={columnView.visibility}
                onHistory={openHistory}
                onSearchChange={updateSearch}
                search={search}
              />
            </QueryBoundary>
          </div>
        </WorkspaceContent>
        <HistoryDialog buqId={history} onClose={closeDialog} rejectionId={rejection} />
      </Workspace>
    </OverdueDaysContext>
  );
}
