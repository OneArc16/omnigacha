import { Injectable } from '@nestjs/common';
import { CatalogStatus, RelicSetType, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  mergeRecentChanges,
  RecentChange,
  RecentChangeKind,
} from './recent-changes';

const RECENT_CHANGES_LIMIT = 10;

const LATEST_FIRST = {
  select: { id: true, name: true, updatedAt: true },
  orderBy: { updatedAt: 'desc' },
  take: RECENT_CHANGES_LIMIT,
} as const;

const RELIC_KIND: Record<RelicSetType, RecentChangeKind> = {
  [RelicSetType.ARTIFACT]: 'ARTIFACT',
  [RelicSetType.ORNAMENT]: 'ORNAMENT',
};

type ChangedRow = Omit<RecentChange, 'kind'>;

const asChanges = (kind: RecentChangeKind, rows: ChangedRow[]) =>
  rows.map((row): RecentChange => ({ kind, ...row }));

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const [
      totalUsers,
      totalActiveAdmins,
      totalCharacters,
      draftCharacters,
      totalLightCones,
      draftLightCones,
      totalRelicSets,
      draftRelicSets,
      totalMediaAssets,
    ] = await this.prisma.$transaction([
      this.prisma.user.count(),
      this.prisma.user.count({
        where: { role: UserRole.ADMIN, isActive: true },
      }),
      this.prisma.character.count(),
      this.prisma.character.count({
        where: { status: CatalogStatus.DRAFT },
      }),
      this.prisma.lightCone.count(),
      this.prisma.lightCone.count({
        where: { status: CatalogStatus.DRAFT },
      }),
      this.prisma.relicSet.count(),
      this.prisma.relicSet.count({
        where: { status: CatalogStatus.DRAFT },
      }),
      this.prisma.mediaAsset.count(),
    ]);

    return {
      totalUsers,
      totalActiveAdmins,
      totalCharacters,
      draftCharacters,
      totalLightCones,
      draftLightCones,
      totalRelicSets,
      draftRelicSets,
      totalMediaAssets,
    };
  }

  /** Latest updated users and catalog entries, newest first. */
  async getRecentChanges(): Promise<RecentChange[]> {
    const [users, characters, lightCones, relicSets] =
      await this.prisma.$transaction([
        this.prisma.user.findMany(LATEST_FIRST),
        this.prisma.character.findMany(LATEST_FIRST),
        this.prisma.lightCone.findMany(LATEST_FIRST),
        this.prisma.relicSet.findMany({
          ...LATEST_FIRST,
          select: { ...LATEST_FIRST.select, type: true },
        }),
      ]);

    return mergeRecentChanges(
      [
        asChanges('USER', users),
        asChanges('CHARACTER', characters),
        asChanges('LIGHT_CONE', lightCones),
        relicSets.map(({ type, ...row }) => ({
          kind: RELIC_KIND[type],
          ...row,
        })),
      ],
      RECENT_CHANGES_LIMIT,
    );
  }
}
