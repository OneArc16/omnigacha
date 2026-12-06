import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { randomUUID } from 'crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  deleteTestUser,
  registerAdminAndLogin,
  TestSession,
} from './helpers/auth.helper';

type RecentChangeRecord = {
  kind: string;
  id: number;
  name: string;
  updatedAt: string;
};

describe('Admin dashboard recent changes (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const httpApp = () => app.getHttpAdapter().getInstance() as App;

  let admin: TestSession;
  let managedUserId: number | null = null;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    admin = await registerAdminAndLogin(httpApp, prisma, 'dashboard-admin');
  });

  afterAll(async () => {
    await deleteTestUser(prisma, managedUserId);
    await deleteTestUser(prisma, admin?.userId);
    await app.close();
  });

  it('lists the latest changes across entities, newest first', async () => {
    const createResponse = await request(httpApp())
      .post('/admin/users')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        name: 'Recently Changed',
        email: `recent-change_${randomUUID().slice(0, 8)}@omnigacha.dev`,
        password: 'RecentPass_1234',
      })
      .expect(201);
    managedUserId = (createResponse.body as { id: number }).id;

    const response = await request(httpApp())
      .get('/admin/dashboard/recent-changes')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .expect(200);

    const changes = response.body as RecentChangeRecord[];
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.length).toBeLessThanOrEqual(10);
    const userChange = changes.find(
      (change) => change.kind === 'USER' && change.id === managedUserId,
    );
    expect(userChange?.name).toBe('Recently Changed');
    expect(Number.isNaN(Date.parse(userChange?.updatedAt ?? ''))).toBe(false);

    const timestamps = changes.map(({ updatedAt }) => Date.parse(updatedAt));
    expect(timestamps).toEqual([...timestamps].sort((a, b) => b - a));
  });
});
