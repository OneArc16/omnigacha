import { BadRequestException, type Type, ValidationPipe } from '@nestjs/common';
import { REMOVED_STAT_FIELDS } from '../../../test/helpers/roster-fixtures';
import { CreateUserCharacterDto } from './create-user-character.dto';
import { UpdateUserCharacterDto } from './update-user-character.dto';

// Same options as the global pipe in main.ts.
const pipe = new ValidationPipe({
  whitelist: true,
  transform: true,
  forbidNonWhitelisted: true,
});

const CREATE_BODY = { characterId: 1, level: 80, eidolon: 0 };

function validate(metatype: Type<unknown>, body: object) {
  return pipe.transform(body, { type: 'body', metatype });
}

describe.each([
  ['CreateUserCharacterDto', CreateUserCharacterDto, CREATE_BODY],
  ['UpdateUserCharacterDto', UpdateUserCharacterDto, {}],
])('%s', (_name, metatype, body) => {
  it('accepts stats through the stats object', async () => {
    const dto = (await validate(metatype, {
      ...body,
      stats: { atk: 2000, crit_rate: 0.6 },
    })) as CreateUserCharacterDto;

    expect(dto.stats).toEqual({ atk: 2000, crit_rate: 0.6 });
  });

  it.each(REMOVED_STAT_FIELDS)(
    'rejects the removed top-level field %s',
    async (field) => {
      await expect(
        validate(metatype, { ...body, [field]: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});
