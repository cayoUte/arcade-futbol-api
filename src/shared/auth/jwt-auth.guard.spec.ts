import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { createPublicKey, generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { JwtPayload } from './jwt-payload.interface';
import { Public } from './public.decorator';

const TEST_KID = 'test-kid';
const BASE_PAYLOAD = {
  sub: 'user-1',
  sid: 'session-1',
  roles: ['player'],
  permissions: ['matches.play'],
};

interface GuardRequest {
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

function createKeyPair(): { privateKey: string; publicKey: string } {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

function createContext(
  request: GuardRequest,
  handler: () => void = ProtectedController.prototype.handler,
  controller: new () => unknown = ProtectedController,
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const reflector = new Reflector();
  const signer = new JwtService();

  let server: Server;
  let jwksUrl = '';
  let jwksRequests = 0;
  let privateKeyPem = '';
  let otherPrivateKeyPem = '';
  let guard: JwtAuthGuard;

  beforeAll(async () => {
    const pair = createKeyPair();
    privateKeyPem = pair.privateKey;
    otherPrivateKeyPem = createKeyPair().privateKey;

    const jwk = createPublicKey(pair.publicKey).export({
      format: 'jwk',
    }) as Record<string, unknown>;
    const body = JSON.stringify({
      keys: [{ ...jwk, kid: TEST_KID, alg: 'RS256', use: 'sig' }],
    });

    server = createServer((_req, res) => {
      jwksRequests += 1;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(body);
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address() as AddressInfo;
    jwksUrl = `http://127.0.0.1:${address.port}/.well-known/jwks.json`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  beforeEach(() => {
    jwksRequests = 0;
    guard = new JwtAuthGuard(
      reflector,
      new ConfigService({ JWKS_URL: jwksUrl }),
    );
  });

  function signToken(
    payload: Record<string, unknown> = BASE_PAYLOAD,
    overrides: { kid?: string; privateKey?: string; expiresIn?: number } = {},
  ): string {
    return signer.sign(payload, {
      algorithm: 'RS256',
      keyid: overrides.kid ?? TEST_KID,
      privateKey: overrides.privateKey ?? privateKeyPem,
      expiresIn: overrides.expiresIn ?? 900,
    });
  }

  it('acepta un token RS256 firmado y adjunta el JwtPayload a la peticion', async () => {
    const request: GuardRequest = {
      headers: { authorization: `Bearer ${signToken()}` },
    };

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(request.user).toMatchObject(BASE_PAYLOAD);
    expect(request.user?.exp).toBeGreaterThan(request.user?.iat ?? 0);
  });

  it('rechaza con 401 si falta el token', async () => {
    await expect(
      guard.canActivate(createContext({ headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza con 401 si el esquema no es Bearer', async () => {
    const request: GuardRequest = {
      headers: { authorization: 'Basic abc' },
    };

    await expect(
      guard.canActivate(createContext(request)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza con 401 si la firma no corresponde a la clave publicada', async () => {
    const token = signToken(BASE_PAYLOAD, {
      privateKey: otherPrivateKeyPem,
    });

    await expect(
      guard.canActivate(
        createContext({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza con 401 si el token expiro', async () => {
    const token = signToken(BASE_PAYLOAD, { expiresIn: -10 });

    await expect(
      guard.canActivate(
        createContext({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza con 401 si el kid no existe en el JWKS', async () => {
    const token = signToken(BASE_PAYLOAD, { kid: 'kid-desconocido' });

    await expect(
      guard.canActivate(
        createContext({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza con 401 si el token no trae kid en el encabezado', async () => {
    const token = signer.sign(BASE_PAYLOAD, {
      algorithm: 'RS256',
      privateKey: privateKeyPem,
      expiresIn: 900,
    });

    await expect(
      guard.canActivate(
        createContext({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza con 401 si el payload no cumple el JwtPayload', async () => {
    const token = signToken({
      sub: 'user-1',
      sid: 'session-1',
      roles: 'player',
      permissions: [],
    });

    await expect(
      guard.canActivate(
        createContext({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('permite sin token las rutas marcadas con @Public en el metodo', async () => {
    await expect(
      guard.canActivate(
        createContext(
          { headers: {} },
          PublicMethodController.prototype.handler,
          PublicMethodController,
        ),
      ),
    ).resolves.toBe(true);
  });

  it('permite sin token las rutas marcadas con @Public en la clase', async () => {
    await expect(
      guard.canActivate(
        createContext(
          { headers: {} },
          PublicClassController.prototype.handler,
          PublicClassController,
        ),
      ),
    ).resolves.toBe(true);
  });

  it('cachea la clave publica del JWKS entre peticiones', async () => {
    const token = signToken();
    const request = () =>
      createContext({ headers: { authorization: `Bearer ${token}` } });

    await guard.canActivate(request());
    await guard.canActivate(request());

    expect(jwksRequests).toBe(1);
  });
});
