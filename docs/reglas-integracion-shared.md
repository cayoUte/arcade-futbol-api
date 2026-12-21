# Reglas de integracion de `src/shared`

`src/shared` concentra los contratos entre modulos. Ningun modulo importa codigo de otro modulo: consume estas interfaces, tipos y tokens con rutas relativas.

## Contratos y tipos

- `JwtPayload`: payload del token de acceso (`sub`, `sid`, `roles`, `permissions`, `iat`, `exp`).
- `ResultadoPartidoDto`, `GolDto`, `TiroDto`, `Dificultad`, `Equipo`, `ResultadoTiro`: contrato del resultado (§9.3).
- `MatchStatus` (`en_curso`, `terminado`, `anulado`) y `MatchResult` (`win`, `draw`, `loss`).
- `PERMISSIONS` / `Permission`: permisos documentados en el repositorio. La matriz completa (§11.5) se incorpora con el seed (D5-10).
- `PaginationQueryDto` y `PaginatedResponse<T>`: paginacion comun (`page=1`, `limit=20`, maximo 100).

## Interfaces de extension e inyeccion

Cada interfaz se inyecta con su token de `interfaces/injection-tokens.ts`:

| Interfaz | Token | Implementa | Consume |
| --- | --- | --- | --- |
| `IStatsApplier` | `STATS_APPLIER` | Dev 3 | Dev 2 y Dev 3 |
| `IStandingsApplier` | `STANDINGS_APPLIER` | Dev 3 | Dev 2 y Dev 3 |
| `IAchievementsEvaluator` | `ACHIEVEMENTS_EVALUATOR` | Dev 4 | Dev 2 y Dev 3 |
| `INotifier` | `NOTIFIER` | Dev 4 | Dev 2 y Dev 5 |
| `IMatchRecalculator` | `MATCH_RECALCULATOR` | Dev 3 | Dev 5 |
| `ITeamLookup` | `TEAM_LOOKUP` | Dev 4 | Dev 2 |
| `IDisplayNameResolver` | `DISPLAY_NAME_RESOLVER` | Dev 4 | Dev 3 |

- Los metodos que participan en una transaccion reciben el `EntityManager` abierto por quien llama.
- Importa `StubsModule` en el modulo que necesite los stubs: registra implementaciones en memoria que escriben en consola (`"Mi equipo"` y `"Jugador"` como valores por defecto).
- Integracion final: se retira `StubsModule` y cada dueño registra su implementacion real con el mismo token.

## Autenticacion en desarrollo

- `DevAuthGuard` solo funciona con `NODE_ENV=development` y `AUTH_MODE=dev`.
- Lee la cabecera `X-Dev-User` con un JSON `{ "sub": "uuid", "roles": ["admin"], "permissions": ["matches.void"] }` y adjunta un `JwtPayload` en `request.user` (`sid` opcional, por defecto `dev-session`; vigencia de 15 minutos).
- `@CurrentUser()` devuelve el `JwtPayload` o una de sus propiedades: `@CurrentUser('sub')`.
- El `userId` sale siempre del token, nunca del cuerpo ni de la URL.
- En produccion no se registra: se usa `JwtAuthGuard` con `AUTH_MODE=jwt`.
