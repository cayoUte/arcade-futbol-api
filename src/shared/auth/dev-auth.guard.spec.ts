import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DevAuthGuard } from './dev-auth.guard';
import type { JwtPayload } from './jwt-payload.interface';
import { Public } from './public.decorator';

interface DevRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: JwtPayload;
}

class ProtectedController {
  handler(this: void): void {}
}

class PublicMethodController {
  @Public()
  handler(this: void): void {}
}

@Public()
class PublicClassController {
  handler(this: void): void {}
}

function createGuard(): DevAuthGuard {
  return new DevAuthGuard(new Reflector());
}

function createContext(
  headers: DevRequest['headers'] = {},
  handler: () => void = ProtectedController.prototype.handler,
  controller: new () => unknown = ProtectedController,
): {
  context: ExecutionContext;
  request: DevRequest;
} {
  const request: DevRequest = { headers };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('DevAuthGuard', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalAuthMode = process.env.AUTH_MODE;

  beforeEach(() => {
    process.env.NODE_ENV = 'development';
    process.env.AUTH_MODE = 'dev';
  });

  afterAll(() => {
    process.env.NODE_ENV = originalNodeEnv;
    process.env.AUTH_MODE = originalAuthMode;
  });

  it('arma el JwtPayload desde X-Dev-User', () => {
    const guard = createGuard();
    const { context, request } = createContext({
      'x-dev-user': JSON.stringify({
        sub: 'user-1',
        roles: ['admin'],
        permissions: ['matches.void'],
      }),
    });

    expect(guard.canActivate(context)).toBe(true);
    expect(request.user).toMatchObject({
      sub: 'user-1',
      sid: 'dev-session',
      roles: ['admin'],
      permissions: ['matches.void'],
    });
    expect(request.user?.exp).toBeGreaterThan(request.user?.iat ?? 0);
  });

  it('respeta sid si viene en la cabecera y usa arreglos vacios por defecto', () => {
    const guard = createGuard();
    const { context, request } = createContext({
      'x-dev-user': JSON.stringify({ sub: 'user-1', sid: 'session-1' }),
    });

    expect(guard.canActivate(context)).toBe(true);
    expect(request.user).toMatchObject({
      sub: 'user-1',
      sid: 'session-1',
      roles: [],
      permissions: [],
    });
  });

  it('rechaza con 401 si falta la cabecera', () => {
    const guard = createGuard();
    const { context } = createContext();

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('rechaza con 401 si la cabecera no es JSON valido', () => {
    const guard = createGuard();
    const { context } = createContext({ 'x-dev-user': '{no-es-json' });

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('rechaza con 401 si falta sub', () => {
    const guard = createGuard();
    const { context } = createContext({
      'x-dev-user': JSON.stringify({ roles: ['admin'] }),
    });

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('rechaza con 401 si roles o permissions no son arreglos de strings', () => {
    const guard = createGuard();
    const { context } = createContext({
      'x-dev-user': JSON.stringify({ sub: 'user-1', roles: 'admin' }),
    });

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('rechaza con 401 si el modo dev no esta activo', () => {
    process.env.AUTH_MODE = 'jwt';
    const guard = createGuard();
    const { context } = createContext({
      'x-dev-user': JSON.stringify({ sub: 'user-1' }),
    });

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('rechaza con 401 fuera de NODE_ENV=development', () => {
    process.env.NODE_ENV = 'production';
    const guard = createGuard();
    const { context } = createContext({
      'x-dev-user': JSON.stringify({ sub: 'user-1' }),
    });

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('permite sin cabecera las rutas marcadas con @Public en el metodo', () => {
    const guard = createGuard();
    const { context } = createContext(
      {},
      PublicMethodController.prototype.handler,
      PublicMethodController,
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('permite sin cabecera las rutas marcadas con @Public en la clase', () => {
    const guard = createGuard();
    const { context } = createContext(
      {},
      PublicClassController.prototype.handler,
      PublicClassController,
    );

    expect(guard.canActivate(context)).toBe(true);
  });
});
