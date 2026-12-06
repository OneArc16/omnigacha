export type RecentChangeKind =
  | 'USER'
  | 'CHARACTER'
  | 'LIGHT_CONE'
  | 'ARTIFACT'
  | 'ORNAMENT';

export type RecentChange = {
  kind: RecentChangeKind;
  id: number;
  name: string;
  updatedAt: Date;
};

/**
 * Merges per-entity lists into one feed, most recently updated first.
 * Each source only needs its own top `limit` rows for the result to be exact.
 */
export function mergeRecentChanges(
  sources: RecentChange[][],
  limit: number,
): RecentChange[] {
  return sources
    .flat()
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, limit);
}
