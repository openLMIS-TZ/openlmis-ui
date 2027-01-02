import { ChartColumnIcon, ExternalLinkIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { analyticsUrl, canEmbedAnalytics } from '@/features/buq/lib/analytics';

export function ValidateForecasts({
  userId,
  origin = window.location.origin,
}: {
  userId: string;
  origin?: string;
}) {
  const { t } = useTranslation();
  const url = analyticsUrl(userId);
  const openLink = (
    <Button
      nativeButton={false}
      render={<a href={url} rel="noopener noreferrer" target="_blank" />}
      role="link"
      variant="outline"
    >
      <ExternalLinkIcon data-icon="inline-start" />
      {t('reports.dashboard.open-new-tab')}
    </Button>
  );
  if (!canEmbedAnalytics(origin)) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ChartColumnIcon />
          </EmptyMedia>
          <EmptyTitle>{t('buq.validate.elsewhere')}</EmptyTitle>
          <EmptyDescription>{t('buq.validate.elsewhere-description')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>{openLink}</EmptyContent>
      </Empty>
    );
  }
  return (
    <div className="flex min-h-128 flex-1 flex-col gap-3">
      <div className="flex justify-end">{openLink}</div>
      <iframe
        allow="fullscreen"
        className="w-full flex-1 rounded-lg border"
        src={url}
        title={t('buq.validate.title')}
      />
    </div>
  );
}
