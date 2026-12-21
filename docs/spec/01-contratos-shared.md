> Base: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Adaptado al proyecto único NestJS 11 de este repositorio.

## Contratos compartidos (src/shared)

Todo vive en el único proyecto NestJS, dentro de `src/shared/`; no hay `packages/` ni workspaces. Dev 5 los publica en los primeros dos días. Con ellos, cada dev programa contra interfaces y stubs, sin esperar el código de otro.

### Payload del token de acceso

```ts
export interface JwtPayload {
  sub: string;          // users.id
  sid: string;          // sessions.id
  roles: string[];      // ['player'] | ['admin']
  permissions: string[]; // ['matches.play', ...]
  iat: number;
  exp: number;
}
```

La lista de permisos vive en `src/shared/auth/permissions.ts` (`PERMISSIONS`): `matches.play`, `matches.void`, `reports.read`, `audit.read`, `users.manage`, `roles.assign` y `seasons.manage`. La matriz completa de roles y permisos (§11.5) se carga en el seed (D5-10).

### Contrato del resultado (§9.3 del GDD)

```ts
export type Dificultad = 'facil' | 'normal' | 'dificil';
export type Equipo = 'local' | 'rival';
export type ResultadoTiro = 'gol' | 'atajado' | 'desviado';

export interface GolDto { t: number; equipo: Equipo; x: number; y: number }
export interface TiroDto extends GolDto { resultado: ResultadoTiro }
export interface ResultadoPartidoDto {
  partidaId: string;
  duracionSeg: number;
  marcador: { local: number; rival: number };
  goles: GolDto[];
  tiros: TiroDto[];
}
```

### Interfaces de extensión

Cada una la implementa un dev distinto del que la consume. Todas reciben el `EntityManager` de la transacción abierta.

```ts
export interface MatchClosedContext {
  matchId: string;
  userId: string;
  seasonId: string | null;
  difficultyId: number;
  goalsFor: number;
  goalsAgainst: number;
  result: ResultadoPartidoDto;
}

export interface IStatsApplier {            // Dev 3
  apply(ctx: MatchClosedContext, em: EntityManager): Promise<void>;
  revert(ctx: MatchClosedContext, em: EntityManager): Promise<void>;
}
export interface IStandingsApplier {        // Dev 3
  apply(ctx: MatchClosedContext, em: EntityManager): Promise<void>;
  revert(ctx: MatchClosedContext, em: EntityManager): Promise<void>;
}
export interface IAchievementsEvaluator {   // Dev 4
  evaluate(ctx: MatchClosedContext, em: EntityManager): Promise<string[]>; // códigos nuevos
  revoke(ctx: MatchClosedContext, em: EntityManager): Promise<void>;
}
export interface INotifier {                // Dev 4
  notify(userId: string, type: string, payload: object): Promise<void>;
}
export interface IMatchRecalculator {       // Dev 3
  voidMatch(matchId: string, adminId: string, reason: string, em: EntityManager): Promise<void>;
}
```

Cada interfaz se inyecta con un token de `src/shared/interfaces/injection-tokens.ts` (`STATS_APPLIER`, `STANDINGS_APPLIER`, etc.). `src/shared/stubs/stubs.module.ts` exporta `StubsModule` con implementaciones en memoria que registran en consola; el módulo real del dev dueño lo reemplaza al estar listo.

### DevAuthGuard

Solo se activa con `NODE_ENV=development` y `AUTH_MODE=dev` (ambas variables salen de `.env`). Lee la cabecera `X-Dev-User` con un JSON `{ "sub": "uuid", "roles": ["admin"], "permissions": ["matches.void"] }` y arma el mismo `JwtPayload`. Permite llamar a cualquier endpoint con curl o Postman sin tener el módulo de autenticación operativo. Dev 5 lo retira del arranque normal en la integración final.

### Tabla de quién implementa y quién consume

| Interfaz | Implementa | Consume |
| --- | --- | --- |
| `IStatsApplier` | Dev 3 | Dev 2 (cierre) y Dev 3 (anulación) |
| `IStandingsApplier` | Dev 3 | Dev 2 (cierre) y Dev 3 (anulación) |
| `IAchievementsEvaluator` | Dev 4 | Dev 2 (cierre) y Dev 3 (anulación) |
| `INotifier` | Dev 4 | Dev 2 y Dev 5 |
| `IMatchRecalculator` | Dev 3 | Dev 5 (anulación admin) |

### Interfaces auxiliares de lectura

Dos interfaces pequeñas evitan que Dev 2 y Dev 3 importen el módulo de Dev 4. Dev 5 las define y publica sus stubs; Dev 4 entrega las implementaciones reales.

```ts
export interface ITeamLookup {            // implementa Dev 4, consume Dev 2
  getTeamName(userId: string, em?: EntityManager): Promise<{ teamId: string | null; name: string }>;
}
export interface IDisplayNameResolver {   // implementa Dev 4, consume Dev 3
  resolve(userIds: string[]): Promise<Map<string, string>>; // userId -> nombre visible
}
```
