const ANALYTICS_URL = 'https://elmis.moh.go.tz/analytics';

export const analyticsUrl = (userId: string) =>
  `${ANALYTICS_URL}?${new URLSearchParams({ userId })}`;

/** The analytics of one facility in one period, to check a form's quantities against. */
export const facilityAnalyticsUrl = (facilityId: string, periodId: string) =>
  `${ANALYTICS_URL}/Facility?${new URLSearchParams({ periodId, facilityId })}`;

/** The analytics site refuses to be shown inside pages of any other site. */
export const canEmbedAnalytics = (origin: string) => origin === new URL(ANALYTICS_URL).origin;
