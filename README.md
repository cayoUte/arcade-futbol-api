# Arcade Fútbol API

Backend del juego Arcade Fútbol. Es un **único proyecto NestJS 11** con TypeScript estricto, TypeORM sobre PostgreSQL (esquemas `auth` y `app`), Mongoose sobre MongoDB, validación con `class-validator`/`class-transformer`, pruebas con Jest + Supertest y documentación en `docs/`.

> Nota de estructura: donde el spec menciona `apps/api`, `apps/auth` o `packages/shared`, el código vive en `src/`, `src/shared/` y `src/database/`. No hay workspaces ni `package.json` adicionales.

## Estado actual

| Issue D5 | Alcance | Estado |
|---|---|---|
| D5-01 | Scaffold base, scripts, ESLint/Prettier | Implementado |
| D5-02 | Contratos compartidos, interfaces, stubs y `DevAuthGuard` | Implementado |
| D5-03 | Configuración común: entorno, TypeORM, Mongoose, pipe, interceptor y filtro | Implementado |
| D5-04 | Guía de entorno local sin Docker | Este README |
| D5-05 … D5-13 | Guards JWT/permisos, módulos admin, `activity_logs`, encuesta, seed, health/Swagger, e2e/carga e integración final | Pendientes |

Consecuencias prácticas del estado actual:

- `GET /api` es el único endpoint de la API por ahora.
- `DevAuthGuard` existe, pero todavía no está registrado globalmente (llega con D5-05).
- `src/database/migrations/app` y `src/database/migrations/auth` están vacíos hasta que cada dueño agregue sus migraciones.
- `npm run seed` y `npm run migration:generate` aún son stubs (D5-10 y D5-03/D5-07 los completan).
- En `NODE_ENV=test` `DatabaseModule` no abre conexiones a PostgreSQL ni MongoDB, para que las pruebas unitarias corran sin servicios levantados.

## Requisitos

- **Node.js 20 LTS** y npm (el repo trae `package-lock.json`; usa `npm install`, no instales con otro gestor).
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
4. Verifica que compila y que la API arranca:

```bash
npm run build
npm run start:dev
```

En otra terminal:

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
| `JWKS_URL` | Sí | — | `http://localhost:3000/api/.well-known/jwks.json` | Clave pública para validar JWT RS256 (D5-05) |
| `NODE_ENV` | No | `development` en `.env.example` | `development` | Con `development` y `AUTH_MODE=dev` se habilita `DevAuthGuard`; en `test` no se abren conexiones a bases |
| `AUTH_MODE` | No | `dev` | `dev` o `jwt` | `dev` usa `X-Dev-User`; `jwt` valida tokens reales |
| `ALLOWED_ORIGIN` | No | — | `http://localhost:5173,http://localhost:5174` | Orígenes CORS permitidos (separados por coma); si falta, no se habilita CORS |
| `COOKIE_SECURE` | No | `false` | `false` | Controla cookies seguras en desarrollo local sin HTTPS |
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
| `npm run test:e2e` | `jest --config ./test/jest-e2e.json` | Pruebas e2e (`test/**/*.e2e-spec.ts`) con Supertest |
| `npm run migration:run` | CLI de `src/database/cli.ts` | Ejecuta migraciones de `auth` y después de `app` |
| `npm run migration:revert` | CLI de `src/database/cli.ts` | Revierte la última migración de `app` (el reverso de `auth` aún no está implementado) |
| `npm run migration:generate` | CLI de `src/database/cli.ts` | Pendiente: hoy imprime instrucciones en lugar de generar |
| `npm run seed` | CLI de `src/database/cli.ts` | Pendiente: hoy imprime `seed: pendiente (issue D5-10)` |

Nota: los scripts de base de datos cargan `.env` con `dotenv`. Sin `.env` fallan en `src/database/data-source.ts` con `DATABASE_URL es requerida para configurar TypeORM`.

## Estructura del repositorio

```text
.
├─ src/
│  ├─ main.ts                     # Bootstrap HTTP: prefijo /api, CORS, puerto
│  ├─ app.module.ts               # Módulo raíz: config, bases, pipe, interceptor, filtro
│  ├─ app.controller.ts           # GET /api
│  ├─ app.service.ts              # Respuesta informativa del servicio
│  ├─ app.controller.spec.ts      # Prueba unitaria del controlador raíz
│  ├─ config/
│  │  ├─ env.validation.ts        # Validación de variables de entorno
│  │  ├─ env.validation.spec.ts   # Pruebas de validación
│  │  ├─ database.module.ts       # Registra TypeORM (app/auth) y Mongoose
│  │  ├─ typeorm.config.ts        # Opciones de cada DataSource
│  │  └─ mongoose.config.ts       # Opciones de Mongoose
│  ├─ database/
│  │  ├─ data-source.ts           # AppDataSource y AuthDataSource para CLI TypeORM
│  │  ├─ cli.ts                   # CLI de migraciones y seed
│  │  └─ migrations/
│  │     ├─ app/                  # Migraciones del esquema app (vacío por ahora)
│  │     └─ auth/                 # Migraciones del esquema auth (vacío por ahora)
│  └─ shared/
│     ├─ index.ts                 # Barrel de exportaciones de src/shared
│     ├─ auth/
│     │  ├─ jwt-payload.interface.ts
│     │  ├─ permissions.ts
│     │  ├─ dev-auth.guard.ts
│     │  ├─ dev-auth.guard.spec.ts
│     │  └─ current-user.decorator.ts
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
│  └─ jest-e2e.json               # Configuración Jest e2e
├─ docs/
│  ├─ spec/                       # Especificación técnica por dev y convenciones
│  ├─ reglas-integracion-shared.md
│  └─ issues/d5/                  # Issues locales de Dev 5 (ignorados por git)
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

`main.ts` crea la aplicación, fija el prefijo global `/api`, habilita CORS si `ALLOWED_ORIGIN` tiene valor y escucha en `PORT` (3000 por defecto).

`AppModule` registra globalmente:

- `ConfigModule.forRoot({ isGlobal: true, validate })` con la validación de entorno.
- `DatabaseModule` (TypeORM para `app` y `auth`, y Mongoose).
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

- `env.validation.ts` define `EnvironmentVariables`, el enum `AuthMode` y `validateEnv`. Cualquier variable obligatoria ausente o valor inválido detiene el arranque.
- `database.module.ts` registra dos conexiones TypeORM con nombre (`app` y `auth`) y una conexión Mongoose. Es `@Global()`.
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

- `data-source.ts` exporta `AppDataSource` (esquema `app`, usa `DATABASE_URL`) y `AuthDataSource` (esquema `auth`, usa `DATABASE_URL_AUTH` o, si falta, `DATABASE_URL`). Lo consumen el CLI y TypeORM.
- `cli.ts` implementa `migration:run`, `migration:revert` y los stubs de `migration:generate` y `seed`.
- `migrations/app/` y `migrations/auth/`: cada dueño agrega sus migraciones con prefijo de dev, por ejemplo `1710000000000-D2-CreateMatches.ts` o `1710000000000-D5-CreateMatchReviews.ts`.

Uso:

```bash
npm run migration:run
npm run migration:revert
```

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

#### Autenticación de desarrollo

`DevAuthGuard` solo se activa con `NODE_ENV=development` y `AUTH_MODE=dev`. Lee la cabecera `X-Dev-User` con un JSON y adjunta un `JwtPayload` en `request.user`:

```bash
curl -H 'X-Dev-User: {"sub":"11111111-1111-1111-1111-111111111111","roles":["admin"],"permissions":["matches.void"]}' \
  http://localhost:3000/api/recurso-protegido
```

- `sub` es obligatorio (string no vacío).
- `roles` y `permissions` son arreglos de strings; si faltan se asumen `[]`.
- `sid` es opcional; por defecto `dev-session`.
- La vigencia armada es de 15 minutos.
- Sin cabecera, JSON inválido o fuera de `NODE_ENV=development` + `AUTH_MODE=dev`, responde 401.
- En pruebas manuales puedes usar `@UseGuards(DevAuthGuard)` en un controlador; el registro global corresponde a D5-05.

Para obtener datos del usuario autenticado usa `@CurrentUser()`:

```ts
import { Controller, Get } from '@nestjs/common';
import { CurrentUser, JwtPayload, PERMISSIONS } from '../../shared';

@Controller('me')
export class MeController {
  @Get()
  me(@CurrentUser() user: JwtPayload): JwtPayload {
    return user;
  }

  @Get('id')
  id(@CurrentUser('sub') userId: string): string {
    return userId;
  }
}
```

El `userId` sale siempre del token, nunca del cuerpo ni de la URL. Cuando el guard JWT real esté activo (D5-05), la API validará RS256 contra `JWKS_URL` y exigirá permisos con `@RequirePermissions(...)`.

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

Códigos esperados: 400 DTO inválido, 401 sin token, 403 sin permiso, 404 no existe o no es del usuario, 409 conflicto/repetido. Los errores no controlados responden 500 con `"Internal server error"` sin filtrar detalles internos.

### Pruebas

- Las pruebas unitarias viven junto al código como `*.spec.ts` y se ejecutan con `npm test`. El `jest` de `package.json` usa `rootDir: "src"`.
- Las pruebas e2e viven en `test/` como `*.e2e-spec.ts`, usan Supertest y se ejecutan con `npm run test:e2e`.
- En `NODE_ENV=test` las conexiones a PostgreSQL y MongoDB no se abren, así que las pruebas actuales no requieren servicios levantados.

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
- `docs/issues/d5/`: issues locales de Dev 5 (ignorados por git; no están en clones limpios).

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

Hoy solo existe:

| Método | Ruta | Acceso | Respuesta |
|---|---|---|---|
| `GET` | `/api` | Público | `{ "service": "api" }` |

Los módulos previstos por el spec (aún no implementados en este árbol) son:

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
| `DATABASE_URL es requerida para configurar TypeORM` | Ejecutaste un script de base de datos sin `.env` | Crea `.env` en la raíz del repo |
| `password authentication failed for user "app_user"` | No ejecutaste el SQL de preparación o usas otras credenciales | Revisa roles y `DATABASE_URL`/`DATABASE_URL_AUTH` |
| `ECONNREFUSED` hacia PostgreSQL | El servicio no está iniciado | Inicia el servicio de PostgreSQL y prueba `pg_isready` |
| `ECONNREFUSED` hacia MongoDB | El servicio no está iniciado | Inicia MongoDB y prueba `mongosh --eval "db.runCommand({ ping: 1 })"` |
| El frontend recibe error de CORS | `ALLOWED_ORIGIN` no incluye su origen | Agrega el origen separado por coma o reinicia con el valor correcto |
| `EADDRINUSE` en el puerto 3000 | Otro proceso usa el puerto | Cambia `PORT` en `.env` |
| `npm run seed` imprime `pendiente` | El seed real llega con D5-10 | Usa los sub-seeds/migraciones a medida que estén disponibles |
| `npm run migration:generate` solo imprime ayuda | Generador pendiente en el CLI actual | Crea la migración a mano en `src/database/migrations/{app,auth}/` con prefijo de dev y ejecuta `npm run migration:run` |

## Lista de verificación para un compañero nuevo

1. `npm install` termina sin errores con Node 20 LTS.
2. PostgreSQL y MongoDB están iniciados (`pg_isready` y `mongosh --eval "db.runCommand({ ping: 1 })"`).
3. Ejecutaste el SQL de preparación y existen `app_user`, `auth_user`, `arcade_futbol`, `app` y `auth`.
4. `.env` existe y tiene `NODE_ENV`, `DATABASE_URL`, `DATABASE_URL_AUTH`, `MONGO_URL`, `JWKS_URL` y `AUTH_MODE`.
5. `npm run build`, `npm run lint`, `npm test` y `npm run test:e2e` pasan.
6. `npm run start:dev` levanta la API y `curl http://localhost:3000/api` devuelve `{"service":"api"}`.
7. Cuando existan `activity_logs` y `auth_audit`, `getIndexes()` en `mongosh` muestra los índices TTL de 90 días (`expireAfterSeconds: 7776000`).
