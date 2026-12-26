import { spawnSync } from 'node:child_process';
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const scriptPath = path.resolve(__dirname, '../../scripts/generate-keys.js');

interface KeyPairPem {
  privateKey: string;
  publicKey: string;
}

function parseDotenvKeys(content: string): Record<string, string> {
  const entries: Record<string, string> = {};

  for (const line of content.split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (!match) {
      continue;
    }

    const [, key, rawValue] = match;
    let value = rawValue;
    if (value.startsWith('"') && value.endsWith('"')) {
      value = value.slice(1, -1).replace(/\\n/g, '\n');
    }
    entries[key] = value;
  }

  return entries;
}

function runScript(cwd: string, args: string[] = []) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd,
    encoding: 'utf8',
  });
}

function readKeys(cwd: string): KeyPairPem {
  const entries = parseDotenvKeys(
    readFileSync(path.join(cwd, '.env.keys'), 'utf8'),
  );

  return {
    privateKey: entries.AUTH_PRIVATE_KEY,
    publicKey: entries.AUTH_PUBLIC_KEY,
  };
}

describe('scripts/generate-keys.js', () => {
  let workdir: string;

  beforeEach(() => {
    workdir = mkdtempSync(path.join(tmpdir(), 'dev-keys-'));
  });

  afterEach(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  it('genera claves RSA 2048 PKCS#8/SPKI reutilizables en .env.keys', () => {
    const result = runScript(workdir);
    expect(result.status).toBe(0);

    expect(existsSync(path.join(workdir, '.env.keys'))).toBe(true);
    expect(existsSync(path.join(workdir, '.env'))).toBe(false);

    const { privateKey, publicKey } = readKeys(workdir);
    expect(privateKey).toMatch(/^-----BEGIN PRIVATE KEY-----/u);
    expect(publicKey).toMatch(/^-----BEGIN PUBLIC KEY-----/u);

    const privateKeyObject = createPrivateKey(privateKey);
    const publicKeyObject = createPublicKey(publicKey);
    expect(privateKeyObject.asymmetricKeyType).toBe('rsa');
    expect(publicKeyObject.asymmetricKeyType).toBe('rsa');
    expect(privateKeyObject.asymmetricKeyDetails?.modulusLength).toBe(2048);
    expect(publicKeyObject.asymmetricKeyDetails?.modulusLength).toBe(2048);

    const payload = Buffer.from('arcade-futbol');
    const signature = sign('sha256', payload, privateKeyObject);
    expect(verify('sha256', payload, publicKeyObject, signature)).toBe(true);

    expect(result.stdout).not.toContain('PRIVATE KEY');
    expect(result.stdout).not.toContain(privateKey);
    expect(result.stderr).not.toContain(privateKey);
  });

  it('no sobrescribe .env.keys si ya existe y no se pasa --force', () => {
    expect(runScript(workdir).status).toBe(0);
    const original = readFileSync(path.join(workdir, '.env.keys'), 'utf8');

    const second = runScript(workdir);
    expect(second.status).toBe(1);
    expect(second.stderr).toContain('--force');
    expect(readFileSync(path.join(workdir, '.env.keys'), 'utf8')).toBe(
      original,
    );
  });

  it('con --force reemplaza .env.keys y no toca .env', () => {
    const envPath = path.join(workdir, '.env');
    const sentinel = 'DATABASE_URL=postgres://sentinel\n';
    writeFileSync(envPath, sentinel, 'utf8');

    expect(runScript(workdir).status).toBe(0);
    const original = readFileSync(path.join(workdir, '.env.keys'), 'utf8');

    const forced = runScript(workdir, ['--force']);
    expect(forced.status).toBe(0);

    const forcedContent = readFileSync(path.join(workdir, '.env.keys'), 'utf8');
    expect(forcedContent).not.toBe(original);
    expect(readFileSync(envPath, 'utf8')).toBe(sentinel);

    const { privateKey, publicKey } = readKeys(workdir);
    expect(() => createPrivateKey(privateKey)).not.toThrow();
    expect(() => createPublicKey(publicKey)).not.toThrow();
  });

  it('rechaza opciones desconocidas con error explicito', () => {
    const result = runScript(workdir, ['--inventada']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('--inventada');
    expect(existsSync(path.join(workdir, '.env.keys'))).toBe(false);
  });
});
