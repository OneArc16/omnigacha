import {
  readCatalogBasePayload,
  readOptionalField,
} from '../../../_components/admin-catalog-helpers';
import { readNumber, readRequiredText } from '../../../_components/admin-form-utils';

export type LightConeBaseStatField = {
  name: 'baseHp' | 'baseAtk' | 'baseDef';
  label: string;
};

/** Optional max-level base stats; the same data draws the inputs and validates the payload. */
export const LIGHT_CONE_BASE_STAT_FIELDS: LightConeBaseStatField[] = [
  { name: 'baseHp', label: 'HP base' },
  { name: 'baseAtk', label: 'ATK base' },
  { name: 'baseDef', label: 'DEF base' },
];

function readOptionalBaseStats(formData: FormData) {
  const baseStats: Partial<Record<LightConeBaseStatField['name'], number>> = {};

  for (const { name, label } of LIGHT_CONE_BASE_STAT_FIELDS) {
    const value = readNumber(formData, name, label, {
      required: false,
      integer: true,
      min: 1,
    });
    if (value !== undefined) {
      baseStats[name] = value;
    }
  }

  return baseStats;
}

export function buildLightConePayload(formData: FormData) {
  return {
    ...readCatalogBasePayload(formData),
    path: readRequiredText(formData, 'path', 'Camino'),
    ...readOptionalField(formData, 'effectDescription'),
    ...readOptionalBaseStats(formData),
  };
}
