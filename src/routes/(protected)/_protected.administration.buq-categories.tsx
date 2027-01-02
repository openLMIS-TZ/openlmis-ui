import { createFileRoute } from '@tanstack/react-router';
import { TagsIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/components/app-shell/list-error';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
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
import { buqCategoriesOptions } from '@/features/buq-categories/api/queries';
import {
  BuqCategoriesTable,
  BuqCategoriesTableSkeleton,
} from '@/features/buq-categories/components/buq-categories-table';
import {
  type BuqCategoriesSearch,
  buqCategoriesSearchSchema,
  toBuqCategoriesQuery,
} from '@/features/buq-categories/lib/search';
import { useCardLayout } from '@/hooks/use-card-view';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { RIGHTS } from '@/lib/rights';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

export const Route = createFileRoute('/(protected)/_protected/administration/buq-categories')({
  staticData: { rights: [RIGHTS.orderablesManage] },
  validateSearch: buqCategoriesSearchSchema,
  loaderDeps: ({ search }) => toBuqCategoriesQuery(search),
  loader: async ({ route, context: { queryClient }, deps }) => {
    await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(buqCategoriesOptions(deps));
  },
  pendingComponent: BuqCategoriesPending,
  component: BuqCategoriesPage,
});

function BuqCategoriesPage() {
  const { t } = useTranslation();
  const search = Route.useSearch();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  const { updateSearch } = useSearchNavigation<BuqCategoriesSearch>({});
  return (
    <Workspace width="narrow">
      <BuqCategoriesHeader />
      <WorkspaceContent>
        <div data-tour={TOUR_ANCHORS.buqCategories} ref={measure}>
          <QueryBoundary
            errorComponent={({ error, reset }) => (
              <ListError
                description={t('buq-categories.error-description')}
                error={error}
                reset={reset}
                title={t('buq-categories.error-title')}
              />
            )}
            pendingFallback={<BuqCategoriesTableSkeleton cards={cards} search={search} />}
            resetKey={JSON.stringify(toBuqCategoriesQuery(search))}
          >
            <BuqCategoriesTable cards={cards} onSearchChange={updateSearch} search={search} />
          </QueryBoundary>
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}

function BuqCategoriesHeader() {
  const { t } = useTranslation();
  return (
    <WorkspaceHeader>
      <WorkspaceHeading>
        <WorkspaceIcon>
          <TagsIcon />
        </WorkspaceIcon>
        <WorkspaceTitle>{t('nav.administration.buq-categories')}</WorkspaceTitle>
        <WorkspaceDescription>{t('buq-categories.description')}</WorkspaceDescription>
      </WorkspaceHeading>
    </WorkspaceHeader>
  );
}

function BuqCategoriesPending() {
  const search = Route.useSearch();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  return (
    <Workspace width="narrow">
      <BuqCategoriesHeader />
      <WorkspaceContent>
        <div ref={measure}>
          <BuqCategoriesTableSkeleton cards={cards} search={search} />
        </div>
      </WorkspaceContent>
    </Workspace>
  );
}
