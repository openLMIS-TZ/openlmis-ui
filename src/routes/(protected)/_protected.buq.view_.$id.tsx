import { createFileRoute, type ErrorComponentProps, notFound } from '@tanstack/react-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { requireRouteRights } from '@/features/auth/lib/access';
import { ForecastEditor } from '@/features/buq/components/forecast-editor';
import {
  ForecastBoundary,
  ForecastError,
  ForecastHeader,
  ForecastNotFound,
  ForecastPending,
  useListSearch,
} from '@/features/buq/components/forecast-page';
import type { ForecastMode } from '@/features/buq/lib/forecast-actions';
import {
  FORECAST_DIALOGS,
  type ForecastSearch,
  forecastSearchSchema,
} from '@/features/buq/lib/search';
import { useSearchNavigation } from '@/hooks/use-search-navigation';
import { RIGHTS } from '@/lib/rights';
import { loadViewedForecast, useBuqPermissions } from '@/routes/-buq-access';

export const Route = createFileRoute('/(protected)/_protected/buq/view_/$id')({
  staticData: {
    rights: [
      RIGHTS.prepareBuq,
      RIGHTS.createForecasting,
      RIGHTS.authorizeForecasting,
      RIGHTS.editBuqAnyStatus,
    ],
    crumbKey: 'buq.view.crumb',
  },
  preload: false,
  shouldReload: ({ cause }) => cause === 'enter',
  validateSearch: forecastSearchSchema,
  loader: async ({ route, context: { queryClient }, params, cause }) => {
    if (!z.guid().safeParse(params.id).success) throw notFound();
    const permissions = await requireRouteRights(queryClient, route);
    return loadViewedForecast(queryClient, permissions, params.id, cause);
  },
  pendingComponent: ViewPending,
  errorComponent: ViewError,
  notFoundComponent: ViewNotFound,
  component: ViewForecastPage,
});

function ViewHeader() {
  const { t } = useTranslation();
  return <ForecastHeader description={t('buq.view.form-description')} />;
}

function ViewForecastPage() {
  const { facilityId, rights, skipAuthorization } = Route.useLoaderData();
  const { id } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const listSearch = useListSearch();
  const permissions = useBuqPermissions();
  const { updateSearch, openDialog, closeDialog } =
    useSearchNavigation<ForecastSearch>(FORECAST_DIALOGS);
  const mode = useMemo<ForecastMode>(
    () => ({ kind: 'create', rights, skipAuthorization }),
    [rights, skipAuthorization],
  );
  return (
    <ForecastBoundary header={<ViewHeader />} id={id}>
      <ForecastEditor
        forecastId={id}
        header={<ViewHeader />}
        mode={mode}
        onCloseDialog={closeDialog}
        onDone={() =>
          void navigate({ to: '/buq/view', search: { facility: facilityId, ...listSearch } })
        }
        onOpenDialog={(dialog) => openDialog({ dialog })}
        onSearchChange={updateSearch}
        permissions={permissions}
        search={search}
      />
    </ForecastBoundary>
  );
}

function ViewPending() {
  return <ForecastPending header={<ViewHeader />} />;
}

function ViewNotFound() {
  const { t } = useTranslation();
  return (
    <ForecastNotFound
      description={t('buq.view.not-found-description')}
      header={<ViewHeader />}
      list="/buq/view"
    />
  );
}

function ViewError(props: ErrorComponentProps) {
  return <ForecastError {...props} list="/buq/view" />;
}
