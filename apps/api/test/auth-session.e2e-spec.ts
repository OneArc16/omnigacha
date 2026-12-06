import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  deleteTestUser,
  registerAdminAndLogin,
  registerAndLogin,
  TestSession,
} from './helpers/auth.helper';

/**
 * An access token proves who the caller is, not what they may still do:
 * every authenticated request must reflect the user's current state in the
 * database (active flag and role), not the state at the time of signing.
 */
describe('Access token reflects the live user state (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const httpApp = () => app.getHttpAdapter().getInstance() as App;
  const createdUserIds: number[] = [];

  const track = (session: TestSession) => {
    createdUserIds.push(session.userId);
    return session;
  };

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
  });

  afterAll(async () => {
    for (const userId of createdUserIds) {
      await deleteTestUser(prisma, userId);
    }
    await app.close();
  });

  it('accepts the token of an active user', async () => {
    const user = track(await registerAndLogin(httpApp, 'session-active'));

    await request(httpApp())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(200);
  });

  it('rejects the token of a user deactivated after login (401)', async () => {
    const user = track(await registerAndLogin(httpApp, 'session-deactivated'));

    await prisma.user.update({
      where: { id: user.userId },
      data: { isActive: false },
    });

    await request(httpApp())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(401);
  });

  it('rejects the token of a user deleted after login (401)', async () => {
    const user = await registerAndLogin(httpApp, 'session-deleted');

    await deleteTestUser(prisma, user.userId);

    await request(httpApp())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(401);
  });

  it('denies admin routes to an admin demoted after login (403)', async () => {
    const admin = track(
      await registerAdminAndLogin(httpApp, prisma, 'session-demoted'),
    );

    await prisma.user.update({
      where: { id: admin.userId },
      data: { role: 'USER' },
    });

    await request(httpApp())
      .get('/admin/users')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .expect(403);
  });

  it('grants admin routes to a user promoted after login, without re-login', async () => {
    const user = track(await registerAndLogin(httpApp, 'session-promoted'));

    await prisma.user.update({
      where: { id: user.userId },
      data: { role: 'ADMIN' },
    });

    await request(httpApp())
      .get('/admin/users')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(200);
  });
});
