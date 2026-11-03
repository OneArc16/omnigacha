import { Prisma } from '@prisma/client';

export const lightConeCatalogInclude = {
  splashArtAsset: {
    select: {
      id: true,
      publicUrl: true,
      storageKey: true,
      kind: true,
    },
  },
  effects: {
    orderBy: { sortOrder: 'asc' },
  },
} satisfies Prisma.LightConeInclude;

export type LightConeCatalogRow = Prisma.LightConeGetPayload<{
  include: typeof lightConeCatalogInclude;
}>;

type LightConeEffectRow = LightConeCatalogRow['effects'][number];

// Effects are read-only catalog data (seed-managed); only their public fields
// are exposed.
function mapLightConeEffect(effect: LightConeEffectRow) {
  return {
    stat: effect.stat,
    condition: effect.condition,
    target: effect.target,
    values: effect.values,
    scalesWith: effect.scalesWith,
    scalingCap: effect.scalingCap,
    note: effect.note,
  };
}

export function mapLightConeCatalogRow(lightCone: LightConeCatalogRow) {
  return {
    id: lightCone.id,
    name: lightCone.name,
    slug: lightCone.slug,
    path: lightCone.path,
    rarity: lightCone.rarity,
    baseHp: lightCone.baseHp,
    baseAtk: lightCone.baseAtk,
    baseDef: lightCone.baseDef,
    effectDescription: lightCone.effectDescription,
    status: lightCone.status,
    splashArtAssetId: lightCone.splashArtAssetId,
    splashArtUrl: lightCone.splashArtAsset?.publicUrl ?? null,
    effects: [...lightCone.effects]
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map(mapLightConeEffect),
    createdAt: lightCone.createdAt,
    updatedAt: lightCone.updatedAt,
  };
}
