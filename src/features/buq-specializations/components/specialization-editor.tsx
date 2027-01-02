import { revalidateLogic, useStore } from '@tanstack/react-form';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2Icon, StethoscopeIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Block } from '@/components/app-shell/skeleton-block';
import { ErrorAlert, FieldSkeleton } from '@/components/display/dialog-parts';
import { DiscardChangesDialog } from '@/components/display/discard-changes-dialog';
import { useAppForm } from '@/components/form/form';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Workspace,
  WorkspaceContent,
  WorkspaceDescription,
  WorkspaceFooter,
  WorkspaceHeader,
  WorkspaceHeading,
  WorkspaceIcon,
  WorkspaceTitle,
} from '@/components/workspace/workspace';
import { saveSpecialization } from '@/features/buq-specializations/api/api';
import { specializationsKey } from '@/features/buq-specializations/api/queries';
import {
  type MemberKind,
  SpecializationMembers,
  SpecializationMembersSkeleton,
} from '@/features/buq-specializations/components/specialization-members';
import type { SpecializationEditorSearch } from '@/features/buq-specializations/lib/search';
import {
  type SpecializationFormValues,
  specializationFormSchema,
  takenField,
  toFormValues,
  toSpecializationBody,
} from '@/features/buq-specializations/lib/specialization-form';
import type { Specialization } from '@/features/buq-specializations/lib/types';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { reportApiError } from '@/lib/report-error';
import type { SearchChange } from '@/lib/table-search';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

const FORM_ID = 'buq-specialization-form';

function useSpecializationForm(
  initialValues: SpecializationFormValues,
  onSubmit: (values: SpecializationFormValues) => Promise<unknown>,
  onInvalid: () => void,
) {
  return useAppForm({
    defaultValues: initialValues,
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: specializationFormSchema },
    onSubmit: ({ value }) => onSubmit(value),
    onSubmitInvalid: onInvalid,
  });
}

export type SpecializationForm = ReturnType<typeof useSpecializationForm>;

export function SpecializationEditor({
  saved,
  search,
  onSearchChange,
  onCancel,
  onSaved,
}: {
  saved?: Specialization;
  search: SpecializationEditorSearch;
  onSearchChange: SearchChange<SpecializationEditorSearch>;
  onCancel: () => void;
  onSaved: (saved: Specialization) => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const page = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const [initialValues] = useState(() => toFormValues(saved));
  const focusInvalid = () =>
    requestAnimationFrame(() =>
      page.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    );
  const save = useSessionMutation({
    mutationFn: (values: SpecializationFormValues) =>
      saveSpecialization(toSpecializationBody(values, saved)),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: specializationsKey });
      leaving.current = true;
      onSaved(result);
    },
    onError: (error) => {
      const taken = takenField(error);
      if (!taken) {
        reportApiError(error);
        return;
      }
      form.setFieldMeta(taken.field, (meta) => ({
        ...meta,
        errorMap: { ...meta.errorMap, onServer: taken.key },
      }));
      focusInvalid();
    },
  });
  const form = useSpecializationForm(
    initialValues,
    (values) => save.mutateAsync(values).catch(() => undefined),
    focusInvalid,
  );
  const clearTaken = (field: 'code' | 'name') => {
    if (!form.getFieldMeta(field)?.errorMap.onServer) return;
    form.setFieldMeta(field, (meta) => ({
      ...meta,
      errorMap: { ...meta.errorMap, onServer: undefined },
    }));
  };
  const tab: MemberKind = search.tab ?? 'products';
  return (
    <>
      <Workspace width="narrow">
        <EditorHeader title={saved ? saved.name : t('buq-specializations.form.add-title')} />
        <WorkspaceContent>
          <div className="flex flex-col gap-6" inert={save.isPending} ref={page}>
            {save.isError && !takenField(save.error) && (
              <ErrorAlert
                description={apiErrorText(save.error, 'error.description', t, { write: true })}
                title={t('buq-specializations.form.save-error-title')}
              />
            )}
            <form
              id={FORM_ID}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void form.handleSubmit();
              }}
            >
              <FieldGroup>
                <div
                  className="grid gap-x-6 gap-y-5 @3xl/main:grid-cols-2"
                  data-tour={TOUR_ANCHORS.editorFields}
                >
                  {(['code', 'name'] as const).map((name) => (
                    <form.AppField
                      key={name}
                      listeners={{ onChange: () => clearTaken(name) }}
                      name={name}
                    >
                      {(field) => (
                        <field.TextField
                          autoComplete="off"
                          dir={name === 'code' ? 'ltr' : 'auto'}
                          label={t(`buq-specializations.${name}`)}
                          required
                        />
                      )}
                    </form.AppField>
                  ))}
                </div>
                <form.AppField name="description">
                  {(field) => (
                    <field.TextareaField label={t('buq-specializations.description-column')} />
                  )}
                </form.AppField>
              </FieldGroup>
            </form>
            <Tabs
              onValueChange={(value) =>
                onSearchChange(
                  {
                    tab: value === 'facilities' ? 'facilities' : undefined,
                    q: undefined,
                    page: undefined,
                  },
                  false,
                  { resetScroll: false },
                )
              }
              spacing="page"
              value={tab}
            >
              <EditorTabs />
              <TabsContent value={tab}>
                <SpecializationMembers
                  form={form}
                  key={tab}
                  kind={tab}
                  onSearchChange={onSearchChange}
                  search={search}
                />
              </TabsContent>
            </Tabs>
          </div>
          <EditorDiscardGuard
            allowLeave={() => leaving.current}
            form={form}
            pending={save.isPending}
          />
        </WorkspaceContent>
      </Workspace>
      <WorkspaceFooter width="narrow">
        <Button disabled={save.isPending} onClick={onCancel} size="lg" variant="outline">
          {t('dialog.cancel')}
        </Button>
        <Button
          data-tour={TOUR_ANCHORS.editorActions}
          disabled={save.isPending}
          form={FORM_ID}
          size="lg"
          type="submit"
        >
          {save.isPending && <Loader2Icon className="animate-spin" data-icon="inline-start" />}
          {t('buq-specializations.form.save')}
        </Button>
      </WorkspaceFooter>
    </>
  );
}

function EditorDiscardGuard({
  form,
  pending,
  allowLeave,
}: {
  form: SpecializationForm;
  pending: boolean;
  allowLeave: () => boolean;
}) {
  const { t } = useTranslation();
  const changed = useStore(form.store, (state) => !state.isDefaultValue);
  const guard = useDiscardGuard(changed, { pending, allowLeave });
  return (
    <DiscardChangesDialog
      description={t('buq-specializations.form.discard-description')}
      {...guard.dialog}
    />
  );
}

function EditorHeader({ title }: { title?: string }) {
  const { t } = useTranslation();
  return (
    <WorkspaceHeader>
      <WorkspaceHeading>
        <WorkspaceIcon>
          <StethoscopeIcon />
        </WorkspaceIcon>
        <WorkspaceTitle>{title ?? <Block className="h-5 w-64 max-w-full" />}</WorkspaceTitle>
        <WorkspaceDescription>{t('buq-specializations.form.description')}</WorkspaceDescription>
      </WorkspaceHeading>
    </WorkspaceHeader>
  );
}

function EditorTabs() {
  const { t } = useTranslation();
  return (
    <TabsList
      aria-label={t('buq-specializations.form.tabs-label')}
      data-tour={TOUR_ANCHORS.editorTabs}
      size="lg"
    >
      <TabsTrigger value="products">{t('buq-specializations.form.products')}</TabsTrigger>
      <TabsTrigger value="facilities">{t('buq-specializations.form.facilities')}</TabsTrigger>
    </TabsList>
  );
}

export function SpecializationEditorSkeleton({
  title,
  search,
}: {
  title?: string;
  search: SpecializationEditorSearch;
}) {
  const { t } = useTranslation();
  const tab: MemberKind = search.tab ?? 'products';
  return (
    <>
      <Workspace width="narrow">
        <EditorHeader title={title} />
        <WorkspaceContent>
          <div className="flex flex-col gap-6">
            <FieldGroup>
              <div className="grid gap-x-6 gap-y-5 @3xl/main:grid-cols-2">
                <FieldSkeleton label={t('buq-specializations.code')} required />
                <FieldSkeleton label={t('buq-specializations.name')} required />
              </div>
              <FieldSkeleton
                control="textarea"
                label={t('buq-specializations.description-column')}
              />
            </FieldGroup>
            <Tabs spacing="page" value={tab}>
              <EditorTabs />
              <TabsContent value={tab}>
                <SpecializationMembersSkeleton kind={tab} search={search} />
              </TabsContent>
            </Tabs>
          </div>
        </WorkspaceContent>
      </Workspace>
      <WorkspaceFooter width="narrow">
        <Button disabled size="lg" variant="outline">
          {t('dialog.cancel')}
        </Button>
        <Button disabled size="lg">
          {t('buq-specializations.form.save')}
        </Button>
      </WorkspaceFooter>
    </>
  );
}
