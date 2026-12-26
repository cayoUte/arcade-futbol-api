const { generateKeyPairSync } = require('node:crypto');
const { existsSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const OUTPUT_FILE = '.env.keys';

function toEnvValue(pem) {
  return `"${pem.replace(/\r?\n/g, '\\n')}"`;
}

function parseArgs(argv) {
  const parsed = { force: false };

  for (const arg of argv) {
    if (arg === '--force') {
      parsed.force = true;
    } else {
      throw new Error(
        `Opcion no reconocida: ${arg}. Uso: npm run keys:generate [-- --force]`,
      );
    }
  }

  return parsed;
}

function buildKeysFileContent({ privateKey, publicKey }) {
  return [
    '# Claves RSA 2048 de desarrollo para tokens de acceso (Dev 1).',
    '# Generadas con npm run keys:generate. No versionar: copia las dos variables a .env.',
    `AUTH_PRIVATE_KEY=${toEnvValue(privateKey)}`,
    `AUTH_PUBLIC_KEY=${toEnvValue(publicKey)}`,
    '',
  ].join('\n');
}

function main(argv = process.argv.slice(2)) {
  const { force } = parseArgs(argv);
  const outputPath = path.resolve(process.cwd(), OUTPUT_FILE);

  if (existsSync(outputPath) && !force) {
    console.error(
      `Ya existe ${OUTPUT_FILE}. No se sobrescribio. Ejecuta "npm run keys:generate -- --force" para reemplazarlo.`,
    );
    process.exitCode = 1;
    return;
  }

  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  writeFileSync(outputPath, buildKeysFileContent({ privateKey, publicKey }), {
    encoding: 'utf8',
    mode: 0o600,
  });

  console.log(
    `Claves RSA 2048 generadas en ${OUTPUT_FILE}. Copia AUTH_PRIVATE_KEY y AUTH_PUBLIC_KEY a tu .env local; no se modifico ningun otro archivo.`,
  );
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(
      `No se pudieron generar las claves: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}

module.exports = {
  OUTPUT_FILE,
  buildKeysFileContent,
  parseArgs,
  toEnvValue,
};
