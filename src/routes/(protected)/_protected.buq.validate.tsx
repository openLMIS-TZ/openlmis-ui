import { createFileRoute } from '@tanstack/react-router';
import { ChartColumnIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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
import { ValidateForecasts } from '@/features/buq/components/validate-forecasts';
import { RIGHTS } from '@/lib/rights';
import { getSessionUserId, SessionEndedError } from '@/lib/session-scope';

export const Route = createFileRoute('/(protected)/_protected/buq/validate')({
  staticData: {
    rights: [
      RIGHTS.prepareBuq,
      RIGHTS.createForecasting,
      RIGHTS.authorizeForecasting,
      RIGHTS.approveBuq,
      RIGHTS.mohApproval,
      RIGHTS.poralgApproval,
    ],
  },
  loader: async ({ route, context: { queryClient } }) => {
    await requireRouteRights(queryClient, route);
    const userId = getSessionUserId();
    if (!userId) throw new SessionEndedError();
    return { userId };
  },
  component: ValidatePage,
});

function ValidatePage() {
  const { t } = useTranslation();
  const { userId } = Route.useLoaderData();
  return (
    <Workspace>
      <WorkspaceHeader>
        <WorkspaceHeading>
          <WorkspaceIcon>
            <ChartColumnIcon />
          </WorkspaceIcon>
          <WorkspaceTitle>{t('buq.validate.title')}</WorkspaceTitle>
          <WorkspaceDescription>{t('buq.validate.description')}</WorkspaceDescription>
        </WorkspaceHeading>
      </WorkspaceHeader>
      <WorkspaceContent>
        <ValidateForecasts userId={userId} />
      </WorkspaceContent>
    </Workspace>
  );
}
