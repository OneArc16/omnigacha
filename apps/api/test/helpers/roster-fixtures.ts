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

export const STORED_SOURCES = {
  hp: 'catalog_default',
  atk: 'user_input',
  def: 'catalog_default',
  speed: 'legacy_migrated',
  crit_rate: 'catalog_default',
  crit_damage: 'catalog_default',
};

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
    stats: {
      hp: 1000,
      atk: 2100,
      def: 450,
      speed: 134,
      crit_rate: 0.05,
      crit_damage: 0.5,
    },
    statSources: STORED_SOURCES,
    hp: 1000,
    atk: 2100,
    def: 450,
    critRate: 0.05,
    critDamage: 0.5,
    breakEffect: null,
    energyRegenRate: null,
    effectHitRate: null,
    effectRes: null,
    elementalDmgBonus: null,
    speed: 134,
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
  ['only user-provided stats', { statSources: sourcesOf('user_input') }],
  // Stored values are stale snapshots that differ from fresh defaults with the cone.
  [
    'only catalog defaults stored as stale snapshots',
    { statSources: sourcesOf('catalog_default') },
  ],
  ['a legacy row without recorded sources', { statSources: {} }],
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
    character: { findUnique: jest.fn(() => Promise.resolve(CHARACTER)) },
    lightCone: { findUnique: jest.fn(() => Promise.resolve(IN_THE_NIGHT)) },
    characterSynergy: { findMany: jest.fn(() => Promise.resolve([])) },
    simulation: { create: jest.fn(() => Promise.resolve({})) },
  };

  return { prisma, prismaService: prisma as unknown as PrismaService };
}
