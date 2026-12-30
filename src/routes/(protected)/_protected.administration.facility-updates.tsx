import { createFileRoute } from '@tanstack/react-router';
import { BuildingIcon } from 'lucide-react';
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
import { RIGHTS } from '@/features/auth/lib/rights';
import { facilityUpdatesOptions } from '@/features/facilities/api/facility-updates';
import {
  FacilityUpdatesSkeleton,
  FacilityUpdatesTable,
} from '@/features/facilities/components/facility-updates-table';
import {
  DEFAULT_UPDATES_SORT,
  isUpdateSortField,
  toUpdatesQuery,
  UPDATE_COLUMNS,
  UPDATE_HIDEABLE_COLUMNS,
  type UpdatesSearch,
  updatesSearchSchema,
} from '@/features/facilities/lib/facility-updates';
import { useCardView } from '@/hooks/use-card-view';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { searchSort } from '@/lib/table-search';

const NO_DIALOGS = {};
const usePageCardView = () =>
  useCardView(UPDATE_HIDEABLE_COLUMNS, 'facility-updates.column-visibility');

export const Route = createFileRoute('/(protected)/_protected/administration/facility-updates')({
  staticData: { rights: [RIGHTS.facilitiesManage] },
  validateSearch: updatesSearchSchema,
  loaderDeps: ({ search }) => ({ search }),
  loader: async ({ route, context: { queryClient }, deps: { search } }) => {
    await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(facilityUpdatesOptions(toUpdatesQuery(search)));
  },
  pendingComponent: UpdatesPending,
  component: UpdatesPage,
});

function UpdatesHeader() {
  const { t } = useTranslation();
  return (
    <WorkspaceHeader>
      <WorkspaceHeading>
        <WorkspaceIcon>
          <BuildingIcon />
        </WorkspaceIcon>
        <WorkspaceTitle>{t('facility-updates.title')}</WorkspaceTitle>
        <WorkspaceDescription>{t('facility-updates.description')}</WorkspaceDescription>
      </WorkspaceHeading>
    </WorkspaceHeader>
  );
}

function UpdatesPending() {
  const { measure, cards, columnView } = usePageCardView();
  return (
    <Workspace>
      <UpdatesHeader />
      <WorkspaceContent>
        <div ref={measure}>
          <FacilityUpdatesSkeleton
            cards={cards}
            columnVisibility={columnView.visibility}
            search={{}}
          />
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}

function UpdatesPage() {
  const { t } = useTranslation();
  const search = Route.useSearch();
  const { measure, cards, columnView, layout } = usePageCardView();
  const { updateSearch } = useSearchNavigation<UpdatesSearch>(NO_DIALOGS);
  return (
    <Workspace>
      <UpdatesHeader />
      <WorkspaceContent>
        <div className="flex flex-col gap-4 @4xl/main:gap-6" ref={measure}>
          <DataTableToolbar>
            <div className="@2xl/main:ms-auto">
              <DataTableViewOptions
                size="lg"
                columns={UPDATE_HIDEABLE_COLUMNS.map(({ id, labelKey }) => ({
                  id,
                  label: t(labelKey),
                }))}
                layout={layout}
                {...columnView}
                sort={{
                  columns: UPDATE_COLUMNS.filter(({ id }) => isUpdateSortField(id)).map(
                    ({ id, labelKey }) => ({ id, label: t(labelKey) }),
                  ),
                  ...searchSort(search, DEFAULT_UPDATES_SORT, updateSearch),
                }}
              />
            </div>
          </DataTableToolbar>
          <QueryBoundary
            errorComponent={(props) => (
              <ListError
                {...props}
                description={t('error.description')}
                title={t('facility-updates.error-title')}
              />
            )}
            pendingFallback={
              <FacilityUpdatesSkeleton
                cards={cards}
                columnVisibility={columnView.visibility}
                search={search}
              />
            }
            resetKey={JSON.stringify(search)}
          >
            <FacilityUpdatesTable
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
