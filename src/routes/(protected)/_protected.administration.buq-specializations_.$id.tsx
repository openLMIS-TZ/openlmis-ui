import { createFileRoute } from '@tanstack/react-router';
import { requireRouteRights } from '@/features/auth/lib/access';
import { specializationOptions } from '@/features/buq-specializations/api/queries';
import {
  SpecializationEditor,
  SpecializationEditorSkeleton,
} from '@/features/buq-specializations/components/specialization-editor';
import { specializationEditorSearchSchema } from '@/features/buq-specializations/lib/search';
import { RIGHTS } from '@/lib/rights';
import {
  SpecializationRouteError,
  useSpecializationNavigation,
} from '@/routes/(protected)/-buq-specialization-route';

export const Route = createFileRoute(
  '/(protected)/_protected/administration/buq-specializations_/$id',
)({
  staticData: { rights: [RIGHTS.manageBuq], crumbKey: 'buq-specializations.form.edit-title' },
  validateSearch: specializationEditorSearchSchema,
  preload: false,
  loader: async ({ route, context: { queryClient }, params, cause }) => {
    await requireRouteRights(queryClient, route);
    const detail = specializationOptions(params.id);
    const saved = await (cause === 'stay'
      ? queryClient.ensureQueryData(detail)
      : queryClient.fetchQuery({ ...detail, staleTime: 0 }));
    return { saved, readAt: queryClient.getQueryState(detail.queryKey)?.dataUpdatedAt };
  },
  pendingComponent: EditSpecializationPending,
  errorComponent: SpecializationRouteError,
  component: EditSpecializationPage,
});

function EditSpecializationPage() {
  const { id } = Route.useParams();
  const search = Route.useSearch();
  const { saved, readAt } = Route.useLoaderData();
  const { backToList, onSaved, onSearchChange } = useSpecializationNavigation(Route.fullPath);
  return (
    <SpecializationEditor
      key={`${id}:${readAt}`}
      onCancel={backToList}
      onSaved={onSaved}
      onSearchChange={onSearchChange}
      saved={saved}
      search={search}
    />
  );
}

function EditSpecializationPending() {
  return <SpecializationEditorSkeleton search={Route.useSearch()} />;
}
