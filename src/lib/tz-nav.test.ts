import { describe, expect, it } from 'vitest';
import { NAV_GROUPS } from '@/lib/config';
import type { NavGroup } from '@/lib/types';
import { withTzNav } from '@/lib/tz-nav';

const menu = (groups: NavGroup[]) =>
  groups.find((group) => group.labelKey === 'nav.menu')?.items.map((item) => item.titleKey);

describe('withTzNav', () => {
  it('puts the main menu in TanzaniaUI order with Administration last', () => {
    expect(menu(NAV_GROUPS)).toEqual([
      'nav.requisitions',
      'nav.orders',
      'nav.buq',
      'nav.stock-management',
      'nav.cce',
      'nav.reports',
      'nav.administration',
    ]);
  });

  it('keeps unlisted sections in their own order, before Administration', () => {
    const groups: NavGroup[] = [
      {
        labelKey: 'nav.menu',
        items: [
          { titleKey: 'nav.administration', items: [] },
          { titleKey: 'nav.notifications', to: '#' },
          { titleKey: 'nav.orders', items: [] },
          { titleKey: 'nav.offline-events', to: '/offline-events' },
        ],
      },
    ];
    expect(menu(withTzNav(groups))).toEqual([
      'nav.orders',
      'nav.notifications',
      'nav.offline-events',
      'nav.administration',
    ]);
  });

  it('leaves other groups alone', () => {
    const home: NavGroup = { items: [{ titleKey: 'home.title', to: '/home' }] };
    expect(withTzNav([home])).toEqual([home]);
  });
});
