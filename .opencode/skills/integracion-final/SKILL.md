---
name: integracion-final
description: Procedimiento paso a paso de la integración final (semana 3) del backend. Retirar los stubs de StubsModule y registrar las implementaciones reales de Dev 3 y Dev 4, la migración de claves foráneas de app hacia auth.users, el paso a AUTH_MODE=jwt, el seed completo idempotente, las pruebas de extremo a extremo y la carga de 20 envíos simultáneos. Úsala para los issues D5 de integración final y de pruebas e2e y carga, y siempre que el usuario hable de integrar, retirar stubs, FK entre esquemas, AUTH_MODE=jwt, DevAuthGuard, seed completo o de verificar los criterios CA-04, CA-05, CA-10, CA-12, CA-13, CA-14 o CA-15.
---

# Integración final

Es la tarea con más dependencias cruzadas. Reglas del procedimiento:

- **Un paso a la vez, con un commit por paso.** No empieces el siguiente hasta que el anterior pase su verificación.
- **Si un paso falla, detente y reporta** con la salida del error. No parches carpetas de otro dev: abre un issue a su dueño y dile al usuario qué debe pedir.
- Empieza en modo plan (de preferencia con el modelo fuerte) y presenta los seis pasos con sus precondiciones antes de tocar nada.
- Lee `docs/spec/integracion.md` completo, y de dev3 y dev4 solo `### Qué entrega al resto`.

## Paso 1: autenticación real y guards

**Hacer:** arrancar `apps/auth` (puerto 3001) y `apps/api` con `AUTH_MODE=jwt` y `JWKS_URL` apuntando a `/.well-known/jwks.json` del servicio de auth.
**Verificar:** un token real de `POST /auth/login` pasa por `JwtAuthGuard` (200); sin token da 401; un `player` en `/api/admin/*` da 403.

## Paso 2: competencia y logros reales

**Hacer:** quitar del `StubsModule` los proveedores de `IStatsApplier`, `IStandingsApplier` e `IAchievementsEvaluator` y registrar los de Dev 3 y Dev 4 con los tokens de inyección que exporta `packages/shared`.
**Verificar:** cerrar una partida actualiza `user_stats`, `season_standings` y devuelve `logrosNuevos` reales.

## Paso 3: resolvedores auxiliares

**Hacer:** sustituir los stubs de `ITeamLookup` y `IDisplayNameResolver` por las implementaciones de Dev 4.
**Verificar:** el ranking muestra nombres reales (no `"Jugador"`) y las partidas guardan el nombre real del equipo (no `"Mi equipo"`).

## Paso 4: anulación

**Hacer:** unir `IMatchRecalculator` (Dev 3) con la transacción que inserta `match_reviews`; después notificar y registrar actividad.
**Verificar (CA-14):** anular recalcula estadísticas, ranking y logros. Sin motivo da 400, y anular una partida ya anulada da 409.

## Paso 5: claves foráneas entre esquemas

**Hacer:** una migración `…-D5-AddCrossSchemaForeignKeys.ts` con `down()` que las elimine. Columnas que apuntan a `auth.users(id)`: `user_id` en `matches`, `user_stats`, `season_standings`, `player_profiles`, `teams` y `user_achievements`, y `admin_id` en `match_reviews`. Confirma la lista real con `\d app.*` en `psql` antes de escribirla.

Antes de aplicarla:
1. **Busca huérfanos:** por cada columna, `SELECT count(*) FROM app.<tabla> t LEFT JOIN auth.users u ON u.id = t.<col> WHERE u.id IS NULL;` debe dar 0.
2. **Permisos:** crear una FK exige ser dueño de la tabla de `app` y tener `REFERENCES` sobre `auth.users`. `app_user` solo escribe en `app`, así que corre la migración con un rol con esos privilegios o concede `REFERENCES` explícitamente.
3. **El seed:** con las FK, todo `user_id` de los sub-seeds de Dev 2, 3 y 4 debe existir ya en `auth.users`. El seed escribe en ambos esquemas con dos usuarios de base de datos (`auth_user` y `app_user`), así que necesita las dos conexiones.

**Verificar:** `npm run migration:run` y `migration:revert` funcionan en ambos sentidos; insertar una fila con un `user_id` inexistente falla.

## Paso 6: seed completo, extremo a extremo y carga

**Hacer y verificar:**
- En una máquina limpia: `npm install`, `npm run migration:run`, `npm run seed`. El seed debe ser idempotente: ejecutarlo dos veces no duplica datos ni falla.
- Flujo completo con Supertest sobre bases de prueba reales: registro, login, iniciar, terminar, ranking, anulación y comprobación de que el ranking cambió (CA-13 y CA-14). Un resultado falso o repetido se rechaza (CA-05).
- Carga: script con 20 `finish` simultáneos de usuarios distintos, sin errores (CA-10).
- CA-15: 18 tablas en PostgreSQL (excluye las tablas de control de migraciones) y 6 colecciones en MongoDB, todas con datos tras el seed.
- Retirar `DevAuthGuard` del arranque normal.

## Lista de verificación final

- [ ] `npm install`, `npm run migration:run` y `npm run seed` funcionan en una máquina limpia con PostgreSQL y MongoDB instalados.
- [ ] 18 tablas y 6 colecciones, todas con datos tras el seed.
- [ ] 401 sin token, 403 sin permiso y 400 con DTO inválido (CA-04).
- [ ] Un resultado falso o repetido se rechaza (CA-05).
- [ ] Renovar rota el token y reutilizar uno viejo revoca la sesión (CA-12).
- [ ] El ranking coincide con las partidas terminadas no anuladas (CA-13).
- [ ] Anular recalcula estadísticas, ranking y logros (CA-14).
- [ ] Veinte envíos simultáneos sin errores (CA-10).
- [ ] Swagger de ambos servicios lista todos los endpoints.
- [ ] Ninguna respuesta expone `password_hash`, `token_hash` ni correos en el ranking.

Al terminar, entrega una tabla con cada casilla, su estado y la evidencia (comando y salida resumida). Las que no pudiste ejecutar se marcan "no verificado".
