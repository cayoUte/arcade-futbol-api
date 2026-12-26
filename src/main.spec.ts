import { Controller, Get, INestApplication, Module, Req } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from './main';

interface RequestWithCookies extends Request {
  cookies?: Record<string, string>;
}

@Controller('cookies')
class CookiesProbeController {
  @Get()
  read(@Req() req: RequestWithCookies): { refresh: string | null } {
    return { refresh: req.cookies?.refresh ?? null };
  }
}

@Module({ controllers: [CookiesProbeController] })
class CookiesProbeModule {}

describe('configureApp', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CookiesProbeModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('registra cookie-parser y mantiene el prefijo /api', async () => {
    await request(app.getHttpServer())
      .get('/api/cookies')
      .set('Cookie', 'refresh=abc123; otra=valor')
      .expect(200)
      .expect({ refresh: 'abc123' });
  });
});
