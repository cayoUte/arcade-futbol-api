import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { lastValueFrom, of } from 'rxjs';
import { ProvisioningInterceptor } from './provisioning.interceptor';
import { ProvisioningService } from './provisioning.service';

function createContext(user: { sub?: string } | undefined): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('ProvisioningInterceptor', () => {
  const userId = '11111111-1111-1111-1111-111111111111';
  let ensureUser: jest.Mock<Promise<void>, [string]>;
  let interceptor: ProvisioningInterceptor;
  let handle: jest.Mock;
  let next: CallHandler;

  beforeEach(async () => {
    ensureUser = jest
      .fn<Promise<void>, [string]>()
      .mockResolvedValue(undefined);
    const moduleRef = await Test.createTestingModule({
      providers: [
        ProvisioningInterceptor,
        { provide: ProvisioningService, useValue: { ensureUser } },
      ],
    }).compile();
    interceptor = moduleRef.get(ProvisioningInterceptor);
    handle = jest.fn(() => of('ok'));
    next = { handle };
  });

  it('sin request.user (ruta publica) no toca el aprovisionado ni la base', async () => {
    const result = await interceptor.intercept(createContext(undefined), next);

    expect(ensureUser).not.toHaveBeenCalled();
    expect(handle).toHaveBeenCalledTimes(1);
    await expect(lastValueFrom(result)).resolves.toBe('ok');
  });

  it('sin sub en el usuario tampoco aprovisiona', async () => {
    await interceptor.intercept(createContext({}), next);

    expect(ensureUser).not.toHaveBeenCalled();
    expect(handle).toHaveBeenCalledTimes(1);
  });

  it('con usuario autenticado aprovisiona con el sub del token', async () => {
    const result = await interceptor.intercept(
      createContext({ sub: userId }),
      next,
    );

    expect(ensureUser).toHaveBeenCalledWith(userId);
    expect(handle).toHaveBeenCalledTimes(1);
    await expect(lastValueFrom(result)).resolves.toBe('ok');
  });
});
