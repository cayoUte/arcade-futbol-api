> Fuente: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Contenido sin cambios; solo se separó por archivo.

## Dev 5 · Plataforma y administración (monorepo, packages/shared, apps/api admin)

Dev 5 tiene dos papeles. Primero es la base de todos: monorepo, configuración común, contratos y guards, que debe entregar en los primeros dos días. Después es dueño del panel de administración de la API, el seed, las pruebas de extremo a extremo y la integración final.

### Orden obligatorio de la semana 1

| Plazo | Entrega | Quién espera |
| --- | --- | --- |
| Día 1 | Monorepo con `npm install` funcionando y los dos proyectos Nest compilando | Todos |
| Día 2 | `packages/shared` con contrato, `JwtPayload`, interfaces, stubs y `DevAuthGuard` | Dev 2, 3 y 4 |
| Día 2 | `ConfigModule`, `DataSource` de TypeORM y conexión a Mongoose | Todos |
| Día 3 | README de entorno local sin Docker | Todos |

Hasta que llegue cada entrega, los demás escriben entidades, DTO y servicios en su carpeta, que no la necesitan.

### Monorepo

```text
/
  package.json              // workspaces: apps/*, packages/*
  tsconfig.base.json
  apps/auth/                // Dev 1
  apps/api/                 // Dev 2, 3, 4, 5
  packages/shared/          // Dev 5
  packages/db/              // migraciones y seed global
  docs/
  .env.example
```

Scripts en la raíz: `start:auth`, `start:api`, `migration:generate`, `migration:run`, `migration:revert`, `seed`, `test`, `lint`.

### Configuración común

- `ConfigModule.forRoot` con validación `class-validator` de variables: `DATABASE_URL`, `MONGO_URL`, `JWKS_URL`, `AUTH_MODE` (`dev` o `jwt`), `ALLOWED_ORIGIN`, `COOKIE_SECURE`.
- Dos `DataSource` de TypeORM, uno por servicio, con `schema` distinto y usuario de base de datos propio (`auth_user` solo escribe en `auth`; `app_user` solo escribe en `app`).
- Migraciones: un directorio por esquema; el nombre lleva prefijo de dev (`1710000000000-D2-CreateMatches.ts`) para evitar choques.
- Filtro global de excepciones con el formato `{ statusCode, error, message, path, timestamp }`.

### Autenticación dentro de la API

- `JwtAuthGuard`: valida firma RS256 con la clave pública obtenida de `JWKS_URL` (`jwks-rsa`, caché y límite de peticiones), comprueba `exp` y adjunta `JwtPayload` a la petición.
- `PermissionsGuard` con el decorador `@RequirePermissions('matches.void')`: compara contra `payload.permissions`; devuelve 403 si falta alguno.
- Con `AUTH_MODE=dev` se registra `DevAuthGuard` en lugar de `JwtAuthGuard`; ambos exponen `@CurrentUser()`.
- `ThrottlerModule` global con límite razonable (por ejemplo 100 peticiones por minuto por IP).

### Módulo admin (apps/api)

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
- Pruebas de extremo a extremo con Supertest levantando auth y API con bases de prueba reales: registro, login, iniciar, terminar, ranking, anulación y comprobación de que el ranking cambia.
- Carga ligera: script que envía 20 `finish` simultáneos de usuarios distintos y confirma que no hay errores.

### Integración final (semana 3)

1. Retirar los stubs de `StubsModule` y registrar las implementaciones reales de Dev 3 y Dev 4.
2. Migración que crea las claves foráneas de `app.*.user_id` hacia `auth.users(id)`.
3. Arrancar con `AUTH_MODE=jwt` y repetir las pruebas de extremo a extremo.
4. Verificar los números del requisito: 18 tablas y 6 colecciones con datos (CA-15).

### Pruebas mínimas

- 401 sin token, 403 sin permiso y 400 con DTO inválido en un endpoint de ejemplo (CA-04).
- Un `player` recibe 403 en cualquier `/api/admin/*`.
- Anular sin motivo da 400; anular una partida ya anulada da 409.
- El TTL de `activity_logs` está definido en el índice (consulta a `getIndexes`).
