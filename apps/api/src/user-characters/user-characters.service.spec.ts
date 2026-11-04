import { TraceStatKey } from '@prisma/client';
import { resolveRosterEntryStats } from '../characters/roster-entry-stats';
import { PrismaService } from '../prisma/prisma.service';
import { UserCharactersService } from './user-characters.service';

const CREATED_AT = new Date('2026-11-01T00:00:00.000Z');

// Character base 1000 HP / 600 ATK / 450 DEF / 100 SPD with a +28% ATK trace.
const CHARACTER = {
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
  tags: [],
  traceStats: [
    {
      id: 1,
      characterId: 1,
      statKey: TraceStatKey.ATK_PERCENT,
      value: 0.28,
    },
  ],
};

// In the Night: Lv80 HP 1058 / ATK 582 / DEF 463.
const IN_THE_NIGHT = {
  id: 10,
  name: 'In the Night',
  path: 'Hunt',
  rarity: 5,
  baseHp: 1058,
  baseAtk: 582,
  baseDef: 463,
};

const STORED_SOURCES = {
  hp: 'catalog_default',
  atk: 'user_input',
  def: 'catalog_default',
  speed: 'legacy_migrated',
  crit_rate: 'catalog_default',
  crit_damage: 'catalog_default',
};

type RosterRow = Record<string, unknown> & {
  id: number;
  lightCone: typeof IN_THE_NIGHT | Record<string, unknown> | null;
};

function rosterRow(overrides: Partial<RosterRow> = {}): RosterRow {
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

type FindArgs = { include: { lightCone: unknown } };
type WriteArgs = { data: Record<string, unknown> };

function createService(row: RosterRow) {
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
  };
  const service = new UserCharactersService(prisma as unknown as PrismaService);
  return { service, prisma };
}

describe('UserCharactersService roster mapping', () => {
  it('loads the cone base stats with the roster entry', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.findOne(9, 5);

    expect(
      prisma.userCharacter.findFirst.mock.calls[0][0].include.lightCone,
    ).toEqual({
      select: {
        id: true,
        name: true,
        path: true,
        rarity: true,
        baseHp: true,
        baseAtk: true,
        baseDef: true,
      },
    });
  });

  it('returns lightConeStats scaled to the cone level and rounded', async () => {
    const { service } = createService(rosterRow());

    const entry = await service.findOne(9, 5);

    // Lv60 = (8.6 + 0.15 × 59) / 22.05 of Lv80.
    const scale = (8.6 + 0.15 * 59) / 22.05;
    expect(entry.lightConeStats).toEqual({
      hp: Math.round(1058 * scale),
      atk: Math.round(582 * scale),
      def: Math.round(463 * scale),
    });
    expect(entry.lightCone).toEqual(IN_THE_NIGHT);
  });

  it('returns null lightConeStats without a cone', async () => {
    const { service } = createService(
      rosterRow({ lightConeId: null, lightConeLevel: null, lightCone: null }),
    );

    const entry = await service.findOne(9, 5);

    expect(entry.lightConeStats).toBeNull();
  });

  it('returns null lightConeStats when the cone has no base stats', async () => {
    const { service } = createService(
      rosterRow({
        lightCone: {
          ...IN_THE_NIGHT,
          baseHp: null,
          baseAtk: null,
          baseDef: null,
        },
      }),
    );

    const entry = await service.findOne(9, 5);

    expect(entry.lightConeStats).toBeNull();
  });

  it('returns the effective stats of the shared resolver', async () => {
    const row = rosterRow();
    const { service } = createService(row);

    const entry = await service.findOne(9, 5);

    expect(entry.stats).toEqual(
      resolveRosterEntryStats(
        row as unknown as Parameters<typeof resolveRosterEntryStats>[0],
      ).stats,
    );
    // Catalog defaults include the Lv60 cone; user values stay as stored.
    expect(entry.stats).toMatchObject({ atk: 2100, speed: 134 });
    expect(entry.stats.hp).toBeGreaterThan(1000);
  });

  it('returns the stored statSources and roster fields unchanged', async () => {
    const { service } = createService(rosterRow());

    const entry = await service.findOne(9, 5);

    expect(entry.statSources).toEqual(STORED_SOURCES);
    expect(entry).toMatchObject({
      id: 5,
      userId: 9,
      characterId: 1,
      lightConeId: 10,
      lightConeName: null,
      lightConeLevel: 60,
      level: 80,
      eidolon: 0,
      hp: 1000,
      atk: 2100,
      speed: 134,
    });
  });
});

describe('UserCharactersService stat persistence', () => {
  it('keeps stat sources and user values on an update without stat overrides', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.update(9, 5, { level: 70 });

    const data = prisma.userCharacter.update.mock.calls[0][0].data;
    expect(data.statSources).toEqual(STORED_SOURCES);
    expect(data.stats).toMatchObject({ atk: 2100, speed: 134 });
    expect(data.level).toBe(70);
  });

  it('marks only overridden stats as user_input on an update', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.update(9, 5, { stats: { crit_rate: 0.6 } });

    const data = prisma.userCharacter.update.mock.calls[0][0].data;
    expect(data.statSources).toEqual({
      ...STORED_SOURCES,
      crit_rate: 'user_input',
    });
    expect(data.stats).toMatchObject({ atk: 2100, speed: 134, crit_rate: 0.6 });
  });

  // Effective stats (with the cone) are computed on read; writes keep the stored snapshot.
  it('persists the stored stats, not the cone-inclusive ones, on an update without overrides', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.update(9, 5, { level: 70 });

    const data = prisma.userCharacter.update.mock.calls[0][0].data;
    expect(data.stats).toEqual({
      hp: 1000,
      atk: 2100,
      def: 450,
      speed: 134,
      crit_rate: 0.05,
      crit_damage: 0.5,
      break_effect: 0,
      energy_regen_rate: 0,
      effect_hit_rate: 0,
      effect_res: 0,
      elemental_dmg_bonus: 0,
    });
    expect(data).toMatchObject({ hp: 1000, def: 450, atk: 2100 });
  });

  it('keeps the other stored stats when one stat is overridden', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.update(9, 5, { stats: { crit_rate: 0.6 } });

    const data = prisma.userCharacter.update.mock.calls[0][0].data;
    expect(data.stats).toMatchObject({ hp: 1000, def: 450, crit_rate: 0.6 });
    expect(data).toMatchObject({ hp: 1000, def: 450, critRate: 0.6 });
  });

  it('stores cone-less catalog defaults with sources on create', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.create(9, {
      characterId: 1,
      level: 80,
      eidolon: 0,
      lightConeId: 10,
      lightConeLevel: 80,
      stats: { atk: 2000 },
    });

    const data = prisma.userCharacter.create.mock.calls[0][0].data;
    expect(data.stats).toMatchObject({ hp: 1000, atk: 2000, def: 450 });
    expect(data.statSources).toMatchObject({
      hp: 'catalog_default',
      atk: 'user_input',
      def: 'catalog_default',
    });
  });
});
