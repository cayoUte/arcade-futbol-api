import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { JwtPayload } from './jwt-payload.interface';
import { PERMISSIONS } from './permissions';
import { PermissionsGuard } from './permissions.guard';
import { RequirePermissions } from './require-permissions.decorator';

class ProtectedController {
  @RequirePermissions(PERMISSIONS.MATCHES_VOID)
  voidMatch(this: void): void {}

  @RequirePermissions(PERMISSIONS.REPORTS_READ, PERMISSIONS.AUDIT_READ)
  readAll(this: void): void {}

  open(this: void): void {}
}

interface GuardRequest {
  user?: JwtPayload;
}

function createContext(
  request: GuardRequest,
  handler: () => void,
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => ProtectedController,
  } as unknown as ExecutionContext;
}

function makeUser(permissions: string[]): JwtPayload {
  const now = Math.floor(Date.now() / 1000);
  return {
    sub: 'user-1',
    sid: 'session-1',
    roles: ['player'],
    permissions,
    iat: now,
    exp: now + 900,
  };
}

describe('PermissionsGuard', () => {
  const guard = new PermissionsGuard(new Reflector());

  it('permite rutas sin @RequirePermissions aunque no haya usuario', () => {
    const context = createContext({}, ProtectedController.prototype.open);

    expect(guard.canActivate(context)).toBe(true);
  });

  it('permite si el usuario tiene el permiso requerido', () => {
    const context = createContext(
      { user: makeUser([PERMISSIONS.MATCHES_PLAY, PERMISSIONS.MATCHES_VOID]) },
      ProtectedController.prototype.voidMatch,
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('rechaza con 403 si falta el permiso requerido', () => {
    const context = createContext(
      { user: makeUser([PERMISSIONS.MATCHES_PLAY]) },
      ProtectedController.prototype.voidMatch,
    );

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('exige todos los permisos declarados', () => {
    const handler = ProtectedController.prototype.readAll;
    const partial = createContext(
      { user: makeUser([PERMISSIONS.REPORTS_READ]) },
      handler,
    );
    const complete = createContext(
      {
        user: makeUser([PERMISSIONS.REPORTS_READ, PERMISSIONS.AUDIT_READ]),
      },
      handler,
    );

    expect(() => guard.canActivate(partial)).toThrow(ForbiddenException);
    expect(guard.canActivate(complete)).toBe(true);
  });

  it('rechaza con 401 si la ruta exige permisos y no hay usuario', () => {
    const context = createContext({}, ProtectedController.prototype.voidMatch);

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });
});
