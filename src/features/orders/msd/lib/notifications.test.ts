import { expect, it } from 'vitest';
import {
  notificationsSearchSchema,
  toNotificationsQuery,
} from '@/features/orders/msd/lib/notifications';

it("asks for the user's notifications, newest first, by facility name", () => {
  expect(toNotificationsQuery({}, 'user')).toEqual({
    userId: 'user',
    page: 0,
    size: 10,
    sort: ['notificationDate,desc', 'id,asc'],
  });
  const search = notificationsSearchSchema.parse({
    facilityName: ' tumbi ',
    sort: 'elmisOrderNumber',
    dir: 'asc',
    page: 2,
  });
  expect(toNotificationsQuery(search, 'user')).toMatchObject({
    facilityNameQuery: 'tumbi',
    page: 1,
    sort: ['elmisOrderNumber,asc', 'id,asc'],
  });
});
