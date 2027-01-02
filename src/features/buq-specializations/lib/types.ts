export type SpecializationMember = { id: string; code: string; name: string };

export type Specialization = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  orderableIds: string[];
  facilityIds: string[];
  orderables: { id: string; productCode: string; fullProductName: string | null }[];
  facilities: { id: string; code: string; name: string | null }[];
};

export type SpecializationBody = Pick<
  Specialization,
  'code' | 'name' | 'orderableIds' | 'facilityIds'
> & { id?: string; description: string };
