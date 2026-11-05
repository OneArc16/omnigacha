import type { Prisma } from '@prisma/client';
import {
  type LightConeBaseStats,
  resolveLightConeBaseStats,
} from '../analysis/light-cone-base-stats';
import {
  buildCharacterDefaultStats,
  buildCharacterStatSources,
  type CharacterStatKey,
  type CharacterStatMap,
  type CharacterStatSourceMap,
  mergeCharacterStats,
  normalizeUserStatsMap,
  parseCharacterStatSources,
  pickUserProvidedStats,
} from './character-catalog';

// The stored fields of a roster entry: only the stats the user provided and
// their sources (`user_input` / `legacy_migrated`).
export type StoredUserStatsInput = {
  stats: Prisma.JsonValue | null;
  statSources: unknown;
};

// The fields of a roster entry (UserCharacter row with its character and
// equipped catalog cone) that decide its effective stats.
export type RosterEntryStatsInput = StoredUserStatsInput & {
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
};

export type StoredUserStats = {
  stats: CharacterStatMap;
  statSources: CharacterStatSourceMap;
};

export type RosterEntryStats = {
  stats: CharacterStatMap;
  // Complete map: the stored source of each user-provided stat and
  // `catalog_default` for every stat derived from the catalog.
  statSources: CharacterStatSourceMap;
  // Equipped catalog cone base stats at its level; null without a catalog cone
  // or when the cone has no known base stats.
  lightConeBaseStats: LightConeBaseStats | null;
};

// Effective stats of a roster entry: catalog defaults (character base + equipped
// cone base, then % traces) overridden by the values the user provided. User
// panel values already include the cone, so they are kept as stored.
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
  const userStats = readStoredUserStats(entry);
  const defaultSources = buildCharacterStatSources(defaultStats, null);
  for (const statKey of Object.keys(userStats.stats) as CharacterStatKey[]) {
    delete defaultSources[statKey];
  }

  return {
    stats: mergeCharacterStats(defaultStats, userStats.stats),
    statSources: { ...defaultSources, ...userStats.statSources },
    lightConeBaseStats,
  };
}

// The user-provided stats stored for an entry with their sources. Rows saved
// before catalog defaults stopped being persisted may still carry
// `catalog_default` snapshots; those are dropped so fresh defaults apply on
// read and writes never carry them forward. Values stored without a source are
// user-provided.
export function readStoredUserStats(
  entry: StoredUserStatsInput,
): StoredUserStats {
  const storedSources = parseCharacterStatSources(entry.statSources);
  const stats = pickUserProvidedStats(
    parseStoredStats(entry.stats),
    storedSources,
  );
  const statSources: CharacterStatSourceMap = {};
  for (const statKey of Object.keys(stats) as CharacterStatKey[]) {
    const source = storedSources[statKey];
    if (source) {
      statSources[statKey] = source;
    }
  }

  return { stats, statSources };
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
