> Fuente: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Contenido sin cambios; solo se separó por archivo.

## Dev 2 · Partidas (apps/api, módulo matches)

Dev 2 es dueño del ciclo de vida de una partida: iniciarla, validar y cerrar su resultado, y consultar el historial. Es el módulo que orquesta a los de Dev 3 y Dev 4 mediante interfaces.

### Dependencias de otros

Solo los stubs de packages/shared y el `DevAuthGuard`. No necesita ninguna implementación real de Dev 1, 3 ni 4 para terminar y probar todo su trabajo.

### Entidades y esquemas

| Almacén | Elemento | Detalle |
| --- | --- | --- |
| PostgreSQL `app` | `DifficultyLevel` | id, code, name, description, sort\_order; seed de `facil`, `normal`, `dificil` |
| PostgreSQL `app` | `Match` | id uuid, user\_id, team\_id, team\_name, difficulty\_id, season\_id, status, started\_at, finished\_at, duration\_seconds, goals\_for, goals\_against |
| MongoDB | `match_events` | match\_id, t, type (`goal` o `shot`), team, x, y, outcome; índice `{ match_id, t }` |
| MongoDB | `match_stats` | match\_id único, tiros y tiros a puerta por equipo |

`Match.status` es un enum `en_curso`, `terminado`, `anulado`. Un `CHECK` exige que `finished_at`, `duration_seconds`, `goals_for` y `goals_against` sean no nulos cuando el estado es `terminado`.

### Endpoints

| Endpoint | Función |
| --- | --- |
| `POST /api/matches/start` | Crea la partida `en_curso`; devuelve `{ partidaId }` |
| `POST /api/matches/:id/finish` | Valida el resultado y cierra la partida |
| `GET /api/matches` | Historial paginado con filtros `difficulty` y `result` (`win`, `draw`, `loss`) |
| `GET /api/matches/:id` | Detalle: marcador, goles, estadísticas |
| `GET /api/matches/:id/events` | Eventos de la partida |
| `GET /api/matches/:id/shots` | Mapa de tiros en cuadrícula 10 × 6 |
| `GET /api/difficulties` | Catálogo de dificultades |

### Start

1. DTO: `{ dificultad: 'facil' | 'normal' | 'dificil' }`.
2. Resuelve `difficulty_id`, el equipo del usuario (nombre para `team_name`) y la temporada activa si existe.
3. Para el equipo usa `ITeamLookup` (interfaz pequeña que Dev 5 incluye en shared, con stub que devuelve `"Mi equipo"`). Así no depende del módulo de equipos de Dev 4.
4. Inserta la fila `en_curso` con `started_at = now()`.

### Finish: validación del resultado (§11.6)

El DTO anidado usa `@ValidateNested` y `@Type(() => GolDto)`. Reglas, en este orden:

1. La partida existe y es del usuario; si no, 404.
2. Si ya está `terminado` o `anulado`, 409.
3. Tiempo transcurrido desde `started_at` entre 110 segundos y 10 minutos; si no, 400.
4. `marcador.local` y `marcador.rival` coinciden con la cantidad de goles de cada equipo.
5. Máximo 30 goles y 300 tiros; `x` e `y` entre 0 y 1; `t` entre 0 y 120; `duracionSeg` entre 110 y 125.
6. Cada gol corresponde a un tiro con `resultado: 'gol'`.

Se aplica bloqueo pesimista (`FOR UPDATE`) sobre la fila de la partida para que dos envíos simultáneos no cierren dos veces.

### Cierre transaccional

```ts
await this.dataSource.transaction(async (em) => {
  const match = await em.findOne(Match, { where: { id }, lock: { mode: 'pessimistic_write' } });
  // validar estado
  match.status = 'terminado';
  match.finishedAt = new Date();
  // ... marcador y duración
  await em.save(match);
  const ctx = this.buildContext(match, dto);
  await this.stats.apply(ctx, em);          // IStatsApplier
  await this.standings.apply(ctx, em);      // IStandingsApplier
  newAchievements = await this.achievements.evaluate(ctx, em); // IAchievementsEvaluator
});
// fuera de la transacción:
try { await this.saveMongo(match, dto); await this.notifier.notify(...); }
catch (e) { this.logger.error(e); }  // el marcador ya está guardado
```

La respuesta de `finish` incluye `{ partidaId, marcador, logrosNuevos }`.

### Persistencia en MongoDB

- Cada gol se guarda como documento `goal`, y el tiro que lo produjo además como `shot` con `outcome: 'gol'`.
- `match_stats` calcula tiros y tiros a puerta por equipo (`atajado` y `gol` cuentan a puerta).
- Si MongoDB falla, el error se registra y la respuesta sigue siendo exitosa.

### Mapa de tiros

Agregación `$group` sobre `match_events` con `type: 'shot'`: `cellX = floor(x * 10)` (limitado a 9), `cellY = floor(y * 6)` (limitado a 5). Responde un arreglo de `{ cx, cy, total, goles }`. Debe incluir un parámetro opcional `team`.

### Qué entrega al resto

- La entidad `Match`, que Dev 3 y Dev 5 consultan para anulaciones y paneles.
- La interfaz `ITeamLookup` y el servicio de cierre que usa las cuatro interfaces de packages/shared.
- Sub-seed con 30 partidas variadas en varios usuarios ficticios, repartidas entre dificultades.

### Pruebas mínimas

- Start crea la fila y devuelve el id; sin token, 401.
- Finish rechaza: partida ajena, repetida (409), muy corta, muy larga, marcador incoherente, coordenadas fuera de rango, DTO incompleto.
- Dos `finish` simultáneos: uno 200, el otro 409.
- Con un notificador que lanza error, el marcador se conserva.
- Si una interfaz de la transacción lanza error, la partida sigue `en_curso`.
- Un usuario no ve partidas de otro (404).
