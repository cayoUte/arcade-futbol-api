> Base: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Adaptado al proyecto único NestJS 11 de este repositorio.

## Orden de integración y lista de verificación

Cada dev termina y prueba su módulo contra stubs. La integración ocurre en la semana 3 y sigue este orden, de menor a mayor dependencia. Todo corre en el único proyecto NestJS en `src/`, sin `apps/` ni `packages/`.

1. **Módulo de autenticación + guards de la API.** Dev 1 y Dev 5 comprueban que un token real de `POST /api/auth/login` pasa por `JwtAuthGuard` con `AUTH_MODE=jwt`, y que `JWKS_URL` apunta a `http://localhost:3000/api/.well-known/jwks.json`.
2. **Competencia y logros reales.** Dev 3 y Dev 4 registran sus proveedores y se retiran los stubs de `IStatsApplier`, `IStandingsApplier` e `IAchievementsEvaluator`.
3. **Resolvedores auxiliares.** Dev 4 entrega `ITeamLookup` e `IDisplayNameResolver`; Dev 2 y Dev 3 los sustituyen.
4. **Anulación de partidas.** Dev 5 une `IMatchRecalculator` (Dev 3) con la transacción de `match_reviews` y se prueba CA-14.
5. **Claves foráneas entre esquemas.** Dev 5 ejecuta la migración final.
6. **Seed completo y pruebas de extremo a extremo.** Dev 5 corre el flujo completo y la carga de 20 envíos.

### Lista de verificación final

- [ ] `npm install`, `npm run migration:run` y `npm run seed` funcionan en una máquina limpia con PostgreSQL y MongoDB instalados.
- [ ] 18 tablas en PostgreSQL y 6 colecciones en MongoDB, todas con datos tras el seed.
- [ ] 401 sin token, 403 sin permiso y 400 con DTO inválido (CA-04).
- [ ] Un resultado falso o repetido se rechaza (CA-05).
- [ ] Renovar rota el token; reutilizar uno viejo revoca la sesión (CA-12).
- [ ] El ranking coincide con las partidas terminadas no anuladas (CA-13).
- [ ] Anular una partida recalcula estadísticas, ranking y logros (CA-14).
- [ ] Veinte envíos simultáneos sin errores (CA-10).
- [ ] Swagger del único proyecto lista todos los endpoints.
- [ ] Ninguna respuesta expone `password_hash`, `token_hash` ni correos en el ranking.

### Reglas para no bloquearse

- Si falta una dependencia, se usa el stub y se avisa en el tablero; nunca se espera en silencio.
- Un cambio a `src/shared/` lo propone Dev 5 en un merge request pequeño y lo revisa quien lo consume.
- Nadie edita carpetas de otro dev; los cambios entre áreas se piden con un issue.
- Una migración la escribe solo el dueño de la tabla.
