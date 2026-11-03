export type LightConeBaseStats = {
  hp: number;
  atk: number;
  def: number;
};

const MAX_LEVEL = 80;
// Light cone base stats grow with the same curve for every cone (game data from
// StarRailRes `light_cone_promotions`): stat(L) = Lv1 stat × (factor[phase] + 0.15 × (L − 1)).
const ASCENSION_MAX_LEVELS = [20, 30, 40, 50, 60, 70, 80];
const ASCENSION_BASE_FACTORS = [1, 2.2, 3.8, 5.4, 7, 8.6, 10.2];
const LEVEL_STEP_FACTOR = 0.15;

function levelFactor(level: number): number {
  // At a boundary level (20, 30, …) the cone is assumed already ascended.
  const phase = ASCENSION_MAX_LEVELS.findIndex((maxLevel) => level < maxLevel);
  const ascension = phase === -1 ? ASCENSION_MAX_LEVELS.length - 1 : phase;
  return ASCENSION_BASE_FACTORS[ascension] + LEVEL_STEP_FACTOR * (level - 1);
}

const MAX_LEVEL_FACTOR = levelFactor(MAX_LEVEL);

// Share of the max-level (Lv80) base stats a cone has at the given level.
export function lightConeLevelScale(level?: number | null): number {
  const normalizedLevel = Math.min(
    MAX_LEVEL,
    Math.max(1, Math.trunc(level ?? MAX_LEVEL)),
  );
  return levelFactor(normalizedLevel) / MAX_LEVEL_FACTOR;
}

export function resolveLightConeBaseStats(
  lightCone: {
    baseHp: number | null;
    baseAtk: number | null;
    baseDef: number | null;
  },
  level?: number | null,
): LightConeBaseStats | null {
  const { baseHp, baseAtk, baseDef } = lightCone;
  if (baseHp == null || baseAtk == null || baseDef == null) {
    return null;
  }

  const scale = lightConeLevelScale(level);
  return { hp: baseHp * scale, atk: baseAtk * scale, def: baseDef * scale };
}
