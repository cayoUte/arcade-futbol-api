> Base: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Adaptado al proyecto único NestJS 11 de este repositorio.

## Dev 3 · Competencia (módulos `src/seasons`, `src/stats` y `src/rankings`)

Dev 3 es dueño de todo lo que se calcula a partir de partidas terminadas: temporadas, estadísticas personales, puntos y ranking, y el recálculo cuando una partida se anula.

### Dependencias de otros

Solo `src/shared`. Sus servicios reciben el `MatchClosedContext` y el `EntityManager` como parámetros, así que se prueban sin el módulo de partidas. Para sus pruebas inserta filas de `matches` con una fábrica de prueba propia (`MatchFactory`) y no importa nada de Dev 2.

### Entidades (PostgreSQL `app`)

| Entidad | Columnas | Restricciones |
| --- | --- | --- |
| `Season` | id, name, starts\_at, ends\_at, status | status `draft`, `active`, `closed`; índice único parcial `WHERE status = 'active'` garantiza una sola activa |
| `UserStats` | user\_id, matches\_played, wins, draws, losses, goals\_for, goals\_against | una fila por usuario; valores por defecto 0 |
| `SeasonStanding` | season\_id, user\_id, difficulty\_id, played, points, goal\_diff | PK compuesta (season\_id, user\_id, difficulty\_id); índice `(season_id, difficulty_id, points DESC, goal_diff DESC)` |

El índice único parcial se crea en la migración con SQL directo, porque TypeORM no lo expresa con decoradores en todos los casos.

### Endpoints

| Endpoint | Acceso | Función |
| --- | --- | --- |
| `GET /api/seasons` | Usuario | Lista de temporadas |
| `POST /api/admin/seasons` | Admin (`seasons.manage`) | Crear temporada |
| `PATCH /api/admin/seasons/:id` | Admin (`seasons.manage`) | Editar, activar o cerrar |
| `GET /api/rankings` | Usuario | `?seasonId=&difficulty=&page=&limit=` |
| `GET /api/me/stats` | Usuario | Estadísticas del usuario |

El namespace `/api/admin` es compartido: `/api/admin/seasons` pertenece a Dev 3 y el resto de `/api/admin/*` (dashboard, partidas, anulación, actividad y encuesta) al módulo `src/admin` de Dev 5. Todos usan los guards globales y el permiso `seasons.manage` vive en `src/shared/auth/permissions.ts`.

Los DTO de temporadas se derivan: `UpdateSeasonDto = PartialType(CreateSeasonDto)`; `ChangeSeasonStatusDto = PickType(CreateSeasonDto, [...])` más el estado.

### Servicios que implementan interfaces

**`StatsService` (`IStatsApplier`)**

- `apply`: hace upsert de `user_stats` y suma `matches_played`, la columna de victoria, empate o derrota, y los goles.
- `revert`: la operación contraria, sin dejar valores negativos.

**`StandingsService` (`IStandingsApplier`)**

- Si la partida no tiene `season_id`, no hace nada.
- Puntos: victoria 3, empate 1, derrota 0; `goal_diff` suma goles a favor menos goles en contra.
- Upsert con `INSERT ... ON CONFLICT DO UPDATE` para evitar condiciones de carrera entre dos partidas del mismo usuario.
- `revert` resta lo mismo.

**`RecalculationService` (`IMatchRecalculator`)**

1. Dentro de la transacción recibida, bloquea la partida y comprueba que esté `terminado`.
2. Construye el `MatchClosedContext` desde la fila.
3. Llama a `revert` de stats y standings, y a `revoke` de `IAchievementsEvaluator`.
4. Cambia el estado a `anulado`.
5. La inserción en `match_reviews` y la validación del motivo las hace Dev 5; este servicio no escribe esa tabla.

### Reglas de ranking

- Una tabla por temporada y dificultad. La temporada por defecto es la activa.
- Orden: puntos descendente, luego `goal_diff`, luego `played` ascendente, luego `user_id` para un orden estable.
- La respuesta incluye `position`, nombre visible, `played`, `points` y `goalDiff`. El correo no se expone nunca.
- El nombre visible viene de `player_profiles`; para no depender de Dev 4, el servicio usa un `IDisplayNameResolver` de `src/shared` (stub devuelve `"Jugador"`). En la integración se reemplaza por la implementación de Dev 4.
- Las partidas anuladas no cuentan, porque `revert` ya restó sus puntos.

### Qué entrega al resto

- Las tres implementaciones de interfaz, exportadas como proveedores con sus tokens de inyección.
- Sub-seed: una temporada activa y unas 15 filas de standings para usuarios ficticios.

### Pruebas mínimas

- Victoria, empate y derrota suman los puntos correctos.
- `apply` seguido de `revert` deja la base como estaba.
- No se pueden activar dos temporadas a la vez (conflicto o la anterior se cierra, según regla acordada).
- El orden del ranking respeta los tres criterios de desempate.
- Una partida sin temporada actualiza stats pero no standings.
- Dos `apply` concurrentes del mismo usuario no pierden puntos.
- Prueba de integración CA-13: el ranking coincide con las partidas terminadas no anuladas.
- Prueba de integración CA-14: anular recalcula estadísticas, ranking y logros.
