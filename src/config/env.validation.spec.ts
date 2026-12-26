import { AuthMode, validateEnv } from './env.validation';

describe('validateEnv', () => {
  const base = {
    DATABASE_URL: 'postgres://app_user:app_user@localhost:5432/arcade_futbol',
    MONGO_URL: 'mongodb://localhost:27017/arcade_futbol',
    JWKS_URL: 'http://localhost:3000/api/.well-known/jwks.json',
    AUTH_MODE: 'dev',
  };

  it('acepta una configuracion minima valida y aplica defaults', () => {
    const env = validateEnv(base, { useTestDefaults: false });

    expect(env.AUTH_MODE).toBe(AuthMode.Dev);
    expect(env.PORT).toBe(3000);
    expect(env.COOKIE_SECURE).toBe(false);
  });

  it('convierte PORT y COOKIE_SECURE desde strings', () => {
    const env = validateEnv(
      { ...base, PORT: '4000', COOKIE_SECURE: 'true', AUTH_MODE: 'jwt' },
      { useTestDefaults: false },
    );

    expect(env.PORT).toBe(4000);
    expect(env.COOKIE_SECURE).toBe(true);
    expect(env.AUTH_MODE).toBe(AuthMode.Jwt);
  });

  it('normaliza DATABASE_ENABLED a booleano', () => {
    expect(
      validateEnv(
        { ...base, DATABASE_ENABLED: 'true' },
        { useTestDefaults: false },
      ).DATABASE_ENABLED,
    ).toBe(true);
    expect(
      validateEnv(
        { ...base, DATABASE_ENABLED: 'false' },
        { useTestDefaults: false },
      ).DATABASE_ENABLED,
    ).toBe(false);
    expect(validateEnv(base, { useTestDefaults: false }).DATABASE_ENABLED).toBe(
      false,
    );
  });

  it('rechaza DATABASE_ENABLED con un valor distinto de true o false', () => {
    expect(() =>
      validateEnv(
        { ...base, DATABASE_ENABLED: 'yes' },
        { useTestDefaults: false },
      ),
    ).toThrow(/DATABASE_ENABLED/);
  });

  it('rechaza si falta una variable obligatoria', () => {
    const invalid = { ...base } as Record<string, unknown>;
    delete invalid.DATABASE_URL;

    expect(() => validateEnv(invalid, { useTestDefaults: false })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('rechaza AUTH_MODE invalido', () => {
    expect(() =>
      validateEnv({ ...base, AUTH_MODE: 'nope' }, { useTestDefaults: false }),
    ).toThrow(/AUTH_MODE/);
  });

  it('rechaza NODE_ENV invalido', () => {
    expect(() =>
      validateEnv({ ...base, NODE_ENV: 'staging' }, { useTestDefaults: false }),
    ).toThrow(/NODE_ENV/);
  });
});
