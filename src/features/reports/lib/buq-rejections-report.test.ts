import { expect, it } from 'vitest';
import { buqRejectionsReport } from '@/features/reports/lib/buq-rejections-report';

it('joins the BUQ category when the server has one', () => {
  const category = { id: 'server', name: 'BUQ' };
  expect(buqRejectionsReport('Report', [category]).category).toBe(category);
  expect(buqRejectionsReport('Report').category).toEqual({ id: 'buq', name: 'BUQ' });
});
