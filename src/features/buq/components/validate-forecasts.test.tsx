import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ValidateForecasts } from '@/features/buq/components/validate-forecasts';
import { renderPage } from '@/test-utils/render-page';

const URL = 'https://elmis.moh.go.tz/analytics?userId=u1';

it('shows the analytics in the page on the production site', async () => {
  renderPage(<ValidateForecasts origin="https://elmis.moh.go.tz" userId="u1" />);
  expect(await screen.findByTitle('buq.validate.title')).toHaveAttribute('src', URL);
  expect(screen.getByRole('link', { name: 'reports.dashboard.open-new-tab' })).toHaveAttribute(
    'href',
    URL,
  );
});

it('offers only the link on any other site', async () => {
  renderPage(<ValidateForecasts origin="http://localhost:9000" userId="u1" />);
  expect(
    await screen.findByRole('link', { name: 'reports.dashboard.open-new-tab' }),
  ).toHaveAttribute('href', URL);
  expect(screen.queryByTitle('buq.validate.title')).not.toBeInTheDocument();
});
