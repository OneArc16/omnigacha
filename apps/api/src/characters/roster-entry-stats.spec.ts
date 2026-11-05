import { TraceStatKey } from '@prisma/client';
import {
  type RosterEntryStatsInput,
  resolveRosterEntryStats,
} from './roster-entry-stats';

// Character base 1000 HP / 600 ATK / 450 DEF / 100 SPD with +28% ATK and +12% CRIT Rate traces.
const CHARACTER = {
  baseHp: 1000,
  baseAtk: 600,
  baseDef: 450,
  baseSpeed: 100,
  baseCritRate: 0.05,
  baseCritDamage: 0.5,
  traceStats: [
    { statKey: TraceStatKey.ATK_PERCENT, value: 0.28 },
    { statKey: TraceStatKey.CRIT_RATE, value: 0.12 },
  ],
};

// In the Night: Lv80 HP 1058 / ATK 582 / DEF 463.
const IN_THE_NIGHT = { baseHp: 1058, baseAtk: 582, baseDef: 463 };

// Cone-less catalog defaults of CHARACTER: ATK = 600 × 1.28.
const DEFAULTS_WITHOUT_CONE = {
  hp: 1000,
  atk: 768,
  def: 450,
  speed: 100,
  crit_rate: 0.17,
  crit_damage: 0.5,
  break_effect: 0,
  energy_regen_rate: 0,
  effect_hit_rate: 0,
  effect_res: 0,
  elemental_dmg_bonus: 0,
};

const ALL_CATALOG_DEFAULT = {
  hp: 'catalog_default',
  atk: 'catalog_default',
  def: 'catalog_default',
  speed: 'catalog_default',
  crit_rate: 'catalog_default',
  crit_damage: 'catalog_default',
  break_effect: 'catalog_default',
  energy_regen_rate: 'catalog_default',
  effect_hit_rate: 'catalog_default',
  effect_res: 'catalog_default',
  elemental_dmg_bonus: 'catalog_default',
};

// Rows store only the stats the user provided; this one provided none.
function entry(
  overrides: Partial<RosterEntryStatsInput>,
): RosterEntryStatsInput {
  return {
    character: CHARACTER,
    lightCone: null,
    lightConeLevel: null,
    stats: {},
    statSources: {},
    ...overrides,
  };
}

describe('resolveRosterEntryStats', () => {
  it('adds the equipped cone base stats to the catalog defaults', () => {
    const result = resolveRosterEntryStats(
      entry({ lightCone: IN_THE_NIGHT, lightConeLevel: 80 }),
    );

    // (600 + 582) × 1.28 = 1512.96; HP and DEF have no % traces.
    expect(result.stats).toEqual({
      ...DEFAULTS_WITHOUT_CONE,
      hp: 2058,
      atk: 1513,
      def: 913,
    });
    expect(result.lightConeBaseStats).toEqual({ hp: 1058, atk: 582, def: 463 });
  });

  it('keeps user_input, legacy_migrated and unknown-source stats as stored', () => {
    const result = resolveRosterEntryStats(
      entry({
        lightCone: IN_THE_NIGHT,
        lightConeLevel: 80,
        stats: { atk: 2100, speed: 134, crit_damage: 1.5 },
        statSources: { atk: 'user_input', speed: 'legacy_migrated' },
      }),
    );

    expect(result.stats).toEqual({
      ...DEFAULTS_WITHOUT_CONE,
      hp: 2058,
      atk: 2100,
      def: 913,
      speed: 134,
      crit_damage: 1.5,
    });
  });

  it('returns the catalog defaults with the cone when the row has null stats', () => {
    const result = resolveRosterEntryStats(
      entry({
        lightCone: IN_THE_NIGHT,
        lightConeLevel: 80,
        stats: null,
        statSources: null,
      }),
    );

    expect(result.stats).toEqual({
      ...DEFAULTS_WITHOUT_CONE,
      hp: 2058,
      atk: 1513,
      def: 913,
    });
    expect(result.statSources).toEqual(ALL_CATALOG_DEFAULT);
  });

  // Rows saved before the migration may still carry catalog_default snapshots.
  it('replaces stored catalog_default snapshots with fresh defaults', () => {
    const result = resolveRosterEntryStats(
      entry({
        lightCone: IN_THE_NIGHT,
        lightConeLevel: 80,
        stats: { ...DEFAULTS_WITHOUT_CONE, atk: 2100 },
        statSources: { ...ALL_CATALOG_DEFAULT, atk: 'user_input' },
      }),
    );

    expect(result.stats).toEqual({
      ...DEFAULTS_WITHOUT_CONE,
      hp: 2058,
      atk: 2100,
      def: 913,
    });
  });

  it('returns stored sources for user stats and catalog_default for the rest', () => {
    const result = resolveRosterEntryStats(
      entry({
        stats: { atk: 2100, speed: 134 },
        statSources: { atk: 'user_input', speed: 'legacy_migrated' },
      }),
    );

    expect(result.statSources).toEqual({
      ...ALL_CATALOG_DEFAULT,
      atk: 'user_input',
      speed: 'legacy_migrated',
    });
  });

  it('leaves no source for user stats stored without one', () => {
    const result = resolveRosterEntryStats(
      entry({ stats: { atk: 2100 }, statSources: {} }),
    );

    expect(result.statSources).not.toHaveProperty('atk');
    expect(result.statSources).toMatchObject({ hp: 'catalog_default' });
  });

  it('equals the cone-less catalog defaults without a cone', () => {
    const result = resolveRosterEntryStats(entry({ lightCone: null }));

    expect(result.stats).toEqual(DEFAULTS_WITHOUT_CONE);
    expect(result.lightConeBaseStats).toBeNull();
  });

  it('adds no cone contribution when the cone has no base stats', () => {
    const result = resolveRosterEntryStats(
      entry({
        lightCone: { baseHp: null, baseAtk: null, baseDef: null },
        lightConeLevel: 80,
      }),
    );

    expect(result.stats).toEqual(DEFAULTS_WITHOUT_CONE);
    expect(result.lightConeBaseStats).toBeNull();
  });

  it('scales the cone base stats to the equipped level', () => {
    const result = resolveRosterEntryStats(
      entry({ lightCone: IN_THE_NIGHT, lightConeLevel: 1 }),
    );

    // Lv1 is 1/22.05 of Lv80: ATK 26.4.
    expect(result.lightConeBaseStats?.atk).toBeCloseTo(26.4, 1);
    expect(result.stats.atk).toBe(Math.round((600 + 582 / 22.05) * 1.28));
  });
});
