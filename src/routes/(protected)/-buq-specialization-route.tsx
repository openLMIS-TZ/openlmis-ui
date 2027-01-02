import { type ErrorComponentProps, Link, useNavigate } from '@tanstack/react-router';
import { SearchXIcon } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ErrorFallback } from '@/components/app-shell/error-fallback';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Workspace, WorkspaceContent } from '@/components/workspace/workspace';
import type { SpecializationEditorSearch } from '@/features/buq-specializations/lib/search';
import type { Specialization } from '@/features/buq-specializations/lib/types';
import { isNotFound } from '@/lib/http';
import type { SearchChange } from '@/lib/table-search';

export function useSpecializationNavigation(
  from: '/administration/buq-specializations/$id' | '/administration/buq-specializations/new',
) {
  const { t } = useTranslation();
  const navigate = useNavigate({ from });
  const backToList = useCallback(
    () => navigate({ to: '/administration/buq-specializations' }),
    [navigate],
  );
  const onSaved = (saved: Specialization) => {
    toast.success(t('buq-specializations.form.saved-title'), {
      description: t('buq-specializations.form.saved', { name: saved.name }),
    });
    void backToList();
  };
  const onSearchChange = useCallback<SearchChange<SpecializationEditorSearch>>(
    (update, replace = false, options) => {
      void navigate({
        to: '.',
        search: (previous) => ({
          ...previous,
          ...(typeof update === 'function' ? update(previous) : update),
        }),
        replace,
        resetScroll: options?.resetScroll ?? false,
      });
    },
    [navigate],
  );
  return { backToList, onSaved, onSearchChange };
}

function BackToList() {
  const { t } = useTranslation();
  return (
    <Button
      nativeButton={false}
      render={<Link to="/administration/buq-specializations" />}
      variant="outline"
    >
      {t('buq-specializations.form.back')}
    </Button>
  );
}

export function SpecializationRouteError(props: ErrorComponentProps) {
  const { t } = useTranslation();
  if (!isNotFound(props.error))
    return (
      <ErrorFallback
        {...props}
        back={<BackToList />}
        description={t('buq-specializations.form.options-error-description')}
        title={t('buq-specializations.form.load-error-title')}
      />
    );
  return (
    <Workspace>
      <WorkspaceContent>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>{t('buq-specializations.form.not-found-title')}</EmptyTitle>
            <EmptyDescription>
              {t('buq-specializations.form.not-found-description')}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <BackToList />
          </EmptyContent>
        </Empty>
      </WorkspaceContent>
    </Workspace>
  );
}
