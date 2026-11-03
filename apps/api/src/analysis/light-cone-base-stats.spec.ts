import {
  lightConeLevelScale,
  resolveLightConeBaseStats,
} from './light-cone-base-stats';

// In the Night (5-star Hunt): Lv80 HP 1058 / ATK 582 / DEF 463; Lv1 ATK 26.4 in game data.
const IN_THE_NIGHT = { baseHp: 1058, baseAtk: 582, baseDef: 463 };

describe('light-cone-base-stats', () => {
  describe('lightConeLevelScale', () => {
    it('is 1 at max level and when the level is unknown', () => {
      expect(lightConeLevelScale(80)).toBe(1);
      expect(lightConeLevelScale(null)).toBe(1);
      expect(lightConeLevelScale(undefined)).toBe(1);
    });

    it('follows the game curve inside an ascension phase', () => {
      expect(lightConeLevelScale(1)).toBeCloseTo(1 / 22.05);
      expect(lightConeLevelScale(55)).toBeCloseTo((7 + 0.15 * 54) / 22.05);
    });

    it('assumes the cone is ascended at an ascension boundary', () => {
      expect(lightConeLevelScale(20)).toBeCloseTo((2.2 + 0.15 * 19) / 22.05);
      expect(lightConeLevelScale(70)).toBeCloseTo((10.2 + 0.15 * 69) / 22.05);
    });

    it('clamps levels outside 1..80', () => {
      expect(lightConeLevelScale(0)).toBe(lightConeLevelScale(1));
      expect(lightConeLevelScale(95)).toBe(1);
    });
  });

  describe('resolveLightConeBaseStats', () => {
    it('returns the max-level stats at level 80', () => {
      expect(resolveLightConeBaseStats(IN_THE_NIGHT, 80)).toEqual({
        hp: 1058,
        atk: 582,
        def: 463,
      });
    });

    it('matches the game value at level 1', () => {
      expect(resolveLightConeBaseStats(IN_THE_NIGHT, 1)?.atk).toBeCloseTo(
        26.4,
        1,
      );
    });

    it('returns null when the cone has no base stats', () => {
      expect(
        resolveLightConeBaseStats(
          { baseHp: null, baseAtk: 476, baseDef: 330 },
          80,
        ),
      ).toBeNull();
    });
  });
});
