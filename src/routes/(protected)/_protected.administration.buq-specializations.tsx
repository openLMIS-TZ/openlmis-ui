import { createFileRoute, Link } from '@tanstack/react-router';
import { PlusIcon, StethoscopeIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/components/app-shell/list-error';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import { DataTableToolbar } from '@/components/data-table/data-table';
import { Button } from '@/components/ui/button';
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
import { specializationsOptions } from '@/features/buq-specializations/api/queries';
import {
  SpecializationsTable,
  SpecializationsTableSkeleton,
} from '@/features/buq-specializations/components/specializations-table';
import {
  type SpecializationsSearch,
  specializationsSearchSchema,
  toSpecializationsQuery,
} from '@/features/buq-specializations/lib/search';
import { useCardLayout } from '@/hooks/use-card-view';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { RIGHTS } from '@/lib/rights';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

export const Route = createFileRoute('/(protected)/_protected/administration/buq-specializations')({
  staticData: { rights: [RIGHTS.manageBuq] },
  validateSearch: specializationsSearchSchema,
  loaderDeps: ({ search }) => toSpecializationsQuery(search),
  loader: async ({ route, context: { queryClient }, deps }) => {
    await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(specializationsOptions(deps));
  },
  pendingComponent: SpecializationsPending,
  component: SpecializationsPage,
});

function SpecializationsPage() {
  const { t } = useTranslation();
  const search = Route.useSearch();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  const { updateSearch } = useSearchNavigation<SpecializationsSearch>({});
  return (
    <Workspace>
      <SpecializationsHeader />
      <WorkspaceContent>
        <div className="flex flex-col gap-4 lg:gap-6" ref={measure}>
          <DataTableToolbar>
            <div className="w-full @2xl/main:ms-auto @2xl/main:w-auto">
              <Button
                data-tour={TOUR_ANCHORS.listCreate}
                nativeButton={false}
                render={<Link to="/administration/buq-specializations/new" />}
                size="lg"
                width="full"
              >
                <PlusIcon data-icon="inline-start" />
                {t('buq-specializations.add')}
              </Button>
            </div>
          </DataTableToolbar>
          <QueryBoundary
            errorComponent={({ error, reset }) => (
              <ListError
                description={t('buq-specializations.error-description')}
                error={error}
                reset={reset}
                title={t('buq-specializations.error-title')}
              />
            )}
            pendingFallback={<SpecializationsTableSkeleton cards={cards} search={search} />}
            resetKey={JSON.stringify(toSpecializationsQuery(search))}
          >
            <SpecializationsTable cards={cards} onSearchChange={updateSearch} search={search} />
          </QueryBoundary>
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}

function SpecializationsHeader() {
  const { t } = useTranslation();
  return (
    <WorkspaceHeader>
      <WorkspaceHeading>
        <WorkspaceIcon>
          <StethoscopeIcon />
        </WorkspaceIcon>
        <WorkspaceTitle>{t('nav.administration.buq-specializations')}</WorkspaceTitle>
        <WorkspaceDescription>{t('buq-specializations.description')}</WorkspaceDescription>
      </WorkspaceHeading>
    </WorkspaceHeader>
  );
}

function SpecializationsPending() {
  const search = Route.useSearch();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  return (
    <Workspace>
      <SpecializationsHeader />
      <WorkspaceContent>
        <div ref={measure}>
          <SpecializationsTableSkeleton cards={cards} search={search} />
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}
