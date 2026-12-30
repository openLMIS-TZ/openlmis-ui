import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ParseKeys } from 'i18next';
import { Fragment, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import type { ZoneLevel } from '@/features/buq/lib/national-zones';
import type { NationalSearch } from '@/features/buq/lib/search';
import { geographicZonesOptions } from '@/features/reference-data/api/queries';

export const LEVEL_LABEL: Record<ZoneLevel, ParseKeys> = {
  regions: 'buq.approve.region',
  districts: 'buq.approve.district',
  facilities: 'buq.approve.facility-name',
};

/** The zones opened so far, each a way back up. */
export function ZoneTrail({ opened, search }: { opened: string[]; search: NationalSearch }) {
  const { t } = useTranslation();
  const { data: zones } = useSuspenseQuery(geographicZonesOptions());
  const names = useMemo(() => new Map(zones.map(({ id, name }) => [id, name])), [zones]);
  if (opened.length < 2) return null;
  return (
    <Breadcrumb aria-label={t('buq.national.trail')}>
      <BreadcrumbList>
        {opened.map((id, index) => {
          const name = names.get(id) ?? id;
          if (index === opened.length - 1) {
            return (
              <BreadcrumbItem current key={id}>
                <BreadcrumbPage>{name}</BreadcrumbPage>
              </BreadcrumbItem>
            );
          }
          const at = index ? id : undefined;
          return (
            <Fragment key={id}>
              <BreadcrumbItem>
                <BreadcrumbLink
                  render={
                    <Link
                      search={{ ...search, at, page: undefined, facility: undefined }}
                      to="/buq/national-approval"
                    />
                  }
                >
                  {name}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
