import { expect, it } from 'vitest';
import {
  analyticsUrl,
  canEmbedAnalytics,
  facilityAnalyticsUrl,
} from '@/features/buq/lib/analytics';

it('opens the same analytics pages as the old UI', () => {
  expect(analyticsUrl('u1')).toBe('https://elmis.moh.go.tz/analytics?userId=u1');
  expect(facilityAnalyticsUrl('f1', 'p1')).toBe(
    'https://elmis.moh.go.tz/analytics/Facility?periodId=p1&facilityId=f1',
  );
});

it('embeds the analytics only on their own site', () => {
  expect(canEmbedAnalytics('https://elmis.moh.go.tz')).toBe(true);
  expect(canEmbedAnalytics('http://localhost:9000')).toBe(false);
});
