import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPrivateKey, createPublicKey } from 'node:crypto';
import { AUTH_JWT_ALGORITHM, AUTH_JWT_KID } from './auth-keys.constants';

export type JwkPublicKey = {
  kty: 'RSA';
  n: string;
  e: string;
  kid: string;
  alg: typeof AUTH_JWT_ALGORITHM;
  use: 'sig';
};

export interface JwksDocument {
  keys: JwkPublicKey[];
}

@Injectable()
export class AuthKeysService {
  constructor(private readonly config: ConfigService) {}

  getPrivateKey(): string {
    const pem = this.readPem('AUTH_PRIVATE_KEY');
    try {
      const key = createPrivateKey(pem);
      if (key.asymmetricKeyType !== 'rsa') {
        throw new Error('La clave privada no es RSA');
      }
    } catch {
      throw new ServiceUnavailableException(
        'AUTH_PRIVATE_KEY no contiene una clave privada RSA PEM valida',
      );
    }
    return pem;
  }

  getPublicKey(): string {
    const pem = this.readPem('AUTH_PUBLIC_KEY');
    try {
      const key = createPublicKey(pem);
      if (key.asymmetricKeyType !== 'rsa') {
        throw new Error('La clave publica no es RSA');
      }
    } catch {
      throw new ServiceUnavailableException(
        'AUTH_PUBLIC_KEY no contiene una clave publica RSA PEM valida',
      );
    }
    return pem;
  }

  getJwks(): JwksDocument {
    const exported = createPublicKey(this.getPublicKey()).export({
      format: 'jwk',
    });

    if (exported.kty !== 'RSA' || !exported.n || !exported.e) {
      throw new ServiceUnavailableException(
        'AUTH_PUBLIC_KEY no contiene una clave publica RSA valida',
      );
    }

    return {
      keys: [
        {
          kty: 'RSA',
          n: exported.n,
          e: exported.e,
          kid: AUTH_JWT_KID,
          alg: AUTH_JWT_ALGORITHM,
          use: 'sig',
        },
      ],
    };
  }

  private readPem(variable: 'AUTH_PRIVATE_KEY' | 'AUTH_PUBLIC_KEY'): string {
    const raw = this.config.get<string>(variable);
    const pem = raw?.replace(/\\n/g, '\n').trim();
    if (!pem) {
      throw new ServiceUnavailableException(
        `${variable} no esta configurada. Ejecuta "npm run keys:generate" y copia el par de claves a .env.`,
      );
    }
    return pem;
  }
}
