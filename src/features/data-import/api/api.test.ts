import type { AxiosAdapter } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { importData } from '@/features/data-import/api/api';
import { client } from '@/integrations/axios';

const originalAdapter = client.defaults.adapter;

afterEach(() => {
  client.defaults.adapter = originalAdapter;
});

const respond = (data: unknown) =>
  vi.fn<AxiosAdapter>(async (config) => ({
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  }));

it('posts only the archive, renamed to a lowercase .zip, with no type', async () => {
  const adapter = respond({ results: [] });
  client.defaults.adapter = adapter;

  await importData({ file: new File(['zip'], 'Users.ZIP'), type: 'User' });

  expect(adapter).toHaveBeenCalledOnce();
  const config = adapter.mock.calls[0][0];
  expect(config.method).toBe('post');
  expect(config.url).toBe('/importData');
  expect(config.params).toBeUndefined();
  expect(config.timeout).toBe(300_000);
  const body = config.data as FormData;
  expect([...body.keys()]).toEqual(['file']);
  expect((body.get('file') as File).name).toBe('Users.zip');
});

it('rejects a successful response that is not an import result', async () => {
  client.defaults.adapter = respond('<html>proxy login</html>');
  await expect(importData({ file: new File(['zip'], 'data.zip'), type: 'User' })).rejects.toThrow();
});

it('keeps the readable row errors when the server sends an empty one', async () => {
  client.defaults.adapter = respond({
    results: [
      {
        fileName: 'roleAssignment.csv',
        totalEntriesCount: 1,
        successfulEntriesCount: 0,
        failedEntriesCount: 1,
        errors: [
          { username: 'jdoe', errors: ['referenceData.error.user.import.role.notFound', null] },
        ],
      },
    ],
  });
  const [result] = await importData({ file: new File(['zip'], 'data.zip'), type: 'User' });
  expect(result?.errors?.[0]?.errors).toEqual(['referenceData.error.user.import.role.notFound']);
});

it('posts a BUQ archive to its own endpoint and reads the row counts', async () => {
  const adapter = respond({ 'buq_orderables.csv': 3, 'buq_orderable_categories.csv': 0 });
  client.defaults.adapter = adapter;
  const results = await importData({ file: new File(['zip'], 'buq.zip'), type: 'BUQ Product' });
  expect(adapter.mock.calls[0][0].url).toBe('/importTzData');
  expect(results).toEqual([
    {
      fileName: 'buq_orderables.csv',
      totalEntriesCount: 3,
      successfulEntriesCount: 3,
      failedEntriesCount: 0,
    },
    {
      fileName: 'buq_orderable_categories.csv',
      totalEntriesCount: 0,
      successfulEntriesCount: 0,
      failedEntriesCount: 0,
    },
  ]);
});
