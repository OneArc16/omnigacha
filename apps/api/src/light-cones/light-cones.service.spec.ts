import { CatalogStatus } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLightConeDto } from './dto/create-light-cone.dto';
import { UpdateLightConeDto } from './dto/update-light-cone.dto';
import { LightConesService } from './light-cones.service';

const CREATED_AT = new Date('2026-11-01T00:00:00.000Z');

const CURRENT = {
  name: 'In the Night',
  slug: 'in-the-night',
  path: 'Hunt',
  rarity: 5,
  baseHp: 1058,
  baseAtk: 582,
  baseDef: 463,
  effectDescription: 'Increases the wearer CRIT Rate by 18%.',
  status: CatalogStatus.PUBLISHED,
  splashArtAssetId: null,
};

function createService() {
  const echoRow = ({ data }: { data: Record<string, unknown> }) =>
    Promise.resolve({
      id: 7,
      ...CURRENT,
      ...data,
      splashArtAsset: null,
      effects: [],
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
    });
  const prisma = {
    lightCone: {
      findUnique: jest.fn((args: { where: { id?: number } }) =>
        Promise.resolve(args.where.id ? CURRENT : null),
      ),
      create: jest.fn(echoRow),
      update: jest.fn(echoRow),
    },
  };
  const service = new LightConesService(prisma as unknown as PrismaService);
  return { service, prisma };
}

async function validationErrors(
  dtoClass: typeof CreateLightConeDto | typeof UpdateLightConeDto,
  plain: Record<string, unknown>,
) {
  const errors = await validate(plainToInstance(dtoClass, plain));
  return errors.map((error) => error.property);
}

describe('LightConesService', () => {
  describe('DTO validation', () => {
    const VALID_CREATE = { name: 'New Cone', path: 'Hunt', rarity: 4 };

    it('accepts optional integer base stats ≥ 1', async () => {
      await expect(
        validationErrors(CreateLightConeDto, {
          ...VALID_CREATE,
          baseHp: 952,
          baseAtk: 476,
          baseDef: 330,
        }),
      ).resolves.toEqual([]);
      await expect(
        validationErrors(CreateLightConeDto, VALID_CREATE),
      ).resolves.toEqual([]);
    });

    it('rejects base stats below 1 or not integers', async () => {
      await expect(
        validationErrors(CreateLightConeDto, {
          ...VALID_CREATE,
          baseHp: 0,
          baseAtk: 476.5,
          baseDef: '330',
        }),
      ).resolves.toEqual(['baseHp', 'baseAtk', 'baseDef']);
      await expect(
        validationErrors(UpdateLightConeDto, { baseAtk: -1 }),
      ).resolves.toEqual(['baseAtk']);
    });
  });

  it('creates a cone with the given base stats and returns them', async () => {
    const { service, prisma } = createService();

    const created = await service.create({
      name: 'New Cone',
      path: 'Hunt',
      rarity: 4,
      baseHp: 952,
      baseAtk: 476,
      baseDef: 330,
    });

    expect(prisma.lightCone.create.mock.calls[0][0].data).toMatchObject({
      baseHp: 952,
      baseAtk: 476,
      baseDef: 330,
    });
    expect(created).toMatchObject({ baseHp: 952, baseAtk: 476, baseDef: 330 });
  });

  it('creates a cone without base stats as null', async () => {
    const { service, prisma } = createService();

    await service.create({ name: 'New Cone', path: 'Hunt', rarity: 4 });

    expect(prisma.lightCone.create.mock.calls[0][0].data).toMatchObject({
      baseHp: null,
      baseAtk: null,
      baseDef: null,
    });
  });

  it('updates only the base stats that were sent', async () => {
    const { service, prisma } = createService();

    await service.update(7, { baseAtk: 600 });

    expect(prisma.lightCone.update.mock.calls[0][0].data).toMatchObject({
      baseHp: 1058,
      baseAtk: 600,
      baseDef: 463,
    });
  });

  it('keeps the previous fields when an update sends no base stats', async () => {
    const { service, prisma } = createService();

    await service.update(7, { rarity: 4 });

    expect(prisma.lightCone.update.mock.calls[0][0].data).toEqual({
      ...CURRENT,
      rarity: 4,
    });
  });
});
