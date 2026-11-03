import {
  LightConeEffectCondition,
  LightConeEffectScaling,
  LightConeEffectStat,
  LightConeEffectTarget,
} from '@prisma/client';
import {
  AnalysisOffenseModifiers,
  EMPTY_ANALYSIS_OFFENSE_MODIFIERS,
} from './types';

export type LightConeEffectInput = {
  stat: LightConeEffectStat;
  condition: LightConeEffectCondition;
  target: LightConeEffectTarget;
  // One value per superimposition, S1..S5; per point of `scalesWith` when set.
  values: number[];
  scalesWith?: LightConeEffectScaling | null;
  scalingCap?: number | null;
};

export type LightConeWearer = {
  path: string;
  baseSpeed: number;
  // null when the character has no Energy (e.g. Castorice).
  maxEnergy: number | null;
};

type EquippedLightCone = {
  name: string;
  path: string;
  rarity: number;
  level?: number | null;
  // Catalog cones always carry an array (possibly empty when nothing in the
  // passive affects outgoing damage); null/undefined means a cone outside the catalog.
  effects?: LightConeEffectInput[] | null;
  // True when the cone's real base HP/ATK/DEF were added to the wearer stats;
  // otherwise its base stats are approximated with a generic ATK%.
  hasRealBaseStats?: boolean;
};

// Share of the fight a triggered, stacking or ability-scoped effect is assumed active.
export const CONDITIONAL_EFFECT_UPTIME = 0.5;

const WEARER_AFFECTING_TARGETS = new Set<LightConeEffectTarget>([
  LightConeEffectTarget.WEARER,
  LightConeEffectTarget.ALL_ALLIES,
  LightConeEffectTarget.ENEMIES,
]);

// SPEED_PERCENT is handled apart because it scales with the wearer base speed.
// Stats missing here are stored in the catalog but not modeled by the engine yet.
const MODIFIER_KEY_BY_STAT: Partial<
  Record<LightConeEffectStat, keyof AnalysisOffenseModifiers>
> = {
  [LightConeEffectStat.ATK_PERCENT]: 'atkPercent',
  [LightConeEffectStat.CRIT_RATE]: 'critRateFlat',
  [LightConeEffectStat.CRIT_DAMAGE]: 'critDamageFlat',
  [LightConeEffectStat.SPEED_FLAT]: 'speedFlat',
  [LightConeEffectStat.DMG_BONUS]: 'dmgBonus',
  [LightConeEffectStat.VULNERABILITY]: 'dmgBonus',
  [LightConeEffectStat.DOT_BONUS]: 'dotBonus',
  [LightConeEffectStat.DEF_IGNORE]: 'defIgnore',
  [LightConeEffectStat.DEF_REDUCTION]: 'defIgnore',
  [LightConeEffectStat.RES_PEN]: 'resPen',
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function mergeModifiers(
  base: AnalysisOffenseModifiers,
  extra: Partial<AnalysisOffenseModifiers>,
): AnalysisOffenseModifiers {
  return {
    atkPercent: base.atkPercent + (extra.atkPercent ?? 0),
    critRateFlat: base.critRateFlat + (extra.critRateFlat ?? 0),
    critDamageFlat: base.critDamageFlat + (extra.critDamageFlat ?? 0),
    speedFlat: base.speedFlat + (extra.speedFlat ?? 0),
    dmgBonus: base.dmgBonus + (extra.dmgBonus ?? 0),
    dotBonus: base.dotBonus + (extra.dotBonus ?? 0),
    defIgnore: base.defIgnore + (extra.defIgnore ?? 0),
    resPen: base.resPen + (extra.resPen ?? 0),
  };
}

function rarityMultiplier(rarity: number): number {
  if (rarity >= 5) return 1;
  if (rarity === 4) return 0.84;
  return 0.72;
}

function levelMultiplier(level: number | null | undefined): number {
  const normalized = clamp((level ?? 80) / 80, 0.2, 1);
  return 0.65 + normalized * 0.35;
}

function baseAtkPassive(rarity: number): number {
  if (rarity >= 5) return 0.16;
  if (rarity === 4) return 0.11;
  return 0.07;
}

function pathAbilityBaseline(path: string): Partial<AnalysisOffenseModifiers> {
  const normalized = path.toLowerCase();

  if (normalized === 'nihility') {
    return {
      dmgBonus: 0.1,
      dotBonus: 0.14,
      atkPercent: 0.04,
    };
  }

  if (normalized === 'harmony') {
    return {
      dmgBonus: 0.06,
      speedFlat: 3,
      atkPercent: 0.03,
    };
  }

  if (normalized === 'hunt') {
    return {
      critRateFlat: 0.08,
      critDamageFlat: 0.14,
      dmgBonus: 0.07,
    };
  }

  if (normalized === 'destruction') {
    return {
      atkPercent: 0.1,
      dmgBonus: 0.08,
    };
  }

  if (normalized === 'erudition') {
    return {
      dmgBonus: 0.12,
      atkPercent: 0.05,
    };
  }

  if (normalized === 'preservation') {
    return {
      dmgBonus: 0.03,
      defIgnore: 0.02,
    };
  }

  if (normalized === 'abundance') {
    return {
      dmgBonus: 0.04,
      speedFlat: 2,
    };
  }

  return {};
}

// How many points of the scaling attribute count, up to the effect cap.
function scalingPoints(
  effect: LightConeEffectInput,
  wearer: LightConeWearer,
): number {
  if (!effect.scalesWith) {
    return 1;
  }

  const cap = effect.scalingCap ?? Number.POSITIVE_INFINITY;
  return Math.min(wearer.maxEnergy ?? 0, cap);
}

function effectValueAt(
  effect: LightConeEffectInput,
  superimposition: number,
  wearer: LightConeWearer,
): number {
  const index = clamp(Math.trunc(superimposition), 1, effect.values.length) - 1;
  const value = (effect.values[index] ?? 0) * scalingPoints(effect, wearer);
  return effect.condition === LightConeEffectCondition.CONDITIONAL
    ? value * CONDITIONAL_EFFECT_UPTIME
    : value;
}

function effectModifierDelta(
  effect: LightConeEffectInput,
  value: number,
  wearer: LightConeWearer,
): Partial<AnalysisOffenseModifiers> {
  if (effect.stat === LightConeEffectStat.SPEED_PERCENT) {
    return { speedFlat: value * wearer.baseSpeed };
  }

  const modifierKey = MODIFIER_KEY_BY_STAT[effect.stat];
  return modifierKey ? { [modifierKey]: value } : {};
}

function structuredEffectModifiers(
  effects: LightConeEffectInput[],
  superimposition: number,
  wearer: LightConeWearer,
): AnalysisOffenseModifiers {
  return effects
    .filter((effect) => WEARER_AFFECTING_TARGETS.has(effect.target))
    .reduce(
      (total, effect) =>
        mergeModifiers(
          total,
          effectModifierDelta(
            effect,
            effectValueAt(effect, superimposition, wearer),
            wearer,
          ),
        ),
      { ...EMPTY_ANALYSIS_OFFENSE_MODIFIERS },
    );
}

function scaleModifierSet(
  modifiers: Partial<AnalysisOffenseModifiers>,
  scale: number,
): Partial<AnalysisOffenseModifiers> {
  return {
    atkPercent: (modifiers.atkPercent ?? 0) * scale,
    critRateFlat: (modifiers.critRateFlat ?? 0) * scale,
    critDamageFlat: (modifiers.critDamageFlat ?? 0) * scale,
    speedFlat: (modifiers.speedFlat ?? 0) * scale,
    dmgBonus: (modifiers.dmgBonus ?? 0) * scale,
    dotBonus: (modifiers.dotBonus ?? 0) * scale,
    defIgnore: (modifiers.defIgnore ?? 0) * scale,
    resPen: (modifiers.resPen ?? 0) * scale,
  };
}

function coneScale(lightCone: Pick<EquippedLightCone, 'rarity' | 'level'>) {
  return levelMultiplier(lightCone.level) * rarityMultiplier(lightCone.rarity);
}

// Rough ATK% stand-in for the base stats of a cone without real base stats.
function baseAtkModifiers(
  lightCone: Pick<EquippedLightCone, 'rarity' | 'level'>,
): AnalysisOffenseModifiers {
  return mergeModifiers(EMPTY_ANALYSIS_OFFENSE_MODIFIERS, {
    atkPercent: baseAtkPassive(lightCone.rarity) * coneScale(lightCone),
  });
}

// Generic passive estimate for a cone outside the catalog (free-text name or target fallback).
function pathPassiveEstimate(
  lightCone: Pick<EquippedLightCone, 'path' | 'rarity' | 'level'>,
): Partial<AnalysisOffenseModifiers> {
  return scaleModifierSet(
    pathAbilityBaseline(lightCone.path),
    coneScale(lightCone),
  );
}

export function resolveEquippedLightConeModifiers(input: {
  wearer: LightConeWearer;
  lightCone: EquippedLightCone | null;
  superimposition?: number;
}): AnalysisOffenseModifiers {
  const { lightCone, wearer } = input;
  if (!lightCone) {
    return { ...EMPTY_ANALYSIS_OFFENSE_MODIFIERS };
  }

  // Real base stats already live in the wearer stats; otherwise estimate them.
  const baseStatsModifiers = lightCone.hasRealBaseStats
    ? { ...EMPTY_ANALYSIS_OFFENSE_MODIFIERS }
    : baseAtkModifiers(lightCone);

  // The passive only works for characters of the cone's path.
  if (lightCone.path.toLowerCase() !== wearer.path.toLowerCase()) {
    return baseStatsModifiers;
  }

  // Cones outside the catalog have no effect data: estimate their passive too.
  const passiveModifiers = lightCone.effects
    ? structuredEffectModifiers(
        lightCone.effects,
        input.superimposition ?? 1,
        wearer,
      )
    : pathPassiveEstimate(lightCone);

  return mergeModifiers(baseStatsModifiers, passiveModifiers);
}

export function buildFallbackPathConeModifiers(
  characterPath: string,
): AnalysisOffenseModifiers {
  const genericCone = { path: characterPath, rarity: 4, level: 80 };
  return mergeModifiers(
    baseAtkModifiers(genericCone),
    pathPassiveEstimate(genericCone),
  );
}
