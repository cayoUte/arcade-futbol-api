import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createPublicKey, generateKeyPairSync } from 'node:crypto';
import { AUTH_JWT_ALGORITHM, AUTH_JWT_KID } from './auth-keys.constants';
import { AuthKeysService } from './auth-keys.service';

interface KeyPair {
  privateKey: string;
  publicKey: string;
}

function generatePair(): KeyPair {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

function escapeNewlines(pem: string): string {
  return pem.replace(/\n/g, '\\n');
}

describe('AuthKeysService', () => {
  const pair = generatePair();
  const signer = new JwtService();

  function createService(
    values: Record<string, string | undefined> = {
      AUTH_PRIVATE_KEY: escapeNewlines(pair.privateKey),
      AUTH_PUBLIC_KEY: escapeNewlines(pair.publicKey),
    },
  ): AuthKeysService {
    return new AuthKeysService(new ConfigService(values));
  }

  it('lee las claves PEM y convierte los saltos de linea escapados', () => {
    const service = createService();

    expect(service.getPrivateKey()).toBe(pair.privateKey.trim());
    expect(service.getPublicKey()).toBe(pair.publicKey.trim());
    expect(service.getPrivateKey()).toContain('\n');
    expect(service.getPublicKey()).toContain('\n');
  });

  it('publica un JWKS con kty, n, e, kid fijo y sin componentes privados', () => {
    const service = createService();
    const exported = createPublicKey(pair.publicKey).export({
      format: 'jwk',
    });

    const jwks = service.getJwks();

    expect(jwks).toEqual({
      keys: [
        {
          kty: 'RSA',
          n: exported.n,
          e: exported.e,
          kid: AUTH_JWT_KID,
          alg: 'RS256',
          use: 'sig',
        },
      ],
    });

    const publicJwk = jwks.keys[0];
    expect(Object.keys(publicJwk).sort()).toEqual([
      'alg',
      'e',
      'kid',
      'kty',
      'n',
      'use',
    ]);
    for (const privateField of ['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth']) {
      expect(publicJwk).not.toHaveProperty(privateField);
    }
  });

  it('verifica con la clave publicada un token firmado con la privada', async () => {
    const service = createService();
    const payload = {
      sub: '11111111-1111-1111-1111-111111111111',
      sid: 'session-1',
      roles: ['player'],
      permissions: ['matches.play'],
    };

    const token = await signer.signAsync(payload, {
      algorithm: 'RS256',
      keyid: AUTH_JWT_KID,
      privateKey: service.getPrivateKey(),
      expiresIn: 900,
    });

    const decoded = signer.decode<{
      header?: { alg?: string; kid?: string };
    }>(token, { complete: true });
    expect(decoded.header).toMatchObject({
      alg: AUTH_JWT_ALGORITHM,
      kid: AUTH_JWT_KID,
    });

    const publishedJwk = service.getJwks().keys[0];
    const publicKey = createPublicKey({
      key: publishedJwk,
      format: 'jwk',
    }).export({ type: 'spki', format: 'pem' });

    const verified = await signer.verifyAsync<typeof payload>(token, {
      publicKey,
      algorithms: ['RS256'],
    });

    expect(verified).toMatchObject(payload);
  });

  it('no falla al construirse sin claves y lanza un error claro al usarlas', () => {
    const service = new AuthKeysService(new ConfigService({}));

    expect(() => service.getPrivateKey()).toThrow(ServiceUnavailableException);
    expect(() => service.getPrivateKey()).toThrow(/AUTH_PRIVATE_KEY/);
    expect(() => service.getPublicKey()).toThrow(/AUTH_PUBLIC_KEY/);
    expect(() => service.getJwks()).toThrow(/AUTH_PUBLIC_KEY/);
    expect(() => service.getJwks()).toThrow(/keys:generate/);
  });

  it('rechaza claves PEM invalidas con un error claro', () => {
    const service = createService({
      AUTH_PRIVATE_KEY: 'no-es-una-clave',
      AUTH_PUBLIC_KEY: 'no-es-una-clave',
    });

    expect(() => service.getPrivateKey()).toThrow(
      /AUTH_PRIVATE_KEY no contiene una clave privada RSA PEM valida/,
    );
    expect(() => service.getPublicKey()).toThrow(
      /AUTH_PUBLIC_KEY no contiene una clave publica RSA PEM valida/,
    );
    expect(() => service.getJwks()).toThrow(ServiceUnavailableException);
  });
});
