import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { fetchBuqCategories } from '@/features/buq-categories/api/api';
import { BuqCategoriesTable } from '@/features/buq-categories/components/buq-categories-table';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/buq-categories/api/api', () => ({ fetchBuqCategories: vi.fn() }));

const page = (content: { id: string; code: string; name: string }[]) => ({
  content,
  totalElements: content.length,
  totalPages: 1,
  number: 0,
  size: 10,
});

it('lists the categories by code and name', async () => {
  vi.mocked(fetchBuqCategories).mockResolvedValue(
    page([{ id: 'c1', code: 'PHARM', name: 'Pharmaceuticals' }]),
  );
  renderPage(<BuqCategoriesTable cards={false} onSearchChange={vi.fn()} search={{}} />);
  expect(await screen.findByText('PHARM')).toBeInTheDocument();
  expect(screen.getByText('Pharmaceuticals')).toBeInTheDocument();
  expect(fetchBuqCategories).toHaveBeenCalledWith({ page: 0, size: 10 });
});

it('points to the import when there are none', async () => {
  vi.mocked(fetchBuqCategories).mockResolvedValue(page([]));
  renderPage(<BuqCategoriesTable cards={false} onSearchChange={vi.fn()} search={{}} />);
  expect(await screen.findByText('buq-categories.empty-title')).toBeInTheDocument();
});
