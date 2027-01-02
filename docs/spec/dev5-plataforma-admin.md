> Base: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Adaptado al proyecto único NestJS 11 de este repositorio.

## Dev 5 · Plataforma y administración (proyecto único, `src/shared` y módulo `src/admin`)

Dev 5 tiene dos papeles. Primero es la base de todos: proyecto único, configuración común, contratos y guards, que debe entregar en los primeros dos días. Después es dueño del panel de administración de la API, el seed, las pruebas de extremo a extremo y la integración final.

No hay monorepo, workspaces, `apps/` ni `packages/`: todo vive en `src/` con un solo `package.json` raíz. Donde las secciones de otros devs digan `apps/auth`, `apps/api` o `packages/shared`, se traduce a módulos en `src/` y a `src/shared/`.

### Orden obligatorio de la semana 1

| Plazo | Entrega | Quién espera |
| --- | --- | --- |
| Día 1 | Proyecto único con `npm install` funcionando y `npm run build` compilando | Todos |
| Día 2 | `src/shared` con contrato, `JwtPayload`, interfaces, stubs y `DevAuthGuard` | Dev 2, 3 y 4 |
| Día 2 | `ConfigModule`, `DataSource` de TypeORM y conexión a Mongoose | Todos |
| Día 3 | README de entorno local sin Docker | Todos |

Hasta que llegue cada entrega, los demás escriben entidades, DTO y servicios en su carpeta, que no la necesitan.

### Proyecto único

```text
/
  package.json              // único package.json, sin workspaces
  tsconfig.json
  tsconfig.build.json
  nest-cli.json
  src/
    main.ts                 // prefijo global /api, CORS y puerto 3000
    app.module.ts           // config, bases, pipe, interceptor y filtro
    shared/                 // Dev 5: contratos, interfaces, tokens, stubs y guards
    auth/                   // Dev 1
    matches/                // Dev 2
    seasons/ stats/ rankings/ // Dev 3
    profile/ ...            // Dev 4
    admin/                  // Dev 5
    database/
      migrations/app/
      migrations/auth/
      cli.ts
      data-source.ts
      data-source-app.ts      // DataSource único del esquema app para TypeORM CLI
      data-source-auth.ts     // DataSource único del esquema auth para TypeORM CLI
  test/
  docs/
  .env.example
```

Scripts en la raíz: `build`, `start`, `start:dev`, `start:prod`, `lint`, `test`, `test:e2e`, `migration:generate`, `migration:generate:app`, `migration:generate:auth`, `migration:run`, `migration:revert`, `migration:revert:app`, `migration:revert:auth`, `seed`. No existen `start:auth` ni `start:api`: hay un solo servicio en 3000. `keys:generate` (par RSA de desarrollo de Dev 1) se añade en D5-05 y escribe `.env.keys` (ignorado por Git) para copiar `AUTH_PRIVATE_KEY` y `AUTH_PUBLIC_KEY` a `.env`; `migration:generate:app` y `migration:generate:auth` usan `typeorm-ts-node-commonjs` con el DataSource dedicado de cada esquema (el `migration:generate` genérico falla indicando el esquema); `seed` se completa en D5-10 y `migration:revert:app` / `migration:revert:auth` cubren ambos esquemas (el `migration:revert` genérico exige `app` o `auth`).

### Configuración común

- `ConfigModule.forRoot` global con validación `class-validator` en `src/config/env.validation.ts`:
  - Obligatorias: `DATABASE_URL`, `MONGO_URL`, `JWKS_URL`.
  - Opcionales: `DATABASE_URL_AUTH` (si falta usa `DATABASE_URL`; conviene definirla para el usuario `auth_user`), `AUTH_MODE` (`dev` por defecto o `jwt`), `ALLOWED_ORIGIN` (orígenes separados por coma), `COOKIE_SECURE` (`false` por defecto), `PORT` (3000 por defecto), `ADMIN_SEED_PASSWORD` (obligatoria para el seed) y `NODE_ENV` (`development` habilita `DevAuthGuard`; `.env.example` lo fija).
  - Las claves RSA `AUTH_PRIVATE_KEY` y `AUTH_PUBLIC_KEY` de Dev 1 se generan con `npm run keys:generate` en `.env.keys` (ignorado por Git), se copian a `.env` y se documentan en `.env.example` al implementar D5-05.
- Dos `DataSource` de TypeORM con nombre (`app` y `auth`) dentro del mismo proceso, con `schema` distinto y usuario de base de datos propio (`auth_user` solo escribe en `auth`; `app_user` solo escribe en `app`). Cada uno aísla sus entidades (`auth` solo `src/auth/**`; `app` el resto de `src/**` excluyendo `src/auth`) y sus migraciones; para TypeORM CLI se exponen en `data-source-app.ts` y `data-source-auth.ts` (una única instancia por archivo).
- Migraciones: un directorio por esquema en `src/database/migrations/`; el nombre lleva prefijo de dev (`D2-CreateMatches`) para evitar choques. No escribas el timestamp en el nombre: TypeORM lo añade solo al generar, y escribirlo a mano genera una clase TypeScript inválida.
- Filtro global de excepciones con el formato `{ statusCode, error, message, path, timestamp }`.

### Autenticación dentro de la API

- `JwtAuthGuard`: valida firma RS256 con la clave pública obtenida de `JWKS_URL` (`jwks-rsa`, caché y límite de peticiones), comprueba `exp` y adjunta `JwtPayload` a la petición.
- `PermissionsGuard` con el decorador `@RequirePermissions('matches.void')`: compara contra `payload.permissions`; devuelve 403 si falta alguno. Los permisos válidos salen de `src/shared/auth/permissions.ts`.
- `cookie-parser` se registra en `src/main.ts` antes de atender peticiones; la política de la cookie de refresh (HttpOnly, Secure según `COOKIE_SECURE`, SameSite=Strict, path=/api/auth) es responsabilidad de Dev 1.
- Con `AUTH_MODE=dev` se registra `DevAuthGuard` en lugar de `JwtAuthGuard`; ambos exponen `@CurrentUser()`. `@Public()` (decorador en `src/shared/auth/`) marca las rutas sin token de acceso: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `POST /api/auth/password/reset`, `GET /api/.well-known/jwks.json` y `GET /api/health`; cada una aplica su propia validación (cookie o token de un solo uso). El resto requiere autenticación por defecto.
- `ThrottlerModule` global con límite razonable (por ejemplo 100 peticiones por minuto por IP), registrado en D5-05.

### Módulo admin (`src/admin`)

| Endpoint | Permiso | Función |
| --- | --- | --- |
| `GET /api/admin/dashboard` | `reports.read` | Usuarios, partidas del día y partidas por dificultad |
| `GET /api/admin/matches` | `reports.read` | Partidas con filtros y paginación |
| `POST /api/admin/matches/:id/void` | `matches.void` | Anular con motivo |
| `GET /api/admin/activity` | `audit.read` | Consulta de `activity_logs` |
| `GET /api/admin/surveys` | `reports.read` | Resumen de la encuesta |

**Anulación:** en una sola transacción inserta `match_reviews` (`action: 'void'`, motivo obligatorio de 10 a 300 caracteres) y llama a `IMatchRecalculator.voidMatch`. Después notifica con `INotifier` y registra en `activity_logs`.

**Dashboard:** `COUNT(*)` por estado y dificultad con `QueryBuilder`. El número de usuarios sale de una consulta de solo lectura al esquema `auth` con el usuario `app_user` (permiso `SELECT` concedido solo para este conteo).

**Encuesta:** agregación `$unwind` y `$group` sobre `answers` para el promedio por pregunta, más el conteo de comentarios.

**Actividad:** `ActivityInterceptor` registra en `activity_logs` (`user_id`, `action`, `detail`, `at`) las acciones de escritura de la API. Índice `{ action, at }` y TTL de 90 días.

### Entidad propia

| Entidad | Columnas |
| --- | --- |
| `MatchReview` | id, match\_id, admin\_id, action, reason, created\_at |

### Seed y pruebas

- `npm run seed` ejecuta, en orden: catálogos y permisos (Dev 1 y Dev 2), usuarios y roles, administrador con contraseña desde `ADMIN_SEED_PASSWORD`, temporada (Dev 3), perfiles y logros (Dev 4) y partidas (Dev 2). Debe ser idempotente.
- Las pruebas unitarias (`*.spec.ts` junto al código, `npm test`) no requieren PostgreSQL ni MongoDB. En `NODE_ENV=test`, `DatabaseModule` no abre conexiones para sostener esa regla.
- Pruebas de extremo a extremo con Supertest (`npm run test:e2e`) sobre el único servicio y bases de prueba reales: registro, login, iniciar, terminar, ranking, anulación y comprobación de que el ranking cambia. D5-12 habilitará las conexiones reales en los e2e con una bandera explícita (`DATABASE_ENABLED=true`), porque `NODE_ENV=test` se reserva para el modo sin bases de las unitarias.
- Carga ligera: script que envía 20 `finish` simultáneos de usuarios distintos y confirma que no hay errores.

### Integración final (semana 3)

1. Retirar los stubs de `StubsModule` y registrar las implementaciones reales de Dev 3 y Dev 4.
2. Migración que crea las claves foráneas de `app.*.user_id` hacia `auth.users(id)`.
3. Arrancar con `AUTH_MODE=jwt` y `NODE_ENV` distinto de `development`, y repetir las pruebas de extremo a extremo.
4. Verificar los números del requisito: 18 tablas y 6 colecciones con datos (CA-15).

### Pruebas mínimas

- 401 sin token, 403 sin permiso y 400 con DTO inválido en un endpoint de ejemplo (CA-04).
- Un `player` recibe 403 en cualquier `/api/admin/*`.
- Anular sin motivo da 400; anular una partida ya anulada da 409.
- El TTL de `activity_logs` está definido en el índice (consulta a `getIndexes`).
