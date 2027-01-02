# Arcade Fútbol API

Backend del juego Arcade Fútbol. Es un **único proyecto NestJS 11** con TypeScript estricto, TypeORM 1.1 sobre PostgreSQL (esquemas `auth` y `app`), Mongoose 9 sobre MongoDB, validación con `class-validator`/`class-transformer`, pruebas con Jest + Supertest y documentación en `docs/`.

> Nota de estructura: donde el spec menciona `apps/api`, `apps/auth` o `packages/shared`, el código vive en `src/`, `src/shared/` y `src/database/`. No hay workspaces ni `package.json` adicionales.

## Estado actual

El repositorio contiene la **infraestructura base** y los módulos de dominio integrados de Dev 1 (identidad), Dev 2 (partidas), Dev 3 (competencia) y Dev 4 (perfil y logros), con sus entidades, esquemas de Mongoose y migraciones. Siguen pendientes el módulo `admin` (Dev 5), el seed completo, Swagger, el endpoint de salud y el JWKS.

| Área | Estado |
|---|---|
| Scaffold, ESLint y Prettier (D5-01) | Listo |
| Contratos, interfaces y stubs compartidos (D5-02) | Listo. `StubsModule` aún lo importa `MatchesModule`; la integración final registrará las implementaciones reales |
| Validación de entorno, TypeORM, Mongoose, pipe, interceptor y filtro de errores (D5-03) | Listo |
| Guards JWT/dev, permisos y rate limit (D5-05) | Listo. `DevAuthGuard` y `JwtAuthGuard` respetan `@Public()` |
| CLI de migraciones por esquema, E2E con bases reales, claves RSA y `cookie-parser` | Listo |
| Módulo `admin`, seed completo (D5-10), JWKS, Swagger y health | Pendiente |

El endpoint base es `GET /api` (`@Public()`, responde sin credenciales en ambos modos); los módulos de dominio añaden sus rutas bajo el prefijo `/api`.

### Problemas conocidos


- **El modo `jwt` todavía no se puede usar de punta a punta en local.** Nada emite tokens y el endpoint de `JWKS_URL` de `.env.example` aún no existe. Las rutas `@Public()` sí funcionan.
- `@nestjs/swagger` está instalado, pero Swagger no está configurado.

## Requisitos

- **Node.js 20.19 o superior** (`engines.node` en `package.json` lo exige; también sirven Node 22 y 24) y npm (el repo trae `package-lock.json`; usa `npm install` o `npm ci`, no instales con otro gestor). Las versiones reales de las librerías están en `package.json`: TypeORM 1.1, Mongoose 9 y bcrypt 6.
- **Git**.
- **PostgreSQL** instalado localmente, con `psql` en el `PATH`.
- **MongoDB Community** instalado localmente, con `mongosh` en el `PATH`.
- No se usa Docker.

## Inicio rápido

```bash
git clone <url-del-repo>
cd arcade-futbol-api
npm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
```

1. Levanta PostgreSQL y MongoDB (ver [Entorno local sin Docker](#entorno-local-sin-docker)).
2. Crea bases, esquemas y usuarios con el [script SQL de preparación](#script-sql-de-preparación-inicial).
3. Ajusta `.env` si tus credenciales o puertos son distintos.
4. Genera el par RSA de desarrollo de Dev 1 (opcional en modo `dev`, necesario para emitir tokens `jwt`):

```bash
npm run keys:generate
```

El script crea `.env.keys` en la raíz (ignorado por Git) y no sobrescribe un archivo existente salvo que ejecutes `npm run keys:generate -- --force`. Copia las variables `AUTH_PRIVATE_KEY` y `AUTH_PUBLIC_KEY` de `.env.keys` a tu `.env`.

5. Verifica que compila y que la API arranca:

```bash
npm run build
npm run start:dev
```

En otra terminal (sin cabecera: `GET /api` es `@Public()` y responde igual en modo `dev` y en `jwt`):

```bash
curl http://localhost:3000/api
# {"service":"api"}
```



Si falta una variable obligatoria o tiene un valor inválido, el arranque falla con un mensaje `Configuracion de entorno invalida: ...`.

## Entorno local sin Docker

### 1. Instalar PostgreSQL

Instala PostgreSQL desde el instalador oficial de tu sistema (https://www.postgresql.org/download/) o con tu gestor de paquetes. Durante la instalación define la contraseña del superusuario `postgres` y asegúrate de que el servicio quede iniciado.

Comandos típicos para comprobar que el servicio responde:

```bash
pg_isready
psql -U postgres -c "SELECT version();"
```

- **Windows:** el instalador crea el servicio de PostgreSQL; puedes revisarlo en `services.msc`.
- **macOS (Homebrew):** `brew install postgresql && brew services start postgresql`.
- **Linux (Debian/Ubuntu):** `sudo apt install postgresql postgresql-contrib && sudo systemctl start postgresql`.

### 2. Instalar MongoDB

Instala MongoDB Community Server (https://www.mongodb.com/try/download/community) y MongoDB Shell `mongosh` (https://www.mongodb.com/docs/mongodb-shell/install/). Inicia el servicio:

- **Windows:** servicio `MongoDB Server (MongoDB)`.
- **macOS (Homebrew):** `brew tap mongodb/brew && brew install mongodb-community && brew services start mongodb-community`.
- **Linux:** sigue el procedimiento de tu distribución e inicia `mongod` con `systemctl`.

Comprueba la conexión:

```bash
mongosh "mongodb://localhost:27017" --eval "db.runCommand({ ping: 1 })"
```

### Script SQL de preparación inicial

Guarda el siguiente SQL en un archivo local (por ejemplo `init-db.sql`, no lo commitees si tus contraseñas cambian) y ejecútalo como superusuario:

```bash
psql -U postgres -f init-db.sql
```

```sql
-- Usuarios de base de datos (uno por esquema)
CREATE ROLE app_user LOGIN PASSWORD 'app_user';
CREATE ROLE auth_user LOGIN PASSWORD 'auth_user';

-- Base de datos del proyecto
CREATE DATABASE arcade_futbol;

\connect arcade_futbol

-- Nadie conecta por defecto; solo los usuarios del proyecto
REVOKE ALL ON DATABASE arcade_futbol FROM PUBLIC;
GRANT CONNECT ON DATABASE arcade_futbol TO app_user, auth_user;

-- Extension para los UUID generados por la BD (uuid_generate_v4)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Cada usuario es dueño de su esquema y solo escribe en él
CREATE SCHEMA IF NOT EXISTS app AUTHORIZATION app_user;
CREATE SCHEMA IF NOT EXISTS auth AUTHORIZATION auth_user;

GRANT USAGE, CREATE ON SCHEMA app TO app_user;
GRANT USAGE, CREATE ON SCHEMA auth TO auth_user;
```

Las credenciales coinciden con `.env.example`. Si usas otras, actualiza `DATABASE_URL` y `DATABASE_URL_AUTH`.

Cuando exista la tabla `auth.users` (migración de Dev 1), concede además el permiso de solo lectura que necesita el dashboard admin para contar usuarios:

```sql
-- Ejecutar en la base arcade_futbol después de crear auth.users
GRANT USAGE ON SCHEMA auth TO app_user;
GRANT SELECT ON TABLE auth.users TO app_user;
```

No concedas `INSERT`, `UPDATE` ni `DELETE` sobre `auth` a `app_user`.

### Bases de prueba para E2E

`npm run test:e2e` abre conexiones reales a PostgreSQL y MongoDB. Usa **bases de prueba aisladas**, nunca la base de desarrollo ni producción. La convención del repo es `arcade_futbol_test` en PostgreSQL y `arcade_futbol_test` en MongoDB, con los mismos usuarios `app_user` y `auth_user`:

```sql
-- Ejecutar como superusuario. Nunca apuntes E2E a una base de desarrollo o producción.
CREATE DATABASE arcade_futbol_test;

\connect arcade_futbol_test

-- Extension para los UUID generados por la BD (uuid_generate_v4)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

REVOKE ALL ON DATABASE arcade_futbol_test FROM PUBLIC;
GRANT CONNECT ON DATABASE arcade_futbol_test TO app_user, auth_user;
CREATE SCHEMA IF NOT EXISTS app AUTHORIZATION app_user;
CREATE SCHEMA IF NOT EXISTS auth AUTHORIZATION auth_user;
GRANT USAGE, CREATE ON SCHEMA app TO app_user;
GRANT USAGE, CREATE ON SCHEMA auth TO auth_user;
```

En `arcade_futbol_test` también aplican los permisos de solo lectura sobre `auth.users` para `app_user` cuando exista esa tabla. La base MongoDB `arcade_futbol_test` se crea al insertar el primer documento.

Valores esperados para E2E (en `.env` o en las variables de entorno al ejecutar el comando):

```dotenv
DATABASE_URL=postgres://app_user:app_user@localhost:5432/arcade_futbol_test
DATABASE_URL_AUTH=postgres://auth_user:auth_user@localhost:5432/arcade_futbol_test
MONGO_URL=mongodb://localhost:27017/arcade_futbol_test
```

`test/setup-e2e.ts` está declarado en `setupFiles` de `test/jest-e2e.json` y fija `NODE_ENV=test` y `DATABASE_ENABLED=true` antes de importar `AppModule`. Sin PostgreSQL y MongoDB disponibles (o con credenciales incorrectas), `npm run test:e2e` falla con un error de conexión identificable.

### Verificar la preparación de PostgreSQL

```bash
psql -U app_user -d arcade_futbol -c "SELECT current_user, current_schema();"
psql -U auth_user -d arcade_futbol -c "SELECT current_user, current_schema();"
```

`app_user` debe poder crear objetos en `app` y `auth_user` en `auth`.

### Verificar MongoDB e índices TTL

La base `arcade_futbol` se crea al insertar el primer documento. Para comprobar la conexión:

```bash
mongosh "mongodb://localhost:27017/arcade_futbol" --eval "db.runCommand({ ping: 1 })"
```

Cuando existan las colecciones (Dev 1 y D5-08), verifica los índices TTL exigidos por el spec. Un TTL de 90 días equivale a `90 * 24 * 60 * 60 = 7776000` segundos:

```js
// mongosh "mongodb://localhost:27017/arcade_futbol"
db.getCollectionNames()

// activity_logs: índice compuesto { action, at } y TTL de 90 días sobre at
db.activity_logs.getIndexes()

// auth_audit: índice { user_id, at } y TTL de 90 días sobre at
db.auth_audit.getIndexes()
```

Debes ver, entre otros:

- En `activity_logs`: un índice con `key: { action: 1, at: 1 }` y otro con `key: { at: 1 }, expireAfterSeconds: 7776000`.
- En `auth_audit`: un índice con `key: { user_id: 1, at: 1 }` y otro con `key: { at: 1 }, expireAfterSeconds: 7776000`.

Si `getIndexes()` devuelve que la colección no existe, todavía no se ha ejecutado la migración/seed o el esquema Mongoose correspondiente.

## Variables de entorno

Copia `.env.example` a `.env`. La validación se hace al arrancar en `src/config/env.validation.ts`; no commitees `.env`.

| Variable | Obligatoria | Valor por defecto | Ejemplo | Uso |
|---|---|---|---|---|
| `DATABASE_URL` | Sí | — | `postgres://app_user:app_user@localhost:5432/arcade_futbol` | Conexión TypeORM del esquema `app` (y CLI de migraciones) |
| `DATABASE_URL_AUTH` | No | `DATABASE_URL` | `postgres://auth_user:auth_user@localhost:5432/arcade_futbol` | Conexión TypeORM del esquema `auth`; conviene definirla para respetar la separación de usuarios |
| `MONGO_URL` | Sí | — | `mongodb://localhost:27017/arcade_futbol` | Conexión Mongoose |
| `DATABASE_ENABLED` | No | `false` | `true` | Bandera de E2E: con `NODE_ENV=test` y `DATABASE_ENABLED=true` se abren PostgreSQL y MongoDB; la fija `test/setup-e2e.ts`. En `.env` déjala en `false` o sin definir para que `npm test` no abra conexiones |
| `JWKS_URL` | Sí | — | `http://localhost:3000/api/.well-known/jwks.json` | Clave pública para validar JWT RS256 (D5-05) |
| `NODE_ENV` | No | `development` en `.env.example` | `development` | Con `development` y `AUTH_MODE=dev` se habilita `DevAuthGuard`; en `test` no se abren conexiones a bases |
| `AUTH_MODE` | No | `dev` | `dev` o `jwt` | `dev` usa `X-Dev-User`; `jwt` valida tokens reales |
| `AUTH_PRIVATE_KEY` | No | — | PEM RSA 2048 | Clave privada de desarrollo de Dev 1 (`npm run keys:generate` la escribe en `.env.keys`; se copia a `.env`) |
| `AUTH_PUBLIC_KEY` | No | — | PEM RSA 2048 | Clave pública de desarrollo de Dev 1 (`npm run keys:generate` la escribe en `.env.keys`; se copia a `.env`) |
| `ALLOWED_ORIGIN` | No | — | `http://localhost:5173,http://localhost:5174` | Orígenes CORS permitidos (separados por coma); si falta, no se habilita CORS |
| `COOKIE_SECURE` | No | `false` | `false` | Reservada para las cookies de Dev 1; se valida, pero aún no se usa |
| `PORT` | No | `3000` | `3000` | Puerto HTTP de la API |
| `ADMIN_SEED_PASSWORD` | No* | — | `change-me` | Contraseña del administrador que usará el seed (D5-10) |

\* La validación de arranque la marca opcional, pero el seed la necesitará cuando se implemente.

## Scripts npm

| Script | Comando | Para qué sirve |
|---|---|---|
| `npm run build` | `nest build` | Compila a `dist/` |
| `npm run format` | `prettier --write "src/**/*.ts" "test/**/*.ts"` | Formatea código fuente y pruebas |
| `npm run start` | `nest start` | Compila y arranca la API una vez |
| `npm run start:dev` | `nest start --watch` | Desarrollo con recarga automática |
| `npm run start:debug` | `nest start --debug --watch` | Desarrollo con inspector de Node |
| `npm run start:prod` | `node dist/main` | Arranca el build ya compilado (ejecuta antes `npm run build`) |
| `npm run lint` | `eslint "{src,test}/**/*.ts"` | Ejecuta ESLint 9 con TypeScript |
| `npm test` | `jest` | Pruebas unitarias (`src/**/*.spec.ts`) |
| `npm run test:watch` | `jest --watch` | Jest en modo watch |
| `npm run test:cov` | `jest --coverage` | Pruebas con cobertura |
| `npm run test:debug` | inspector + Jest | Depuración de pruebas |
| `npm run test:e2e` | `jest --config ./test/jest-e2e.json --forceExit` | Pruebas e2e (`test/**/*.e2e-spec.ts`) con Supertest; requieren PostgreSQL y MongoDB de prueba y `.env` apuntando a bases aisladas (ver [Bases de prueba para E2E](#bases-de-prueba-para-e2e)); `--forceExit` evita que Jest quede colgado si una conexión fallida deja handles abiertos |
| `npm run migration:run` | CLI de `src/database/cli.ts` | Ejecuta migraciones de `auth` y después de `app`, cerrando cada conexión aunque falle |
| `npm run migration:generate:app` | `typeorm-ts-node-commonjs migration:generate -d src/database/data-source-app.ts` | Genera una migración del esquema `app`; pasa la ruta: `npm run migration:generate:app -- src/database/migrations/app/NombreMigracion` |
| `npm run migration:generate:auth` | `typeorm-ts-node-commonjs migration:generate -d src/database/data-source-auth.ts` | Genera una migración del esquema `auth`; pasa la ruta: `npm run migration:generate:auth -- src/database/migrations/auth/NombreMigracion` |
| `npm run migration:generate` | CLI de `src/database/cli.ts` | Falla con error pidiendo usar `migration:generate:app` o `migration:generate:auth` |
| `npm run migration:revert` | CLI de `src/database/cli.ts` | Exige esquema explícito (`app` o `auth`); sin esquema falla con mensaje claro |
| `npm run migration:revert:app` | CLI de `src/database/cli.ts` | Revierte la última migración de `app` |
| `npm run migration:revert:auth` | CLI de `src/database/cli.ts` | Revierte la última migración de `auth` |
| `npm run seed` | CLI de `src/database/cli.ts` | Pendiente: hoy imprime `seed: pendiente (issue D5-10)` |
| `npm run keys:generate` | `node scripts/generate-keys.js` | Genera el par RSA 2048 de desarrollo (PKCS#8/SPKI) en `.env.keys`; no sobrescribe sin `--force` (`npm run keys:generate -- --force`). No modifica `.env` |

Nota: los scripts de base de datos cargan `.env` con `dotenv`. Sin `.env` los comandos que abren PostgreSQL fallan con `DATABASE_URL es requerida para configurar TypeORM del esquema app` o `DATABASE_URL_AUTH o DATABASE_URL es requerida para configurar TypeORM del esquema auth`.

## CI: workflow de auditoría

`.github/workflows/auditoria.yml` corre en cada pull request y push a `develop`/`main`, con Node 24:

- **calidad**: `npm ci`, `npm run build`, `npx tsc --noEmit -p tsconfig.json`, `npm run lint -- --max-warnings 0` y `npm test`.
- **e2e**: servicios PostgreSQL 17 y MongoDB 8. Prepara roles, esquemas y la extensión `uuid-ossp` como superusuario, instala con `npm ci`, aplica las migraciones con `npm run migration:run` (usa `DATABASE_URL` y `DATABASE_URL_AUTH` del job) y ejecuta `npm run test:e2e`.
- **semgrep**: análisis estático con las configuraciones `p/typescript` y `p/javascript`.
- **secretos**: Gitleaks sobre el historial del repositorio.
- **dependencias**: OSV-Scanner sobre `package-lock.json`.

## Estructura del repositorio

```text
.
├─ src/
│  ├─ main.ts                     # Bootstrap HTTP: cookie-parser, prefijo /api, CORS, puerto
│  ├─ main.spec.ts                # Prueba de cookie-parser y prefijo /api
│  ├─ app.module.ts               # Módulo raíz: config, bases, pipe, interceptor, filtro
│  ├─ app.controller.ts           # GET /api
│  ├─ app.service.ts              # Respuesta informativa del servicio
│  ├─ app.controller.spec.ts      # Prueba unitaria del controlador raíz
│  ├─ config/
│  │  ├─ env.validation.ts        # Validación de variables de entorno
│  │  ├─ env.validation.spec.ts   # Pruebas de validación
│  │  ├─ generate-keys.spec.ts    # Pruebas del script de claves RSA de desarrollo
│  │  ├─ database.module.ts       # Registra TypeORM (app/auth) y Mongoose
│  │  ├─ database.module.spec.ts  # Pruebas de la bandera DATABASE_ENABLED
│  │  ├─ typeorm.config.ts        # Opciones, entidades y migraciones por esquema
│  │  ├─ typeorm.config.spec.ts   # Pruebas de aislación de entidades y opciones
│  │  └─ mongoose.config.ts       # Opciones de Mongoose
│  ├─ database/
│  │  ├─ data-source-app.ts       # AppDataSource (esquema app) para TypeORM CLI
│  │  ├─ data-source-auth.ts      # AuthDataSource (esquema auth) para TypeORM CLI
│  │  ├─ data-source.ts           # Reexporta AppDataSource y AuthDataSource
│  │  ├─ cli.ts                   # CLI de migraciones y seed
│  │  ├─ cli.spec.ts              # Pruebas del CLI de migraciones
│  │  ├─ data-source.spec.ts      # Pruebas de los DataSource por esquema
│  │  └─ migrations/
│  │     ├─ app/                  # (se crea con la primera migración)
│  │     └─ auth/                 # (se crea con la primera migración)
│  └─ shared/
│     ├─ index.ts                 # Barrel de exportaciones de src/shared
│     ├─ auth/
│     │  ├─ jwt-payload.interface.ts
│     │  ├─ permissions.ts
│     │  ├─ dev-auth.guard.ts          # X-Dev-User en modo dev
│     │  ├─ jwt-auth.guard.ts          # RS256 contra JWKS
│     │  ├─ permissions.guard.ts       # @RequirePermissions
│     │  ├─ auth-guard.factory.ts      # Elige el guard según AUTH_MODE y NODE_ENV
│     │  ├─ public.decorator.ts        # @Public()
│     │  ├─ require-permissions.decorator.ts
│     │  ├─ current-user.decorator.ts
│     │  └─ *.spec.ts
│     ├─ contracts/
│     │  ├─ match-result.contract.ts   # ResultadoPartidoDto, GolDto, TiroDto, tipos
│     │  ├─ match-status.ts            # MatchStatus, MatchResult
│     │  └─ paginated-response.ts      # Respuesta paginada genérica
│     ├─ dto/
│     │  └─ pagination-query.dto.ts    # page y limit (máx. 100)
│     ├─ http/
│     │  ├─ http-exception.filter.ts   # Formato único de errores
│     │  └─ http-exception.filter.spec.ts
│     ├─ interfaces/
│     │  ├─ stats-applier.interface.ts
│     │  ├─ standings-applier.interface.ts
│     │  ├─ achievements-evaluator.interface.ts
│     │  ├─ notifier.interface.ts
│     │  ├─ match-recalculator.interface.ts
│     │  ├─ team-lookup.interface.ts
│     │  ├─ display-name-resolver.interface.ts
│     │  ├─ match-closed-context.ts
│     │  └─ injection-tokens.ts
│     └─ stubs/
│        ├─ stubs.module.ts            # Módulo que provee todos los stubs
│        ├─ stubs.module.spec.ts
│        └─ *.stub.ts                  # Implementaciones en memoria
├─ test/
│  ├─ app.e2e-spec.ts             # Prueba e2e base
│  ├─ jest-e2e.json               # Configuración Jest e2e (setupFiles: setup-e2e.ts)
│  └─ setup-e2e.ts                # Activa bases reales en E2E (DATABASE_ENABLED=true)
├─ docs/
│  ├─ spec/                       # Especificación técnica por dev y convenciones
│  ├─ reglas-integracion-shared.md
│  └─ fixes/fix-01-sync/          # Instrucciones de la última ronda de correcciones
├─ scripts/
│  └─ generate-keys.js            # `npm run keys:generate`: par RSA 2048 en .env.keys
├─ .env.example                   # Plantilla de variables de entorno
├─ package.json                   # Dependencias y scripts (único package.json)
├─ tsconfig.json / tsconfig.build.json
├─ nest-cli.json
├─ eslint.config.mjs              # ESLint 9 flat config + Prettier
├─ .prettierrc
├─ .github/pull_request_template.md
└─ .gitlab/merge_request_templates/Default.md
```

Los módulos de dominio (`auth`, `matches`, `seasons`/`stats`/`rankings`, `profile`/logros, `admin`) se agregan en `src/<modulo>/` a medida que avanzan los issues, con la estructura `src/<modulo>/<modulo>.module.ts`, controlador, servicio, `entities/`, `schemas/`, `dto/` y pruebas `*.spec.ts` junto al código.

## Cómo usar cada parte del repo

### `src/main.ts` y `src/app.module.ts`

`main.ts` crea la aplicación, registra `cookie-parser`, fija el prefijo global `/api`, habilita CORS si `ALLOWED_ORIGIN` tiene valor y escucha en `PORT` (3000 por defecto).

`AppModule` registra globalmente:

- `ConfigModule.forRoot({ isGlobal: true, validate })` con la validación de entorno.
- `ThrottlerModule` con 100 peticiones por minuto por IP y `ThrottlerGuard` global.
- `DatabaseModule` (TypeORM para `app` y `auth`, y Mongoose).
- Guard de autenticación global elegido por `createAuthGuard`: `DevAuthGuard` con `NODE_ENV=development` y `AUTH_MODE=dev`; `JwtAuthGuard` en el resto.
- `PermissionsGuard` global para `@RequirePermissions(...)`.
- `ValidationPipe` con `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`.
- `ClassSerializerInterceptor` para respetar `@Exclude()` en respuestas.
- `HttpExceptionFilter` para el formato uniforme de errores.

Ejemplo:

```bash
curl -i http://localhost:3000/api
# HTTP/1.1 200 OK
# {"service":"api"}
```

### `src/config/`

- `env.validation.ts` define `EnvironmentVariables`, el enum `AuthMode` y `validateEnv`. Cualquier variable obligatoria ausente o valor inválido detiene el arranque. `DATABASE_ENABLED` solo acepta `true` o `false` (por defecto `false`).
- `database.module.ts` registra dos conexiones TypeORM con nombre (`app` y `auth`) y una conexión Mongoose. Es `@Global()`. Con `NODE_ENV=test` no registra conexiones salvo que `DATABASE_ENABLED=true` (lo fija `test/setup-e2e.ts` en E2E); `shouldConnectDatabases` concentra la decisión.
- `typeorm.config.ts` construye las opciones de cada `DataSource` (`schema: 'app'` y `schema: 'auth'`, `synchronize: false`, migraciones por esquema).
- `mongoose.config.ts` construye las opciones de Mongoose a partir de `MONGO_URL`.

Ejemplo para conectar un módulo nuevo a las bases (los nombres de conexión son obligatorios porque no hay un DataSource `default`):

```ts
import { Module } from '@nestjs/common';
import { InjectDataSource, TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { DataSource } from 'typeorm';
import { Model } from 'mongoose';
import { Match } from './entities/match.entity';
import { MatchEvent, MatchEventSchema } from './schemas/match-event.schema';

@Module({
  imports: [
    TypeOrmModule.forFeature([Match], 'app'),
    MongooseModule.forFeature([
      { name: MatchEvent.name, schema: MatchEventSchema },
    ]),
  ],
})
export class MatchesModule {
  constructor(
    @InjectDataSource('app') private readonly dataSource: DataSource,
    @InjectModel(MatchEvent.name) private readonly events: Model<MatchEvent>,
  ) {}
}
```

Para operaciones que tocan más de una tabla usa siempre la transacción y pasa el `EntityManager` a los servicios llamados:

```ts
await this.dataSource.transaction(async (em) => {
  await em.save(entity);
  await this.otherService.apply(ctx, em);
});
```

No uses `synchronize: true`: los cambios de esquema van por migraciones.

### `src/database/`

- `data-source-app.ts` exporta una única instancia `AppDataSource` (esquema `app`, usa `DATABASE_URL`) y `data-source-auth.ts` exporta una única instancia `AuthDataSource` (esquema `auth`, usa `DATABASE_URL_AUTH` o, si falta, `DATABASE_URL`). TypeORM CLI exige una sola instancia `DataSource` por archivo, por eso hay un archivo por esquema.
- `data-source.ts` reexporta ambos DataSource para uso interno; no lo pases a `-d` de TypeORM CLI porque contiene dos instancias y el CLI lo rechaza.
- Las entidades están aisladas por esquema mediante `src/config/typeorm.config.ts`: `auth` carga solo `src/auth/**/*.entity.{ts,js}` y `app` recorre los directorios de `src/` (`appEntityGlobs` en `typeorm.config.ts`): carga `**/*.entity.{ts,js}` de cada directorio salvo `auth`, más las entidades en la raíz de `src/`. Las migraciones también están separadas: `migrations/app/` y `migrations/auth/`.
- `cli.ts` implementa `migration:run` (ejecuta `auth` y después `app`; inicializa y destruye cada conexión incluso si falla una migración, e intenta ambos esquemas), `migration:revert <app|auth>` (exige esquema explícito) y el stub de `seed`. La generación la hace el CLI oficial de TypeORM con `ts-node` (`typeorm-ts-node-commonjs`).
- `migrations/app/` y `migrations/auth/`: cada dueño agrega sus migraciones con prefijo de dev, por ejemplo `D2-CreateMatches` o `D5-CreateMatchReviews`. No escribas el timestamp en el nombre: TypeORM lo añade solo al generar, y un nombre como `1710000000000-D2-CreateMatches` genera una clase TypeScript inválida.

Uso:

```bash
npm run migration:generate:app -- src/database/migrations/app/NombreMigracion
npm run migration:generate:auth -- src/database/migrations/auth/NombreMigracion
npm run migration:run
npm run migration:revert:app
npm run migration:revert:auth
```

La generación requiere PostgreSQL levantado; TypeORM agrega el timestamp al nombre y escribe el archivo en la ruta indicada después de `--`. El `migration:generate` genérico falla (código distinto de cero) indicando qué script usar, y `migration:revert` sin esquema falla con un mensaje claro; también acepta `npm run migration:revert -- app` o `-- auth`.

Al escribir una migración, deja `synchronize: false` y no edites migraciones ya aplicadas. Las migraciones del esquema `auth` pertenecen a Dev 1; las de tablas de `app` a su dueño correspondiente.

### `src/shared/`

`src/shared` es la única vía de contrato entre módulos: ningún módulo importa código de otro módulo, sino estas interfaces, tokens, DTO y decoradores. Se importa con rutas relativas (por ejemplo `../../shared`) o desde el barrel `src/shared/index.ts`.

#### Contratos y DTO

Ejemplo de uso de los contratos del resultado (§9.3) y de paginación:

```ts
import type {
  ResultadoPartidoDto,
  GolDto,
  TiroDto,
  Dificultad,
  Equipo,
  ResultadoTiro,
  PaginationQueryDto,
  PaginatedResponse,
  MatchStatus,
  MatchResult,
  JwtPayload,
  Permission,
} from '../../shared';

const gol: GolDto = { t: 42, equipo: 'local', x: 0.31, y: 0.52 };
const tiro: TiroDto = { ...gol, resultado: 'gol' };
const resultado: ResultadoPartidoDto = {
  partidaId: 'uuid',
  duracionSeg: 120,
  marcador: { local: 1, rival: 0 },
  goles: [gol],
  tiros: [tiro],
};
```

Valores documentados:

- `MatchStatus`: `en_curso`, `terminado`, `anulado`.
- `MatchResult`: `win`, `draw`, `loss`.
- `Dificultad`: `facil`, `normal`, `dificil`.
- `ResultadoTiro`: `gol`, `atajado`, `desviado`.
- `PERMISSIONS` (`src/shared/auth/permissions.ts`): `matches.play`, `matches.void`, `reports.read`, `audit.read`, `users.manage`, `roles.assign`, `seasons.manage`. La matriz completa §11.5 se incorpora con el seed de D5-10.

Para paginar un endpoint, extiende o usa `PaginationQueryDto` (`page` desde 1, `limit` entre 1 y 100, por defecto 20) y responde con `PaginatedResponse<T>`:

```ts
@Get()
list(@Query() query: PaginationQueryDto): Promise<PaginatedResponse<ItemDto>> {
  return this.service.list(query.page, query.limit);
}
```

Respuesta esperada: `{ "items": [], "total": 0, "page": 1, "limit": 20 }`.

#### Autenticación y permisos

Los guards son globales. `createAuthGuard` (`src/shared/auth/auth-guard.factory.ts`) elige el guard de autenticación según la configuración:

- Con `NODE_ENV=development` y `AUTH_MODE=dev` se usa `DevAuthGuard`, que lee la cabecera `X-Dev-User` con un JSON y adjunta un `JwtPayload` en `request.user`.
- En cualquier otro caso se usa `JwtAuthGuard`: exige `Authorization: Bearer <token>`, obtiene la clave pública por `kid` desde `JWKS_URL` con `jwks-rsa` (caché y límite de peticiones), valida firma RS256 y `exp`, comprueba la forma de `JwtPayload` y adjunta `request.user`.

Las rutas sin token se marcan con `@Public()` (hoy solo lo respeta `JwtAuthGuard`); el resto requiere autenticación por defecto. Para exigir permisos se usa `@RequirePermissions(...)` con valores de `PERMISSIONS`; `PermissionsGuard` responde 403 si falta alguno y 401 si no hay usuario:

```ts
@Post(':id/void')
@RequirePermissions(PERMISSIONS.MATCHES_VOID)
voidMatch(@CurrentUser() user: JwtPayload) {
  return this.service.voidMatch(user.sub);
}
```

Ejemplo en modo `dev`:

```bash
curl -H 'X-Dev-User: {"sub":"11111111-1111-1111-1111-111111111111","roles":["admin"],"permissions":["matches.void"]}' \
  http://localhost:3000/api/recurso-protegido
```

- `sub` es obligatorio (string no vacío).
- `roles` y `permissions` son arreglos de strings; si faltan se asumen `[]`.
- `sid` es opcional; por defecto `dev-session`.
- La vigencia armada es de 15 minutos.
- Sin cabecera, JSON inválido o fuera de `NODE_ENV=development` + `AUTH_MODE=dev`, responde 401.

`npm run keys:generate` crea el par RSA 2048 de desarrollo en `.env.keys` (ignorado por Git; no sobrescribe un archivo existente sin `--force`) con `AUTH_PRIVATE_KEY` y `AUTH_PUBLIC_KEY`; copia esas dos variables a `.env`. Esas claves son de Dev 1 y no deben commitearse.

Para obtener datos del usuario autenticado usa `@CurrentUser()`:

```ts
import { Controller, Get } from '@nestjs/common';
import { CurrentUser, PERMISSIONS, RequirePermissions } from '../../shared';
import type { JwtPayload } from '../../shared';

@Controller('me')
export class MeController {
  @Get()
  @RequirePermissions(PERMISSIONS.MATCHES_PLAY)
  me(@CurrentUser() user: JwtPayload): JwtPayload {
    return user;
  }

  @Get('id')
  id(@CurrentUser('sub') userId: string): string {
    return userId;
  }
}
```

El `userId` sale siempre del token, nunca del cuerpo ni de la URL. Códigos esperados: 401 sin token, 403 sin permiso y 400 con DTO inválido.

#### Interfaces de extensión y stubs

Cada interfaz se inyecta con un token de `src/shared/interfaces/injection-tokens.ts`:

| Interfaz | Token | Implementa | Consume |
|---|---|---|---|
| `IStatsApplier` | `STATS_APPLIER` | Dev 3 | Dev 2 y Dev 3 |
| `IStandingsApplier` | `STANDINGS_APPLIER` | Dev 3 | Dev 2 y Dev 3 |
| `IAchievementsEvaluator` | `ACHIEVEMENTS_EVALUATOR` | Dev 4 | Dev 2 y Dev 3 |
| `INotifier` | `NOTIFIER` | Dev 4 | Dev 2 y Dev 5 |
| `IMatchRecalculator` | `MATCH_RECALCULATOR` | Dev 3 | Dev 5 |
| `ITeamLookup` | `TEAM_LOOKUP` | Dev 4 | Dev 2 |
| `IDisplayNameResolver` | `DISPLAY_NAME_RESOLVER` | Dev 4 | Dev 3 |

Mientras las implementaciones reales no estén listas, importa `StubsModule` en tu módulo:

```ts
import { Module } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import {
  NOTIFIER,
  STATS_APPLIER,
  StubsModule,
} from '../../shared';
import type {
  INotifier,
  IStatsApplier,
  MatchClosedContext,
} from '../../shared';
import type { EntityManager } from 'typeorm';

@Module({
  imports: [StubsModule],
})
export class MatchesModule {}

export class MatchesService {
  constructor(
    @Inject(STATS_APPLIER) private readonly stats: IStatsApplier,
    @Inject(NOTIFIER) private readonly notifier: INotifier,
  ) {}

  async close(ctx: MatchClosedContext, em: EntityManager): Promise<void> {
    await this.stats.apply(ctx, em);
    await this.notifier.notify(ctx.userId, 'achievement_earned', {
      code: 'first_goal',
    });
  }
}
```

Los stubs registran cada llamada por consola con prefijo `[StubsModule]` y no persisten datos. `ITeamLookup` devuelve `{ teamId: null, name: 'Mi equipo' }` e `IDisplayNameResolver` devuelve `"Jugador"` para cada `userId`. Los métodos que participan en una transacción reciben el `EntityManager` abierto por quien llama. En la integración final (D5-13) se retira `StubsModule` y cada dueño registra su implementación real con el mismo token.

#### Errores uniformes

`HttpExceptionFilter` transforma cualquier error HTTP al formato:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["dificultad must be one of the following values: facil, normal, dificil"],
  "path": "/api/matches/start",
  "timestamp": "2026-12-20T12:00:00.000Z"
}
```

Códigos esperados: 400 DTO inválido, 401 sin token, 403 sin permiso, 404 no existe o no es del usuario, 409 conflicto/repetido. El rate limit responde 429. Los errores no controlados responden 500 con `"Internal server error"` sin filtrar detalles internos.

### Pruebas

- Las pruebas unitarias viven junto al código como `*.spec.ts` y se ejecutan con `npm test`. El `jest` de `package.json` usa `rootDir: "src"`. Con `NODE_ENV=test` y sin `DATABASE_ENABLED=true`, `DatabaseModule` no registra TypeORM ni Mongoose: `npm test` no abre conexiones ni requiere PostgreSQL o MongoDB levantados.
- Las pruebas e2e viven en `test/` como `*.e2e-spec.ts`, usan Supertest y se ejecutan con `npm run test:e2e`. Requieren PostgreSQL y MongoDB levantados y `.env` (o variables de entorno) apuntando a bases de prueba aisladas (`arcade_futbol_test`; ver [Bases de prueba para E2E](#bases-de-prueba-para-e2e)).
- `test/setup-e2e.ts` se ejecuta antes de importar `AppModule` porque está declarado en `setupFiles` de `test/jest-e2e.json`; fija `NODE_ENV=test` y `DATABASE_ENABLED=true`. Si las bases no están disponibles, `npm run test:e2e` falla con un error de conexión identificable, nunca con un falso éxito.
- No dejes `DATABASE_ENABLED=true` de forma permanente en `.env` ni en tu entorno: las pruebas unitarias deben seguir sin conexiones y E2E nunca debe apuntar a bases de desarrollo o producción.

Comandos típicos:

```bash
npm test
npm test -- dev-auth.guard.spec.ts
npm run test:cov
npm run test:e2e
```

Ejemplo mínimo de prueba unitaria junto al código:

```ts
import { Test } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  it('responde el servicio', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    expect(moduleRef.get(AppController).getInfo()).toEqual({ service: 'api' });
  });
});
```

### Documentación

- `docs/spec/00-convenciones.md`: reglas comunes de estructura, validación y errores.
- `docs/spec/01-contratos-shared.md`: contrato compartido, interfaces, stubs y `DevAuthGuard`.
- `docs/spec/dev1-identidad.md` … `docs/spec/dev4-perfil-logros.md`: especificación de cada dueño.
- `docs/spec/dev5-plataforma-admin.md`: plataforma, admin, seed, pruebas e integración.
- `docs/spec/integracion.md`: orden de integración y lista de verificación final.
- `docs/reglas-integracion-shared.md`: reglas de uso de `src/shared`.
- `docs/fixes/fix-01-sync/`: instrucciones de la ronda de correcciones de infraestructura.

### Flujo de trabajo y convenciones

- Ramas `feat/<dev>-<tema>`; merge requests pequeños (menos de 400 líneas) y revisados por otro dev.
- No edites carpetas de otros dueños; si falta algo de otro módulo, usa `src/shared` o pide un issue cruzado.
- Tablas y columnas en inglés y `snake_case`; propiedades TypeScript en `camelCase` con `@Column({ name: 'created_at' })`.
- Propiedades internas sensibles como `password_hash` y `token_hash` llevan `@Exclude()`; el `ClassSerializerInterceptor` global las omite en respuestas.
- DTO derivados con `@nestjs/mapped-types` (`PartialType`, `PickType`, `OmitType`, `IntersectionType`); no copies DTO a mano.
- El `userId` siempre sale de `@CurrentUser()`, nunca del cuerpo ni de la URL.
- Transacciones con `dataSource.transaction(...)` pasando el `EntityManager`.
- Paginación `?page=1&limit=20`, máximo 100, respuesta `{ items, total, page, limit }`.
- Antes de cerrar cualquier issue ejecuta y adjunta evidencia:

```bash
npm run build
npm run lint
npm test
npm run test:e2e
```

## Endpoints actuales y módulos previstos

El endpoint base, público en ambos modos (`dev` y `jwt`), es:

| Método | Ruta | Acceso | Respuesta |
|---|---|---|---|
| `GET` | `/api` | `@Public()` (responde sin credenciales en `dev` y en `jwt`) | `{ "service": "api" }` |

El resto de rutas requiere autenticación por defecto. `@Public()` abre una ruta en ambos modos (`DevAuthGuard` en `dev` y `JwtAuthGuard` en `jwt`).

Los módulos de dominio del spec son (Dev 1 a Dev 4 ya están integrados en `develop`; el `admin` de Dev 5 sigue pendiente):

| Módulo | Dueño | Responsabilidad | Referencia |
|---|---|---|---|
| `auth` | Dev 1 | Registro, login, refresh, sesiones, JWKS, salud y admin de usuarios | `docs/spec/dev1-identidad.md` |
| `matches` | Dev 2 | Iniciar/cerrar partidas, eventos, tiros, historial, dificultades | `docs/spec/dev2-partidas.md` |
| `seasons`, `stats`, `rankings` | Dev 3 | Temporadas, estadísticas, ranking y recálculo | `docs/spec/dev3-competencia.md` |
| `profile`, logros, notificaciones, encuesta | Dev 4 | Perfil, equipo, logros, avisos y encuesta | `docs/spec/dev4-perfil-logros.md` |
| `admin` | Dev 5 | Dashboard, partidas admin, anulación, actividad y encuesta | `docs/spec/dev5-plataforma-admin.md` |

## Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| `Configuracion de entorno invalida: ...` al arrancar | Falta `.env` o una variable obligatoria | Copia `.env.example` a `.env` y revisa los valores |
| `DATABASE_URL es requerida para configurar TypeORM del esquema app` o `DATABASE_URL_AUTH o DATABASE_URL es requerida ...` | Ejecutaste un script de base de datos sin `.env` | Crea `.env` en la raíz del repo |
| `password authentication failed for user "app_user"` | No ejecutaste el SQL de preparación o usas otras credenciales | Revisa roles y `DATABASE_URL`/`DATABASE_URL_AUTH` |
| `ECONNREFUSED` hacia PostgreSQL | El servicio no está iniciado | Inicia el servicio de PostgreSQL y prueba `pg_isready` |
| `ECONNREFUSED` hacia MongoDB | El servicio no está iniciado | Inicia MongoDB y prueba `mongosh --eval "db.runCommand({ ping: 1 })"` |
| `npm run test:e2e` falla con `ECONNREFUSED` o error de conexión | Las bases de prueba no están levantadas o `.env` no apunta a `arcade_futbol_test` | Levanta PostgreSQL y MongoDB, verifica con `pg_isready`/`mongosh` y configura `.env` con las bases de prueba aisladas |
| `401` al llamar a una ruta protegida en modo `dev` | Falta la cabecera `X-Dev-User` | Envía la cabecera `X-Dev-User` (solo en desarrollo; las rutas `@Public()` no la necesitan) |
| El frontend recibe error de CORS | `ALLOWED_ORIGIN` no incluye su origen | Agrega el origen separado por coma o reinicia con el valor correcto |
| `EADDRINUSE` en el puerto 3000 | Otro proceso usa el puerto | Cambia `PORT` en `.env` |
| `npm run seed` imprime `pendiente` | El seed real llega con D5-10 | Usa los sub-seeds/migraciones a medida que estén disponibles |
| `npm run migration:generate` falla pidiendo un esquema | El comando genérico no elige esquema para evitar ambigüedad | Usa `npm run migration:generate:app -- src/database/migrations/app/NombreMigracion` o `npm run migration:generate:auth -- src/database/migrations/auth/NombreMigracion` |
| `npm run migration:revert` falla pidiendo un esquema | La reversión exige indicar `app` o `auth` | Usa `npm run migration:revert:app` o `npm run migration:revert:auth` |

## Lista de verificación para un compañero nuevo

1. `npm install` termina sin errores con Node 20.19 o superior.
2. PostgreSQL y MongoDB están iniciados (`pg_isready` y `mongosh --eval "db.runCommand({ ping: 1 })"`).
3. Ejecutaste el SQL de preparación y existen `app_user`, `auth_user`, `arcade_futbol`, `app` y `auth`.
4. `.env` existe y tiene `NODE_ENV`, `DATABASE_URL`, `DATABASE_URL_AUTH`, `MONGO_URL`, `JWKS_URL` y `AUTH_MODE`.
5. `npm run build`, `npm run lint` y `npm test` pasan sin bases levantadas; `npm run test:e2e` pasa con PostgreSQL y MongoDB de prueba levantados y `.env` apuntando a `arcade_futbol_test`.
6. `npm run start:dev` levanta la API y `GET /api` sin cabecera devuelve `{"service":"api"}`.
7. Cuando existan `activity_logs` y `auth_audit`, `getIndexes()` en `mongosh` muestra los índices TTL de 90 días (`expireAfterSeconds: 7776000`).