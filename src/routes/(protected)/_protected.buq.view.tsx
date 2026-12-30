import { createFileRoute } from '@tanstack/react-router';
import { FileSearchIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FacilitySearchPickerSkeleton } from '@/components/pickers/facility-search-picker';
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
import { buqPeriodsOptions } from '@/features/buq/api/queries';
import { ViewForms } from '@/features/buq/components/view-forms';
import { type ViewSearch, viewSearchSchema } from '@/features/buq/lib/search';
import { viewScope } from '@/features/buq/lib/view-access';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { RIGHTS } from '@/lib/rights';

const NO_DIALOGS = {};

export const Route = createFileRoute('/(protected)/_protected/buq/view')({
  staticData: {
    rights: [
      RIGHTS.prepareBuq,
      RIGHTS.createForecasting,
      RIGHTS.authorizeForecasting,
      RIGHTS.editBuqAnyStatus,
    ],
  },
  preload: false,
  validateSearch: viewSearchSchema,
  loader: async ({ route, context: { queryClient } }) => {
    const permissions = await requireRouteRights(queryClient, route);
    queryClient.prefetchQuery(buqPeriodsOptions());
    return permissions;
  },
  pendingComponent: ViewPending,
  component: ViewPage,
});

function ViewHeader() {
  const { t } = useTranslation();
  return (
    <WorkspaceHeader>
      <WorkspaceHeading>
        <WorkspaceIcon>
          <FileSearchIcon />
        </WorkspaceIcon>
        <WorkspaceTitle>{t('buq.view.title')}</WorkspaceTitle>
        <WorkspaceDescription>{t('buq.view.description')}</WorkspaceDescription>
      </WorkspaceHeading>
    </WorkspaceHeader>
  );
}

function ViewPage() {
  const permissions = Route.useLoaderData();
  const search = Route.useSearch();
  const { updateSearch } = useSearchNavigation<ViewSearch>(NO_DIALOGS);
  const scope = useMemo(() => viewScope(permissions), [permissions]);
  return (
    <Workspace>
      <ViewHeader />
      <WorkspaceContent>
        <ViewForms
          onSearchChange={updateSearch}
          permissions={permissions}
          scope={scope}
          search={search}
        />
      </WorkspaceContent>
    </Workspace>
  );
}

function ViewPending() {
  const { t } = useTranslation();
  return (
    <Workspace>
      <ViewHeader />
      <WorkspaceContent>
        <FacilitySearchPickerSkeleton label={t('buq.view.facility')} />
      </WorkspaceContent>
    </Workspace>
  );
}
