> Base: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Adaptado al proyecto único NestJS 11 de este repositorio.

## Dev 4 · Perfil, logros y comunicación (módulos en `src/`)

Dev 4 es dueño de lo que el jugador ve de sí mismo: perfil, equipo, logros, avisos y encuesta. También implementa las reglas de logros y el notificador que usan los demás.

### Dependencias de otros

Solo `src/shared` y el `DevAuthGuard`. Los logros se evalúan con el `MatchClosedContext` recibido, sin consultar módulos ajenos; para estadísticas acumuladas (por ejemplo “10 partidas”) cuenta directamente las filas de `matches` con una consulta propia de solo lectura sobre la tabla, sin importar el módulo de Dev 2.

### Entidades y esquemas

| Almacén | Elemento | Detalle |
| --- | --- | --- |
| PostgreSQL `app` | `PlayerProfile` | user\_id (PK), display\_name, avatar\_code, updated\_at |
| PostgreSQL `app` | `Team` | id, user\_id (único), name, short\_code, color |
| PostgreSQL `app` | `Achievement` | id, code (único), name, description |
| PostgreSQL `app` | `UserAchievement` | user\_id, achievement\_id, match\_id, earned\_at; PK (user\_id, achievement\_id) |
| MongoDB | `notifications` | user\_id, type, payload, read\_at, created\_at; índice `{ user_id, created_at }` |
| MongoDB | `survey_responses` | user\_id, match\_id (único), answers, comment, at |

### Endpoints

| Endpoint | Función |
| --- | --- |
| `GET /api/me/profile`, `PATCH /api/me/profile` | Ver y editar nombre visible y avatar |
| `GET /api/me/team`, `PUT /api/me/team` | Ver y reemplazar equipo |
| `GET /api/me/achievements` | Logros obtenidos y pendientes |
| `GET /api/achievements` | Catálogo |
| `GET /api/notifications` | Lista paginada con `unreadCount` |
| `PATCH /api/notifications/:id/read` | Marcar como leído |
| `POST /api/surveys` | Responder la encuesta de una partida |

### Aprovisionamiento en el primer acceso

`ProvisioningService.ensureUser(userId, email)` crea, de forma idempotente, el perfil, el equipo por defecto y la fila de `user_stats`. Se invoca desde un `ProvisioningInterceptor` global de la API que se ejecuta una vez por usuario por proceso (caché en memoria de ids ya aprovisionados). Usa `INSERT ... ON CONFLICT DO NOTHING` para soportar peticiones simultáneas.

`user_stats` pertenece a Dev 3; para no depender de su entidad, Dev 4 inserta la fila con una consulta SQL directa a la tabla (`INSERT INTO app.user_stats (user_id) VALUES ($1) ON CONFLICT DO NOTHING`). Acordar este contrato con Dev 3 el día 1.

### DTO con mapped types

```ts
export class CreateTeamDto {
  @IsString() @Length(2, 30) name: string;
  @IsString() @Matches(/^[A-Z]{2,4}$/) shortCode: string;
  @IsHexColor() color: string;
}
export class UpdateTeamDto extends PartialType(CreateTeamDto) {}
export class UpdateProfileDto extends PartialType(
  PickType(ProfileBaseDto, ['displayName', 'avatarCode'] as const),
) {}
```

El código de avatar se valida contra una lista fija en `src/shared` (por ejemplo `a01` a `a12`).

### Logros: reglas de `IAchievementsEvaluator`

| Código | Regla al cerrar una partida |
| --- | --- |
| `first_goal` | El usuario marcó al menos un gol y no tenía este logro |
| `first_win` | `goalsFor > goalsAgainst` y no tenía este logro |
| `clean_sheet` | `goalsAgainst = 0` |
| `hard_win` | Victoria con dificultad `dificil` |
| `ten_matches` | Cuenta de partidas `terminado` del usuario llega a 10 |

- `evaluate` inserta en `user_achievements` solo los nuevos (`ON CONFLICT DO NOTHING`) y devuelve la lista de códigos recién obtenidos.
- `revoke` elimina los logros cuyo `match_id` sea la partida anulada y vuelve a evaluar los que dependan de acumulados (`ten_matches`) contando las partidas que sigan siendo `terminado`.
- Cada regla es una clase pequeña con la interfaz `AchievementRule`, registrada en un arreglo: añadir un logro no modifica el servicio.

### Notificaciones (`INotifier`)

- `notify` inserta un documento en `notifications`. No lanza errores hacia afuera: captura y registra.
- Tipos iniciales: `achievement_earned`, `match_voided`, `survey_available`.
- `GET /api/notifications` devuelve `{ items, total, unreadCount }`; el contador sale de un `countDocuments({ read_at: null })`.
- `PATCH /api/notifications/:id/read` solo actúa sobre avisos propios y es idempotente.

### Encuesta

1. DTO: de 3 a 5 respuestas (`@ArrayMinSize(3)`, `@ArrayMaxSize(5)`), cada una con `questionId` y valor 1 a 5; `comment` opcional de máximo 300 caracteres.
2. Comprueba que la partida existe, es del usuario y está `terminado` (consulta de solo lectura a `matches`).
3. El índice único sobre `match_id` hace que un segundo envío devuelva 409.

### Qué entrega al resto

- `AchievementsService` e `NotificationsService` exportados con sus tokens de inyección.
- Una implementación de `IDisplayNameResolver` y otra de `ITeamLookup` (ver tabla de interfaces) para que Dev 2 y Dev 3 las usen en la integración.
- Sub-seed con perfiles, equipos, avisos y 5 logros en el catálogo.

### Pruebas mínimas

- El aprovisionamiento no duplica datos con dos peticiones simultáneas.
- Cada regla de logro, con una partida que la cumple y otra que no.
- Un logro ya obtenido no se repite; `revoke` lo elimina.
- Sigla en minúsculas o color inválido dan 400; un usuario no puede modificar el equipo de otro.
- Marcar como leído un aviso ajeno da 404.
- Encuesta repetida da 409; encuesta de partida ajena o en curso da 404 o 400.
