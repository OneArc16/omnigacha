import { mergeRecentChanges, RecentChange } from './recent-changes';

const change = (
  kind: RecentChange['kind'],
  id: number,
  updatedAt: string,
): RecentChange => ({
  kind,
  id,
  name: `${kind}-${id}`,
  updatedAt: new Date(updatedAt),
});

describe('mergeRecentChanges', () => {
  it('interleaves every source by most recent update first', () => {
    const merged = mergeRecentChanges(
      [
        [change('USER', 1, '2026-12-01T10:00:00Z')],
        [
          change('CHARACTER', 7, '2026-12-03T10:00:00Z'),
          change('CHARACTER', 8, '2026-11-30T10:00:00Z'),
        ],
        [change('ARTIFACT', 3, '2026-12-02T10:00:00Z')],
      ],
      10,
    );

    expect(merged.map(({ kind, id }) => `${kind}-${id}`)).toEqual([
      'CHARACTER-7',
      'ARTIFACT-3',
      'USER-1',
      'CHARACTER-8',
    ]);
  });

  it('keeps only the requested number of entries', () => {
    const merged = mergeRecentChanges(
      [
        [change('USER', 1, '2026-12-01T10:00:00Z')],
        [change('LIGHT_CONE', 2, '2026-12-02T10:00:00Z')],
        [change('ORNAMENT', 3, '2026-12-03T10:00:00Z')],
      ],
      2,
    );

    expect(merged.map(({ id }) => id)).toEqual([3, 2]);
  });

  it('returns an empty list when nothing changed', () => {
    expect(mergeRecentChanges([[], []], 10)).toEqual([]);
  });
});
