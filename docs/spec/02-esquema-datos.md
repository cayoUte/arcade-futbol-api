# Esquema de datos

**Estado: propuesta pendiente de aprobación del equipo.** 18 tablas en PostgreSQL y 6 colecciones en MongoDB. Ninguna existe todavía en `develop` (commit `c97bcc3`).

## Cómo leerlo
- Es la referencia única de columnas, tipos, nulos, índices y dueños.
- **Origen de cada fila:** `E` = la definen `docs/spec/` o `src/shared/`, al menos en nombre; `P` = propuesta de este documento.
- Aun en las filas `E`, el **tipo, largo, nulo y valor por defecto son propuestos** salvo que la especificación o un contrato los fije.
- Todas las columnas son `NOT NULL` salvo las marcadas «nulo».
- Cambiar algo aquí requiere acuerdo del dueño y de quien lo consume, antes de generar la migración.

## Convenciones (propuestas salvo nombres)
- Tablas y columnas en `snake_case`; propiedades TypeScript en `camelCase` con `name`.
- `uuid` generado: `@PrimaryGeneratedColumn('uuid')`. `int` generado: `@PrimaryGeneratedColumn()`.
- Fechas: `timestamptz`.
- En MongoDB, los `uuid` se guardan como `string`.
- Sin claves foráneas entre tablas de dueños distintos. Las de `user_id` hacia `auth.users` llegan en la integración (semana 3).

## Tipos fijados por los contratos
| Contrato | Consecuencia |
|---|---|
| `MatchClosedContext.difficultyId: number` | `difficulty_id` es `int` |
| `MatchClosedContext.seasonId: string \| null` | `season_id` es `uuid` nulo en `matches` |
| `ITeamLookup.teamId: string \| null` | `teams.id` es `uuid`; `matches.team_id` es nulo |

## PostgreSQL · esquema `auth` (8 tablas)

### `auth.users`
Dueño: Dev 1 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `uuid` | PK | E |
| `email` | `varchar(254)` | único, en minúsculas | E |
| `username` | `varchar(30)` | único | E |
| `password_hash` | `varchar(72)` | `@Exclude()` | E |
| `status` | `enum user_status` | `active`, `blocked`; defecto `active` | E |
| `created_at` | `timestamptz` | defecto `now()` | E |

### `auth.roles`
Dueño: Dev 1 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `int` | PK | E |
| `name` | `varchar(20)` | único: `player`, `admin` | E |
| `description` | `varchar(200)` | nulo | E |

### `auth.permissions`
Dueño: Dev 1 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `int` | PK | E |
| `code` | `varchar(50)` | único; valores de `PERMISSIONS` | E |
| `description` | `varchar(200)` | nulo | E |

### `auth.user_roles`
Dueño: Dev 1 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `user_id` | `uuid` | PK, FK `users` ON DELETE CASCADE | E |
| `role_id` | `int` | PK, FK `roles` | E |
| `assigned_at` | `timestamptz` | defecto `now()` | E |

### `auth.role_permissions`
Dueño: Dev 1 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `role_id` | `int` | PK, FK `roles` ON DELETE CASCADE | E |
| `permission_id` | `int` | PK, FK `permissions` | E |

### `auth.sessions`
Dueño: Dev 1 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `uuid` | PK | E |
| `user_id` | `uuid` | FK `users` ON DELETE CASCADE; índice | E |
| `user_agent` | `varchar(255)` | nulo | E |
| `ip` | `varchar(45)` | nulo | E |
| `created_at` | `timestamptz` | defecto `now()` | E |
| `last_used_at` | `timestamptz` | defecto `now()` | E |
| `expires_at` | `timestamptz` | creación + 8 h | E |
| `revoked_at` | `timestamptz` | nulo | E |

### `auth.refresh_tokens`
Dueño: Dev 1 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `uuid` | PK | E |
| `session_id` | `uuid` | FK `sessions` ON DELETE CASCADE; índice | E |
| `token_hash` | `char(64)` | único; SHA-256 en hex; `@Exclude()` | E |
| `issued_at` | `timestamptz` | defecto `now()` | E |
| `expires_at` | `timestamptz` |  | E |
| `used_at` | `timestamptz` | nulo | E |

### `auth.password_reset_tokens`
Dueño: Dev 1 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `uuid` | PK | E |
| `user_id` | `uuid` | FK `users` ON DELETE CASCADE | E |
| `token_hash` | `char(64)` | único; `@Exclude()` | E |
| `created_by` | `uuid` | FK `users` | E |
| `expires_at` | `timestamptz` | creación + 15 min | E |
| `used_at` | `timestamptz` | nulo | E |

## PostgreSQL · esquema `app` (10 tablas)

### `app.difficulty_levels`
Dueño: Dev 2 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `int` | PK | E |
| `code` | `varchar(10)` | único: `facil`, `normal`, `dificil` | E |
| `name` | `varchar(30)` |  | E |
| `description` | `varchar(200)` | nulo | E |
| `sort_order` | `smallint` |  | E |

### `app.matches`
Dueño: Dev 2 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `uuid` | PK | E |
| `user_id` | `uuid` | sin FK | E |
| `team_id` | `uuid` | nulo, sin FK | E |
| `team_name` | `varchar(30)` |  | E |
| `difficulty_id` | `int` | FK `difficulty_levels` | E |
| `season_id` | `uuid` | nulo, sin FK | E |
| `status` | `enum match_status` | `en_curso`, `terminado`, `anulado`; defecto `en_curso` | E |
| `started_at` | `timestamptz` | defecto `now()` | E |
| `finished_at` | `timestamptz` | nulo | E |
| `duration_seconds` | `smallint` | nulo | E |
| `goals_for` | `smallint` | nulo | E |
| `goals_against` | `smallint` | nulo | E |

- CHECK: si `status = terminado`, `finished_at`, `duration_seconds`, `goals_for` y `goals_against` no son nulos (E).
- Índice `(user_id, started_at)` (P).

### `app.seasons`
Dueño: Dev 3 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `uuid` | PK | E |
| `name` | `varchar(60)` |  | E |
| `starts_at` | `timestamptz` |  | E |
| `ends_at` | `timestamptz` | CHECK `ends_at > starts_at` | E |
| `status` | `enum season_status` | `draft`, `active`, `closed`; defecto `draft` | E |

- Índice único parcial `uq_seasons_active` sobre `status` donde `status = 'active'` (E).

### `app.user_stats`
Dueño: Dev 3 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `user_id` | `uuid` | PK, sin FK | E |
| `matches_played` | `int` | defecto 0 | E |
| `wins` | `int` | defecto 0 | E |
| `draws` | `int` | defecto 0 | E |
| `losses` | `int` | defecto 0 | E |
| `goals_for` | `int` | defecto 0 | E |
| `goals_against` | `int` | defecto 0 | E |

- Ningún contador puede ser negativo: CHECK `>= 0` (P).

### `app.season_standings`
Dueño: Dev 3 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `season_id` | `uuid` | PK, FK `seasons` | E |
| `user_id` | `uuid` | PK, sin FK | E |
| `difficulty_id` | `int` | PK, sin FK | E |
| `played` | `int` | defecto 0 | E |
| `points` | `int` | defecto 0 | E |
| `goal_diff` | `int` | defecto 0; admite negativos | E |

- Índice `(season_id, difficulty_id, points DESC, goal_diff DESC)` (E).

### `app.player_profiles`
Dueño: Dev 4 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `user_id` | `uuid` | PK, sin FK | E |
| `display_name` | `varchar(30)` | defecto `Jugador` | E |
| `avatar_code` | `varchar(3)` | defecto `a01`; lista `a01` a `a12` | E |
| `updated_at` | `timestamptz` | defecto `now()` | E |

### `app.teams`
Dueño: Dev 4 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `uuid` | PK | E |
| `user_id` | `uuid` | único, sin FK | E |
| `name` | `varchar(30)` | 2 a 30 caracteres | E |
| `short_code` | `varchar(4)` | 2 a 4 mayúsculas | E |
| `color` | `varchar(7)` | formato `#RRGGBB` | E |

### `app.achievements`
Dueño: Dev 4 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `int` | PK | E |
| `code` | `varchar(30)` | único | E |
| `name` | `varchar(60)` |  | E |
| `description` | `varchar(200)` |  | E |

### `app.user_achievements`
Dueño: Dev 4 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `user_id` | `uuid` | PK, sin FK | E |
| `achievement_id` | `int` | PK, FK `achievements` | E |
| `match_id` | `uuid` | sin FK; índice | E |
| `earned_at` | `timestamptz` | defecto `now()` | E |

### `app.match_reviews`
Dueño: Dev 5 · Semana 2

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `id` | `uuid` | PK | E |
| `match_id` | `uuid` | sin FK; índice | E |
| `admin_id` | `uuid` | sin FK | E |
| `action` | `varchar(20)` | CHECK `void` | E |
| `reason` | `varchar(300)` | 10 a 300 caracteres | E |
| `created_at` | `timestamptz` | defecto `now()` | E |

## MongoDB (6 colecciones)

### `auth_audit`
Dueño: Dev 1 · Semana 2

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `user_id` | `string` | nulo si el correo no existe | E |
| `event` | `string` | `login`, `login_failed`, `refresh`, `refresh_reuse`, `logout`, `password_change`, `password_reset`, `user_blocked`, `roles_changed` | E |
| `ok` | `boolean` |  | E |
| `ip` | `string` | nulo | E |
| `user_agent` | `string` | nulo | E |
| `at` | `date` | defecto ahora | E |

- Índices `{ user_id: 1, at: 1 }` y TTL de 90 días sobre `at` (E).

### `match_events`
Dueño: Dev 2 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `match_id` | `string` |  | E |
| `t` | `number` | 0 a 120 | E |
| `type` | `string` | `goal`, `shot` | E |
| `team` | `string` | `local`, `rival` | E |
| `x` | `number` | 0 a 1 | E |
| `y` | `number` | 0 a 1 | E |
| `outcome` | `string` | nulo en `goal`; `gol`, `atajado`, `desviado` en `shot` | E |

- Índice `{ match_id: 1, t: 1 }` (E).

### `match_stats`
Dueño: Dev 2 · Semana 1

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `match_id` | `string` | único | E |
| `local.shots` | `number` | defecto 0 | P |
| `local.shots_on_target` | `number` | defecto 0 | P |
| `rival.shots` | `number` | defecto 0 | P |
| `rival.shots_on_target` | `number` | defecto 0 | P |

### `notifications`
Dueño: Dev 4 · Semana 2

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `user_id` | `string` |  | E |
| `type` | `string` | `achievement_earned`, `match_voided`, `survey_available` | E |
| `payload` | `object` |  | E |
| `read_at` | `date` | nulo, defecto `null` | E |
| `created_at` | `date` | defecto ahora | E |

- Índice `{ user_id: 1, created_at: -1 }` (E; el orden descendente es P).

### `survey_responses`
Dueño: Dev 4 · Semana 3

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `user_id` | `string` |  | E |
| `match_id` | `string` | único | E |
| `answers` | `array` | 3 a 5 elementos `{ question_id, value }`, `value` de 1 a 5 | E |
| `comment` | `string` | nulo, máximo 300 | E |
| `at` | `date` | defecto ahora | E |

### `activity_logs`
Dueño: Dev 5 · Semana 2

| Columna | Tipo | Reglas | Origen |
|---|---|---|---|
| `user_id` | `string` |  | E |
| `action` | `string` |  | E |
| `detail` | `object` | nulo | E |
| `at` | `date` | defecto ahora | E |

- Índices `{ action: 1, at: 1 }` y TTL de 90 días sobre `at` (E).

## Acceso a datos de otro dueño
Se hace con SQL parametrizado, nunca importando la entidad ajena.

| Quién | Tabla ajena | Acceso | Semana |
|---|---|---|---|
| Dev 2 | `app.seasons` | Lee `id`, `status` | 1 |
| Dev 4 | `app.user_stats` | Inserta `user_id` | 1 |
| Dev 4 | `app.matches` | Lee `id`, `user_id`, `status` | 2 y 3 |
| Dev 3 | `app.matches` | Lee y bloquea la fila; cambia `status` a `anulado` | 3 |
| Dev 5 | `app.matches` | Lee para panel y listado | 2 |
| Dev 5 | `auth.users` | Solo conteo, con `SELECT` concedido a `app_user` | 2 |

## Por aprobar antes de la primera migración
1. Tipos, largos y nulos de las tablas anteriores.
2. Campos de `match_stats` y nombre `question_id` en la encuesta.
3. Matriz de roles y permisos (§11.5), que no está en el repositorio. Supuesto: `player` = `matches.play`; `admin` = todos.
4. Si `season_id`, `team_id` y `difficulty_id` entre dueños tendrán clave foránea en la integración.