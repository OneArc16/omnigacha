import {
  LightConeEffectCondition,
  LightConeEffectScaling,
  LightConeEffectStat,
  LightConeEffectTarget,
} from '@prisma/client';
import {
  buildFallbackPathConeModifiers,
  LightConeEffectInput,
  LightConeWearer,
  resolveEquippedLightConeModifiers,
} from './light-cone-effects';
import { EMPTY_ANALYSIS_OFFENSE_MODIFIERS } from './types';

const S1_TO_S5 = [0.08, 0.1, 0.12, 0.14, 0.16];

function effect(
  overrides: Partial<LightConeEffectInput>,
): LightConeEffectInput {
  return {
    stat: LightConeEffectStat.CRIT_RATE,
    condition: LightConeEffectCondition.ALWAYS,
    target: LightConeEffectTarget.WEARER,
    values: S1_TO_S5,
    ...overrides,
  };
}

const HUNT_WEARER: LightConeWearer = {
  path: 'Hunt',
  baseSpeed: 100,
  maxEnergy: 120,
};

function resolveHuntCone(
  effects: LightConeEffectInput[],
  options: {
    wearer?: Partial<LightConeWearer>;
    superimposition?: number;
    hasRealBaseStats?: boolean;
  } = {},
) {
  return resolveEquippedLightConeModifiers({
    wearer: { ...HUNT_WEARER, ...options.wearer },
    superimposition: options.superimposition,
    lightCone: {
      name: 'Test Cone',
      path: 'Hunt',
      rarity: 5,
      level: 80,
      effects,
      hasRealBaseStats: options.hasRealBaseStats ?? true,
    },
  });
}

// Generic base ATK estimate of a 5-star cone at level 80.
const FIVE_STAR_BASE_ATK_ESTIMATE = 0.16;

describe('light-cone-effects', () => {
  describe('resolveEquippedLightConeModifiers', () => {
    it('returns empty modifiers without an equipped cone', () => {
      expect(
        resolveEquippedLightConeModifiers({
          wearer: HUNT_WEARER,
          lightCone: null,
        }),
      ).toEqual(EMPTY_ANALYSIS_OFFENSE_MODIFIERS);
    });

    // A catalog cone's base HP/ATK/DEF go into the wearer stats, not into modifiers.
    it('applies nothing for a catalog cone of another path', () => {
      const modifiers = resolveHuntCone([effect({})], {
        wearer: { path: 'Nihility' },
      });

      expect(modifiers).toEqual(EMPTY_ANALYSIS_OFFENSE_MODIFIERS);
    });

    it('applies an always-on wearer effect at S1 without any generic estimate', () => {
      const modifiers = resolveHuntCone([effect({})]);

      expect(modifiers).toEqual({
        ...EMPTY_ANALYSIS_OFFENSE_MODIFIERS,
        critRateFlat: 0.08,
      });
    });

    it('reads the value of the requested superimposition', () => {
      const modifiers = resolveHuntCone([effect({})], { superimposition: 5 });

      expect(modifiers.critRateFlat).toBeCloseTo(0.16);
    });

    it('weights conditional effects by the assumed uptime', () => {
      const modifiers = resolveHuntCone([
        effect({ condition: LightConeEffectCondition.CONDITIONAL }),
      ]);

      expect(modifiers.critRateFlat).toBeCloseTo(0.04);
    });

    it('converts SPD% into flat speed from the wearer base speed', () => {
      const modifiers = resolveHuntCone([
        effect({
          stat: LightConeEffectStat.SPEED_PERCENT,
          values: [0.12, 0.14, 0.16, 0.18, 0.2],
        }),
      ]);

      expect(modifiers.speedFlat).toBeCloseTo(12);
    });

    it('maps every engine stat to its modifier', () => {
      const modifiers = resolveHuntCone([
        effect({
          stat: LightConeEffectStat.ATK_PERCENT,
          values: [0.1, 0.1, 0.1, 0.1, 0.1],
        }),
        effect({
          stat: LightConeEffectStat.CRIT_DAMAGE,
          values: [0.2, 0.2, 0.2, 0.2, 0.2],
        }),
        effect({
          stat: LightConeEffectStat.SPEED_FLAT,
          values: [6, 6, 6, 6, 6],
        }),
        effect({
          stat: LightConeEffectStat.DMG_BONUS,
          values: [0.12, 0.12, 0.12, 0.12, 0.12],
        }),
        effect({
          stat: LightConeEffectStat.DOT_BONUS,
          values: [0.24, 0.24, 0.24, 0.24, 0.24],
        }),
        effect({
          stat: LightConeEffectStat.DEF_IGNORE,
          values: [0.1, 0.1, 0.1, 0.1, 0.1],
        }),
        effect({
          stat: LightConeEffectStat.RES_PEN,
          values: [0.08, 0.08, 0.08, 0.08, 0.08],
        }),
      ]);

      expect(modifiers.atkPercent).toBeCloseTo(0.1);
      expect(modifiers.critDamageFlat).toBeCloseTo(0.2);
      expect(modifiers.speedFlat).toBeCloseTo(6);
      expect(modifiers.dmgBonus).toBeCloseTo(0.12);
      expect(modifiers.dotBonus).toBeCloseTo(0.24);
      expect(modifiers.defIgnore).toBeCloseTo(0.1);
      expect(modifiers.resPen).toBeCloseTo(0.08);
    });

    it('applies team-wide buffs and enemy debuffs to the wearer, but not buffs for another ally', () => {
      const modifiers = resolveHuntCone([
        effect({ target: LightConeEffectTarget.ALL_ALLIES }),
        effect({
          stat: LightConeEffectStat.DEF_REDUCTION,
          target: LightConeEffectTarget.ENEMIES,
          values: [0.1, 0.1, 0.1, 0.1, 0.1],
        }),
        effect({
          stat: LightConeEffectStat.VULNERABILITY,
          target: LightConeEffectTarget.ENEMIES,
          values: [0.1, 0.1, 0.1, 0.1, 0.1],
        }),
        effect({
          stat: LightConeEffectStat.DMG_BONUS,
          target: LightConeEffectTarget.OTHER_ALLY,
          values: [0.3, 0.3, 0.3, 0.3, 0.3],
        }),
      ]);

      expect(modifiers.critRateFlat).toBeCloseTo(0.08);
      expect(modifiers.defIgnore).toBeCloseTo(0.1);
      expect(modifiers.dmgBonus).toBeCloseTo(0.1);
    });

    it('ignores stats the engine does not model yet', () => {
      const modifiers = resolveHuntCone([
        effect({
          stat: LightConeEffectStat.HP_PERCENT,
          values: [0.2, 0.2, 0.2, 0.2, 0.2],
        }),
        effect({
          stat: LightConeEffectStat.ENERGY_REGEN_RATE,
          values: [0.1, 0.1, 0.1, 0.1, 0.1],
        }),
      ]);

      expect(modifiers).toEqual(EMPTY_ANALYSIS_OFFENSE_MODIFIERS);
    });

    describe('effects that scale with Max Energy', () => {
      const perEnergyDmg = effect({
        stat: LightConeEffectStat.DMG_BONUS,
        values: [0.002, 0.0025, 0.003, 0.0035, 0.004],
        scalesWith: LightConeEffectScaling.MAX_ENERGY,
        scalingCap: 160,
      });

      it('multiplies the per-point value by the wearer Max Energy', () => {
        const modifiers = resolveHuntCone([perEnergyDmg]);

        expect(modifiers.dmgBonus).toBeCloseTo(0.002 * 120);
      });

      it('stops scaling at the effect cap', () => {
        const modifiers = resolveHuntCone([perEnergyDmg], {
          wearer: { maxEnergy: 220 },
        });

        expect(modifiers.dmgBonus).toBeCloseTo(0.002 * 160);
      });

      it('gives nothing to a wearer without Energy', () => {
        const modifiers = resolveHuntCone([perEnergyDmg], {
          wearer: { maxEnergy: null },
        });

        expect(modifiers.dmgBonus).toBe(0);
      });

      it('still applies the conditional uptime', () => {
        const modifiers = resolveHuntCone([
          {
            ...perEnergyDmg,
            condition: LightConeEffectCondition.CONDITIONAL,
            scalingCap: 180,
          },
        ]);

        expect(modifiers.dmgBonus).toBeCloseTo(0.002 * 120 * 0.5);
      });
    });

    it('applies nothing for a catalog cone without modeled effects', () => {
      expect(resolveHuntCone([])).toEqual(EMPTY_ANALYSIS_OFFENSE_MODIFIERS);
    });

    describe('catalog cone without real base stats', () => {
      it('gets the generic base ATK estimate when the path does not match', () => {
        const modifiers = resolveHuntCone([effect({})], {
          wearer: { path: 'Nihility' },
          hasRealBaseStats: false,
        });

        expect(modifiers).toEqual({
          ...EMPTY_ANALYSIS_OFFENSE_MODIFIERS,
          atkPercent: FIVE_STAR_BASE_ATK_ESTIMATE,
        });
      });

      it('gets the estimate on top of its structured effects', () => {
        const modifiers = resolveHuntCone([effect({})], {
          hasRealBaseStats: false,
        });

        expect(modifiers).toEqual({
          ...EMPTY_ANALYSIS_OFFENSE_MODIFIERS,
          atkPercent: FIVE_STAR_BASE_ATK_ESTIMATE,
          critRateFlat: 0.08,
        });
      });
    });

    it('keeps the generic base ATK estimate for a cone outside the catalog of another path', () => {
      const modifiers = resolveEquippedLightConeModifiers({
        wearer: { ...HUNT_WEARER, path: 'Nihility' },
        lightCone: {
          name: 'Free Text Cone',
          path: 'Hunt',
          rarity: 4,
          level: 80,
        },
      });

      expect(modifiers).toEqual({
        ...EMPTY_ANALYSIS_OFFENSE_MODIFIERS,
        atkPercent: 0.11 * 0.84,
      });
    });

    it('falls back to the path estimate when the cone is not in the catalog', () => {
      const modifiers = resolveEquippedLightConeModifiers({
        wearer: HUNT_WEARER,
        lightCone: {
          name: 'Free Text Cone',
          path: 'Hunt',
          rarity: 4,
          level: 80,
        },
      });

      expect(modifiers).toEqual(buildFallbackPathConeModifiers('Hunt'));
    });
  });

  describe('buildFallbackPathConeModifiers', () => {
    it('keeps the generic 4-star path estimate', () => {
      const modifiers = buildFallbackPathConeModifiers('Hunt');

      expect(modifiers.atkPercent).toBeCloseTo(0.11 * 0.84);
      expect(modifiers.critRateFlat).toBeCloseTo(0.08 * 0.84);
      expect(modifiers.critDamageFlat).toBeCloseTo(0.14 * 0.84);
      expect(modifiers.dmgBonus).toBeCloseTo(0.07 * 0.84);
      expect(modifiers.speedFlat).toBe(0);
      expect(modifiers.dotBonus).toBe(0);
    });
  });
});
