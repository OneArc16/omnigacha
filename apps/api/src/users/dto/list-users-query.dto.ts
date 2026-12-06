import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { UserRole } from '@prisma/client';
import { CursorPaginationQueryDto } from '../../common/dto/cursor-pagination-query.dto';

/**
 * Query strings carry booleans as text. `@Type(() => Boolean)` would turn
 * "false" into `true`, so only the literal words are mapped; anything else
 * is left as-is for `@IsBoolean` to reject.
 */
const parseBooleanParam = ({ value }: { value: unknown }) => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export class ListUsersQueryDto extends CursorPaginationQueryDto {
  @IsOptional()
  @Type(() => String)
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @Transform(parseBooleanParam)
  @IsBoolean()
  isActive?: boolean;
}
