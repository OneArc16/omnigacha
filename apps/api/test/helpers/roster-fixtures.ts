import { TagCategory, TraceStatKey } from '@prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';

const CREATED_AT = new Date('2026-11-01T00:00:00.000Z');

// HP/ATK/DEF scaling tags make the simulation report the stats the cone changes.
const STAT_PROFILE_TAGS = [
  { key: 'DPS', category: TagCategory.ROLE },
  { key: 'HP-Scaller', category: TagCategory.CHARACTERISTIC },
  { key: 'ATK-Scaller', category: TagCategory.CHARACTERISTIC },
  { key: 'DEF-Scaller', category: TagCategory.CHARACTERISTIC },
].map((tag) => ({ tag }));

/** Catalog character: 1000 HP / 600 ATK / 450 DEF / 100 SPD with a +28% ATK trace. */
export const CHARACTER = {
  id: 1,
  name: 'Alpha',
  slug: 'alpha',
  element: 'Fire',
  path: 'Hunt',
  role: 'DPS',
  rarity: 5,
  gameVersion: '3.8',
  status: 'PUBLISHED',
  baseHp: 1000,
  baseAtk: 600,
  baseDef: 450,
  baseCritRate: 0.05,
  baseCritDamage: 0.5,
  baseSpeed: 100,
  maxEnergy: 120,
  splashArtAssetId: null,
  portraitAssetId: null,
  splashArtAsset: null,
  portraitAsset: null,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  aliases: [],
  tags: STAT_PROFILE_TAGS,
  traceStats: [
    {
      id: 1,
      characterId: 1,
      statKey: TraceStatKey.ATK_PERCENT,
      value: 0.28,
    },
  ],
};

/** In the Night: Lv80 HP 1058 / ATK 582 / DEF 463. */
export const IN_THE_NIGHT = {
  id: 10,
  name: 'In the Night',
  path: 'Hunt',
  rarity: 5,
  baseHp: 1058,
  baseAtk: 582,
  baseDef: 463,
};

/** User-provided stats stored for the entry; they differ from the catalog defaults. */
export const STORED_STATS = { atk: 2100, speed: 134 };

export const STORED_SOURCES = {
  atk: 'user_input',
  speed: 'legacy_migrated',
};

/** Response statSources: stored sources for user stats, catalog_default for the rest. */
export const RESPONSE_SOURCES = {
  hp: 'catalog_default',
  atk: 'user_input',
  def: 'catalog_default',
  speed: 'legacy_migrated',
  crit_rate: 'catalog_default',
  crit_damage: 'catalog_default',
  break_effect: 'catalog_default',
  energy_regen_rate: 'catalog_default',
  effect_hit_rate: 'catalog_default',
  effect_res: 'catalog_default',
  elemental_dmg_bonus: 'catalog_default',
};

/** The flat stat columns and API fields removed in favour of `stats`. */
export const REMOVED_STAT_FIELDS = [
  'hp',
  'atk',
  'def',
  'speed',
  'critRate',
  'critDamage',
  'breakEffect',
  'energyRegenRate',
  'effectHitRate',
  'effectRes',
  'elementalDmgBonus',
];

export type RosterRow = Record<string, unknown> & {
  id: number;
  userId: number;
  characterId: number;
  lightCone: typeof IN_THE_NIGHT | Record<string, unknown> | null;
};

/** A UserCharacter row with its catalog character and equipped cone (Lv60). */
export function rosterRow(overrides: Partial<RosterRow> = {}): RosterRow {
  return {
    id: 5,
    userId: 9,
    characterId: 1,
    lightConeId: 10,
    lightConeName: null,
    lightConeLevel: 60,
    level: 80,
    eidolon: 0,
    stats: STORED_STATS,
    statSources: STORED_SOURCES,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    user: { id: 9, name: 'Tester', email: 'tester@example.com' },
    character: CHARACTER,
    lightCone: IN_THE_NIGHT,
    ...overrides,
  };
}

function sourcesOf(source: string) {
  return Object.fromEntries(
    Object.keys(STORED_SOURCES).map((statKey) => [statKey, source]),
  );
}

/** Row variants covering every way an entry's stats are resolved or stored. */
export const ROSTER_STAT_CASES: Array<[string, Partial<RosterRow>]> = [
  ['a catalog cone with base stats and mixed sources', {}],
  [
    'no equipped cone',
    { lightConeId: null, lightConeLevel: null, lightCone: null },
  ],
  [
    'a catalog cone without base stats',
    {
      lightCone: {
        ...IN_THE_NIGHT,
        baseHp: null,
        baseAtk: null,
        baseDef: null,
      },
    },
  ],
  ['a cone with unknown level', { lightConeLevel: null }],
  ['only user_input sources', { statSources: sourcesOf('user_input') }],
  // A user HP equal to the cone-less default must win over the cone-inclusive default.
  [
    'user HP/DEF values below the cone-inclusive defaults',
    {
      stats: { ...STORED_STATS, hp: 1000, def: 450 },
      statSources: { ...STORED_SOURCES, hp: 'user_input', def: 'user_input' },
    },
  ],
  ['no stored user stats', { stats: {}, statSources: {} }],
  ['null stats and sources', { stats: null, statSources: null }],
  ['user stats without recorded sources', { statSources: {} }],
];

type FindArgs = { include: { lightCone: unknown } };
type WriteArgs = { data: Record<string, unknown> };

/**
 * Prisma double serving one roster row to the roster and simulation services.
 * Writes echo the row merged with the written data and are recorded on the mocks.
 */
export function createRosterPrisma(row: RosterRow) {
  const persisted = ({ data }: WriteArgs) =>
    Promise.resolve({ ...row, ...data });
  const prisma = {
    userCharacter: {
      findFirst: jest.fn<Promise<RosterRow>, [FindArgs]>(() =>
        Promise.resolve(row),
      ),
      findMany: jest.fn<Promise<RosterRow[]>, [FindArgs]>(() =>
        Promise.resolve([row]),
      ),
      create: jest.fn(persisted),
      update: jest.fn(persisted),
    },
    // Any requested id resolves to CHARACTER's stats under that id.
    character: {
      findUnique: jest.fn((args: { where: { id: number } }) =>
        Promise.resolve({ ...CHARACTER, id: args.where.id }),
      ),
    },
    lightCone: { findUnique: jest.fn(() => Promise.resolve(IN_THE_NIGHT)) },
    characterSynergy: { findMany: jest.fn(() => Promise.resolve([])) },
    simulation: { create: jest.fn(() => Promise.resolve({})) },
  };

  return { prisma, prismaService: prisma as unknown as PrismaService };
}
