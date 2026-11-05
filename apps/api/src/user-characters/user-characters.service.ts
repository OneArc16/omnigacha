import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  buildCharacterStatSources,
  type CharacterStatMap,
  type CharacterStatSourceMap,
  mergeCharacterStats,
  normalizeUserStatsMap,
} from '../characters/character-catalog';
import {
  readStoredUserStats,
  resolveRosterEntryStats,
  type StoredUserStats,
} from '../characters/roster-entry-stats';
import {
  characterCatalogInclude,
  mapCharacterCatalogRow,
} from '../characters/character-presenter';
import { paginateByCursor } from '../common/cursor-pagination';
import { CursorPaginationQueryDto } from '../common/dto/cursor-pagination-query.dto';
import { handlePrismaError } from '../common/prisma-errors';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserCharacterDto } from './dto/create-user-character.dto';
import { UpdateUserCharacterDto } from './dto/update-user-character.dto';

const userCharacterInclude = {
  user: { select: { id: true, name: true, email: true } },
  character: {
    include: characterCatalogInclude,
  },
  lightCone: {
    select: {
      id: true,
      name: true,
      path: true,
      rarity: true,
      baseHp: true,
      baseAtk: true,
      baseDef: true,
    },
  },
} satisfies Prisma.UserCharacterInclude;

type UserCharacterRow = Prisma.UserCharacterGetPayload<{
  include: typeof userCharacterInclude;
}>;

@Injectable()
export class UserCharactersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, dto: CreateUserCharacterDto) {
    try {
      await this.assertLightConeCompatibility(
        dto.characterId,
        dto.lightConeId ?? null,
      );

      const statsData = this.resolveStatsForCreate(dto);

      const created = await this.prisma.userCharacter.create({
        data: {
          userId,
          characterId: dto.characterId,
          level: dto.level,
          eidolon: dto.eidolon,
          lightConeId: dto.lightConeId ?? null,
          lightConeLevel: dto.lightConeId ? (dto.lightConeLevel ?? null) : null,
          ...statsData,
        },
        include: userCharacterInclude,
      });

      return this.mapUserCharacterRow(created);
    } catch (error) {
      handlePrismaError(error, 'UserCharacter');
    }
  }

  async findAll(userId: number, query: CursorPaginationQueryDto) {
    const limit = query.limit ?? 20;
    const rows = await this.prisma.userCharacter.findMany({
      where: { userId },
      include: userCharacterInclude,
      orderBy: { id: 'asc' },
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      take: limit + 1,
    });

    return paginateByCursor(
      rows.map((row) => this.mapUserCharacterRow(row)),
      limit,
    );
  }

  async findOne(userId: number, id: number) {
    const record = await this.findRawOne(userId, id);
    return this.mapUserCharacterRow(record);
  }

  async update(userId: number, id: number, dto: UpdateUserCharacterDto) {
    try {
      const existing = await this.findRawOne(userId, id);
      const nextCharacterId = dto.characterId ?? existing.characterId;
      const nextLightConeId =
        dto.lightConeId === undefined ? existing.lightConeId : dto.lightConeId;
      const nextLightConeLevel =
        nextLightConeId == null
          ? null
          : dto.lightConeLevel === undefined
            ? existing.lightConeLevel
            : dto.lightConeLevel;

      await this.assertLightConeCompatibility(
        nextCharacterId,
        nextLightConeId ?? null,
      );

      const statsData = this.resolveStatsForUpdate(
        existing,
        nextCharacterId,
        dto,
      );

      const updated = await this.prisma.userCharacter.update({
        where: { id },
        data: {
          characterId: nextCharacterId,
          level: dto.level ?? existing.level,
          eidolon: dto.eidolon ?? existing.eidolon,
          lightConeId: nextLightConeId ?? null,
          lightConeLevel: nextLightConeLevel ?? null,
          ...statsData,
        },
        include: userCharacterInclude,
      });

      return this.mapUserCharacterRow(updated);
    } catch (error) {
      handlePrismaError(error, 'UserCharacter');
    }
  }

  async remove(userId: number, id: number) {
    try {
      await this.findRawOne(userId, id);
      await this.prisma.userCharacter.delete({ where: { id } });
      return { success: true };
    } catch (error) {
      handlePrismaError(error, 'UserCharacter');
    }
  }

  private async findRawOne(userId: number, id: number) {
    const record = await this.prisma.userCharacter.findFirst({
      where: { id, userId },
      include: userCharacterInclude,
    });

    if (!record) {
      throw new NotFoundException('UserCharacter not found');
    }

    return record;
  }

  private mapUserCharacterRow(row: UserCharacterRow) {
    const character = mapCharacterCatalogRow(row.character);
    const { stats, statSources, lightConeBaseStats } =
      resolveRosterEntryStats(row);

    return {
      id: row.id,
      userId: row.userId,
      characterId: row.characterId,
      lightConeId: row.lightConeId,
      lightConeName: row.lightConeName,
      lightConeLevel: row.lightConeLevel,
      level: row.level,
      eidolon: row.eidolon,
      stats,
      statSources,
      lightCone: row.lightCone,
      lightConeStats: lightConeBaseStats
        ? {
            hp: Math.round(lightConeBaseStats.hp),
            atk: Math.round(lightConeBaseStats.atk),
            def: Math.round(lightConeBaseStats.def),
          }
        : null,
      character,
    };
  }

  // Only the stats the user provided are stored; catalog defaults are derived
  // on read. Create stores the request overrides as user_input.
  private resolveStatsForCreate(dto: CreateUserCharacterDto) {
    const overrideStats = this.extractStatsOverride(dto);

    return this.toPersistenceStats(
      overrideStats,
      buildCharacterStatSources({}, overrideStats, 'user_input'),
    );
  }

  // Same character: overrides merge into the stored user stats. Changed
  // character: the previous user stats no longer apply, so only the request
  // overrides are stored.
  private resolveStatsForUpdate(
    existing: UserCharacterRow,
    nextCharacterId: number,
    dto: UpdateUserCharacterDto,
  ) {
    const overrideStats = this.extractStatsOverride(dto);
    const stored: StoredUserStats =
      nextCharacterId === existing.characterId
        ? readStoredUserStats(existing)
        : { stats: {}, statSources: {} };

    return this.toPersistenceStats(
      mergeCharacterStats(stored.stats, overrideStats),
      {
        ...stored.statSources,
        ...buildCharacterStatSources({}, overrideStats, 'user_input'),
      },
    );
  }

  private extractStatsOverride(
    dto: Partial<CreateUserCharacterDto>,
  ): CharacterStatMap {
    return dto.stats ? normalizeUserStatsMap(dto.stats) : {};
  }

  private toPersistenceStats(
    stats: CharacterStatMap,
    statSources: CharacterStatSourceMap,
  ) {
    return {
      stats: stats as Prisma.InputJsonValue,
      statSources: statSources as Prisma.InputJsonValue,
    };
  }

  private async assertLightConeCompatibility(
    characterId: number,
    lightConeId: number | null,
  ) {
    const character = await this.prisma.character.findUnique({
      where: { id: characterId },
      select: { id: true, path: true, name: true },
    });

    if (!character) {
      throw new NotFoundException('Character not found');
    }

    if (lightConeId == null) {
      return;
    }

    const lightCone = await this.prisma.lightCone.findUnique({
      where: { id: lightConeId },
      select: { id: true, path: true, name: true },
    });

    if (!lightCone) {
      throw new NotFoundException('LightCone not found');
    }

    if (character.path !== lightCone.path) {
      throw new BadRequestException(
        `${lightCone.name} solo es compatible con personajes de la vía ${lightCone.path}.`,
      );
    }
  }
}
