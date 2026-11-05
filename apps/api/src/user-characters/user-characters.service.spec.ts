import {
  createRosterPrisma,
  IN_THE_NIGHT,
  REMOVED_STAT_FIELDS,
  RESPONSE_SOURCES,
  ROSTER_STAT_CASES,
  rosterRow,
  type RosterRow,
  STORED_SOURCES,
  STORED_STATS,
} from '../../test/helpers/roster-fixtures';
import { resolveRosterEntryStats } from '../characters/roster-entry-stats';
import { UserCharactersService } from './user-characters.service';

function createService(row: RosterRow) {
  const { prisma, prismaService } = createRosterPrisma(row);
  return { service: new UserCharactersService(prismaService), prisma };
}

type WriteMock = {
  mock: { calls: Array<[{ data: Record<string, unknown> }]> };
};

function writtenData(write: WriteMock) {
  return write.mock.calls[0][0].data;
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
    expect(Object.keys(entry.stats)).toHaveLength(11);
  });

  it('returns complete statSources with catalog_default for stats the user did not provide', async () => {
    const { service } = createService(rosterRow());

    const entry = await service.findOne(9, 5);

    expect(entry.statSources).toEqual(RESPONSE_SOURCES);
  });

  it('returns the roster fields without the removed flat stat fields', async () => {
    const { service } = createService(rosterRow());

    const entry = await service.findOne(9, 5);

    expect(entry).toMatchObject({
      id: 5,
      userId: 9,
      characterId: 1,
      lightConeId: 10,
      lightConeName: null,
      lightConeLevel: 60,
      level: 80,
      eidolon: 0,
    });
    for (const field of REMOVED_STAT_FIELDS) {
      expect(entry).not.toHaveProperty(field);
    }
  });
});

describe('UserCharactersService stored stats on update', () => {
  // Effective stats are computed on read; an update must never rewrite what is stored.
  it.each(ROSTER_STAT_CASES)(
    'are kept as stored for an entry with %s',
    async (_label, overrides) => {
      const row = rosterRow(overrides);

      for (const dto of [
        { level: 70 },
        { lightConeId: 10, lightConeLevel: 80 },
      ]) {
        const { service, prisma } = createService(row);
        await service.update(9, 5, dto);

        const data = writtenData(prisma.userCharacter.update);
        expect(data.stats).toEqual(row.stats ?? {});
        for (const field of REMOVED_STAT_FIELDS) {
          expect(data).not.toHaveProperty(field);
        }
      }
    },
  );
});

describe('UserCharactersService stat persistence', () => {
  it('stores only the stat overrides with user_input sources on create', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.create(9, {
      characterId: 1,
      level: 80,
      eidolon: 0,
      lightConeId: 10,
      lightConeLevel: 80,
      stats: { atk: 2000, crit_rate: 0.6 },
    });

    const data = writtenData(prisma.userCharacter.create);
    expect(data.stats).toEqual({ atk: 2000, crit_rate: 0.6 });
    expect(data.statSources).toEqual({
      atk: 'user_input',
      crit_rate: 'user_input',
    });
  });

  it('stores empty stats on create without overrides', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.create(9, { characterId: 1, level: 80, eidolon: 0 });

    const data = writtenData(prisma.userCharacter.create);
    expect(data.stats).toEqual({});
    expect(data.statSources).toEqual({});
  });

  it('keeps the stored stats and sources on an update without stat overrides', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.update(9, 5, { level: 70 });

    const data = writtenData(prisma.userCharacter.update);
    expect(data.stats).toEqual(STORED_STATS);
    expect(data.statSources).toEqual(STORED_SOURCES);
    expect(data.level).toBe(70);
  });

  it('merges overrides into the stored user stats for the same character', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.update(9, 5, { stats: { atk: 2300, crit_rate: 0.6 } });

    const data = writtenData(prisma.userCharacter.update);
    expect(data.stats).toEqual({ atk: 2300, speed: 134, crit_rate: 0.6 });
    expect(data.statSources).toEqual({
      atk: 'user_input',
      speed: 'legacy_migrated',
      crit_rate: 'user_input',
    });
  });

  it('stores only the request overrides when the character changes', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.update(9, 5, { characterId: 2, stats: { speed: 150 } });

    const data = writtenData(prisma.userCharacter.update);
    expect(data.characterId).toBe(2);
    expect(data.stats).toEqual({ speed: 150 });
    expect(data.statSources).toEqual({ speed: 'user_input' });
  });

  it('stores empty stats when the character changes without overrides', async () => {
    const { service, prisma } = createService(rosterRow());

    await service.update(9, 5, { characterId: 2 });

    const data = writtenData(prisma.userCharacter.update);
    expect(data.stats).toEqual({});
    expect(data.statSources).toEqual({});
  });

  // Rows saved before the migration may still carry catalog_default snapshots.
  it.each([
    ['an update without overrides', { level: 70 }],
    ['an update with overrides', { stats: { crit_rate: 0.6 } }],
  ])('never writes catalog_default entries on %s', async (_label, dto) => {
    const { service, prisma } = createService(
      rosterRow({
        stats: { ...STORED_STATS, hp: 1000, def: 450 },
        statSources: {
          ...STORED_SOURCES,
          hp: 'catalog_default',
          def: 'catalog_default',
        },
      }),
    );

    await service.update(9, 5, dto);

    const data = writtenData(prisma.userCharacter.update);
    expect(Object.values(data.statSources as object)).not.toContain(
      'catalog_default',
    );
    expect(data.stats).not.toHaveProperty('hp');
    expect(data.stats).not.toHaveProperty('def');
    expect(data.stats).toMatchObject(STORED_STATS);
  });
});
