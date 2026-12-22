import type { NavGroup } from '@/lib/types';

/** Tanzania main menu order; unlisted sections keep upstream order before Administration. */
const TZ_MENU_ORDER = [
  'nav.requisitions',
  'nav.orders',
  'nav.buq',
  'nav.stock-management',
  'nav.cce',
  'nav.reports',
] as const;

const LAST = 'nav.administration';

function rank(titleKey: string): number {
  if (titleKey === LAST) return Number.MAX_SAFE_INTEGER;
  const index = (TZ_MENU_ORDER as readonly string[]).indexOf(titleKey);
  return index === -1 ? TZ_MENU_ORDER.length : index;
}

/** The nav groups with the main menu sorted for Tanzania; other groups stay as they are. */
export function withTzNav(groups: NavGroup[]): NavGroup[] {
  return groups.map((group) =>
    group.labelKey === 'nav.menu'
      ? {
          ...group,
          items: group.items
            .map((item, position) => ({ item, position }))
            .sort(
              (a, b) => rank(a.item.titleKey) - rank(b.item.titleKey) || a.position - b.position,
            )
            .map(({ item }) => item),
        }
      : group,
  );
}
