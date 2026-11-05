import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min, ValidateNested } from 'class-validator';
import { UserCharacterStatsDto } from './user-character-stats.dto';

export class CreateUserCharacterDto {
  @IsInt()
  @Min(1)
  characterId!: number;

  @IsInt()
  @Min(1)
  level!: number;

  @IsInt()
  @Min(0)
  eidolon!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  lightConeId?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  lightConeLevel?: number | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => UserCharacterStatsDto)
  stats?: UserCharacterStatsDto;
}
