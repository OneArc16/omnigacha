import type { Prisma } from '@prisma/client';
import {
  type LightConeBaseStats,
  resolveLightConeBaseStats,
} from '../analysis/light-cone-base-stats';
import {
  buildCharacterDefaultStats,
  type CharacterStatKey,
  type CharacterStatMap,
  mergeCharacterStats,
  normalizeUserStatsMap,
  parseCharacterStatSources,
  pickUserProvidedStats,
} from './character-catalog';

// The fields of a roster entry (UserCharacter row with its character and
// equipped catalog cone) that decide its effective stats.
export type RosterEntryStatsInput = {
  character: Omit<
    Parameters<typeof buildCharacterDefaultStats>[0],
    'lightConeBaseStats'
  >;
  lightCone: {
    baseHp: number | null;
    baseAtk: number | null;
    baseDef: number | null;
  } | null;
  lightConeLevel: number | null;
  stats: Prisma.JsonValue | null;
  statSources: unknown;
  hp: number | null;
  atk: number;
  def: number | null;
  speed: number;
  critRate: number;
  critDamage: number;
  breakEffect: number | null;
  energyRegenRate: number | null;
  effectHitRate: number | null;
  effectRes: number | null;
  elementalDmgBonus: number | null;
};

export type RosterEntryStats = {
  stats: CharacterStatMap;
  // Equipped catalog cone base stats at its level; null without a catalog cone
  // or when the cone has no known base stats.
  lightConeBaseStats: LightConeBaseStats | null;
};

// Effective stats of a roster entry: catalog defaults (character base + equipped
// cone base, then % traces) overridden by the values the user provided. Stored
// `catalog_default` values are stale snapshots, so fresh defaults replace them;
// user panel values already include the cone, so they are kept as stored.
export function resolveRosterEntryStats(
  entry: RosterEntryStatsInput,
): RosterEntryStats {
  const lightConeBaseStats = entry.lightCone
    ? resolveLightConeBaseStats(entry.lightCone, entry.lightConeLevel)
    : null;
  const defaultStats = buildCharacterDefaultStats({
    ...entry.character,
    lightConeBaseStats,
  });
  const userStats = pickUserProvidedStats(
    { ...readLegacyStats(entry), ...parseStoredStats(entry.stats) },
    parseCharacterStatSources(entry.statSources),
  );

  return {
    stats: mergeCharacterStats(defaultStats, userStats),
    lightConeBaseStats,
  };
}

// Stats exactly as stored for the entry (cone-less catalog defaults filled with
// the stored values). Writes start from this snapshot so an update never bakes
// computed, cone-inclusive values into storage.
export function resolveStoredEntryStats(
  entry: RosterEntryStatsInput,
): CharacterStatMap {
  return mergeCharacterStats(buildCharacterDefaultStats(entry.character), {
    ...readLegacyStats(entry),
    ...parseStoredStats(entry.stats),
  });
}

function readLegacyStats(entry: RosterEntryStatsInput): CharacterStatMap {
  return normalizeUserStatsMap({
    hp: entry.hp ?? undefined,
    atk: entry.atk,
    def: entry.def ?? undefined,
    speed: entry.speed,
    crit_rate: entry.critRate,
    crit_damage: entry.critDamage,
    break_effect: entry.breakEffect ?? undefined,
    energy_regen_rate: entry.energyRegenRate ?? undefined,
    effect_hit_rate: entry.effectHitRate ?? undefined,
    effect_res: entry.effectRes ?? undefined,
    elemental_dmg_bonus: entry.elementalDmgBonus ?? undefined,
  });
}

function parseStoredStats(rawStats: Prisma.JsonValue | null): CharacterStatMap {
  if (!rawStats || typeof rawStats !== 'object' || Array.isArray(rawStats)) {
    return {};
  }

  const normalized: CharacterStatMap = {};
  for (const key of Object.keys(rawStats)) {
    const value = rawStats[key];
    if (typeof value !== 'number') {
      continue;
    }

    normalized[key as CharacterStatKey] = value;
  }

  return normalizeUserStatsMap(normalized);
}
