import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { requireRouteRights } from '@/features/auth/lib/access';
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
  '/(protected)/_protected/administration/buq-specializations_/new',
)({
  staticData: { rights: [RIGHTS.manageBuq], crumbKey: 'buq-specializations.form.add-title' },
  validateSearch: specializationEditorSearchSchema,
  loader: ({ route, context: { queryClient } }) => requireRouteRights(queryClient, route),
  pendingComponent: AddSpecializationPending,
  errorComponent: SpecializationRouteError,
  component: AddSpecializationPage,
});

function AddSpecializationPage() {
  const search = Route.useSearch();
  const { backToList, onSaved, onSearchChange } = useSpecializationNavigation(Route.fullPath);
  return (
    <SpecializationEditor
      onCancel={backToList}
      onSaved={onSaved}
      onSearchChange={onSearchChange}
      search={search}
    />
  );
}

function AddSpecializationPending() {
  const { t } = useTranslation();
  const search = Route.useSearch();
  return (
    <SpecializationEditorSkeleton search={search} title={t('buq-specializations.form.add-title')} />
  );
}
