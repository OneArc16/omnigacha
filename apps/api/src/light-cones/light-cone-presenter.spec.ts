import {
  CatalogStatus,
  LightConeEffectCondition,
  LightConeEffectScaling,
  LightConeEffectStat,
  LightConeEffectTarget,
  MediaKind,
} from '@prisma/client';
import {
  type LightConeCatalogRow,
  lightConeCatalogInclude,
  mapLightConeCatalogRow,
} from './light-cone-presenter';

const CREATED_AT = new Date('2026-11-01T00:00:00.000Z');

function effectRow(
  sortOrder: number,
  overrides: Partial<LightConeCatalogRow['effects'][number]> = {},
): LightConeCatalogRow['effects'][number] {
  return {
    id: 100 + sortOrder,
    lightConeId: 7,
    stat: LightConeEffectStat.CRIT_RATE,
    condition: LightConeEffectCondition.ALWAYS,
    target: LightConeEffectTarget.WEARER,
    values: [0.08, 0.1, 0.12, 0.14, 0.16],
    scalesWith: null,
    scalingCap: null,
    note: null,
    sortOrder,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

function lightConeRow(
  overrides: Partial<LightConeCatalogRow> = {},
): LightConeCatalogRow {
  return {
    id: 7,
    name: 'In the Night',
    slug: 'in-the-night',
    path: 'Hunt',
    rarity: 5,
    baseHp: 1058,
    baseAtk: 582,
    baseDef: 463,
    effectDescription: 'Increases the wearer CRIT Rate by 18%.',
    status: CatalogStatus.PUBLISHED,
    splashArtAssetId: null,
    splashArtAsset: null,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    effects: [],
    ...overrides,
  };
}

describe('light-cone-presenter', () => {
  it('loads the effects ordered by sortOrder', () => {
    expect(lightConeCatalogInclude.effects).toEqual({
      orderBy: { sortOrder: 'asc' },
    });
  });

  it('maps the cone base stats', () => {
    const mapped = mapLightConeCatalogRow(lightConeRow());

    expect(mapped).toMatchObject({ baseHp: 1058, baseAtk: 582, baseDef: 463 });
  });

  it('maps missing base stats to null', () => {
    const mapped = mapLightConeCatalogRow(
      lightConeRow({ baseHp: null, baseAtk: null, baseDef: null }),
    );

    expect(mapped).toMatchObject({
      baseHp: null,
      baseAtk: null,
      baseDef: null,
    });
  });

  it('maps the effects ordered by sortOrder with the public fields only', () => {
    const mapped = mapLightConeCatalogRow(
      lightConeRow({
        effects: [
          effectRow(1, {
            stat: LightConeEffectStat.DMG_BONUS,
            condition: LightConeEffectCondition.CONDITIONAL,
            target: LightConeEffectTarget.ALL_ALLIES,
            values: [0.002, 0.0025, 0.003, 0.0035, 0.004],
            scalesWith: LightConeEffectScaling.MAX_ENERGY,
            scalingCap: 160,
            note: 'per point of Max Energy',
          }),
          effectRow(0),
        ],
      }),
    );

    expect(mapped.effects).toEqual([
      {
        stat: 'CRIT_RATE',
        condition: 'ALWAYS',
        target: 'WEARER',
        values: [0.08, 0.1, 0.12, 0.14, 0.16],
        scalesWith: null,
        scalingCap: null,
        note: null,
      },
      {
        stat: 'DMG_BONUS',
        condition: 'CONDITIONAL',
        target: 'ALL_ALLIES',
        values: [0.002, 0.0025, 0.003, 0.0035, 0.004],
        scalesWith: 'MAX_ENERGY',
        scalingCap: 160,
        note: 'per point of Max Energy',
      },
    ]);
  });

  it('keeps the previous catalog fields unchanged', () => {
    const mapped = mapLightConeCatalogRow(
      lightConeRow({
        splashArtAssetId: 3,
        splashArtAsset: {
          id: 3,
          publicUrl: 'https://cdn.example/in-the-night.png',
          storageKey: 'light-cones/in-the-night.png',
          kind: MediaKind.SPLASH_ART,
        },
      }),
    );

    expect(mapped).toMatchObject({
      id: 7,
      name: 'In the Night',
      slug: 'in-the-night',
      path: 'Hunt',
      rarity: 5,
      effectDescription: 'Increases the wearer CRIT Rate by 18%.',
      status: CatalogStatus.PUBLISHED,
      splashArtAssetId: 3,
      splashArtUrl: 'https://cdn.example/in-the-night.png',
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
    });
  });
});
