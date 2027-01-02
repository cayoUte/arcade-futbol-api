> Base: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Adaptado al proyecto único NestJS 11 de este repositorio.

## Convenciones comunes

Todos los módulos siguen las mismas reglas de estructura, validación y errores, para que el código de cinco personas se lea como uno solo. El backend es un único proyecto NestJS en `src/` con un solo `package.json` en la raíz: sin workspaces, sin `apps/` ni `packages/`.

| Tema | Decisión |
| --- | --- |
| Runtime | Node 20.19 o superior, TypeScript en modo estricto, un solo `package.json` sin workspaces |
| Framework | NestJS 11, un módulo por dominio en `src/`, sin imports cruzados entre módulos de dueños distintos |
| ORM relacional | TypeORM 1.x con `DataSource` con nombre (`app` y `auth`), migraciones versionadas y `synchronize: false` siempre |
| Documental | `@nestjs/mongoose` con esquemas tipados |
| Validación | `class-validator` + `class-transformer`; `ValidationPipe` global con `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true` |
| Reutilización de DTO | `@nestjs/mapped-types`: `PartialType`, `PickType`, `OmitType`, `IntersectionType`; nunca copiar un DTO a mano |
| Serialización | `ClassSerializerInterceptor` y `@Exclude()` en `password_hash`, `token_hash` y campos internos |
| Entorno | PostgreSQL y MongoDB instalados en la máquina, sin Docker; configuración por `.env` validado al arrancar |
| Pruebas | Jest + Supertest; mínimo una prueba por endpoint y una unitaria por regla de negocio |

### Estructura de cada módulo

```text
src/<modulo>/
  <modulo>.module.ts
  <modulo>.controller.ts     // solo HTTP: DTO entra, DTO sale
  <modulo>.service.ts        // reglas de negocio
  entities/                  // TypeORM (PostgreSQL)
  schemas/                   // Mongoose (MongoDB)
  dto/                       // create-, update-, query-, response-
  <modulo>.seed.ts           // sub-seed propio
  *.spec.ts                  // pruebas unitarias junto al código
```

Los contratos compartidos, interfaces, tokens, stubs y guards viven en `src/shared/` y se importan con rutas relativas desde los módulos. Las migraciones, el seed y su CLI viven en `src/database/` (`migrations/app/` y `migrations/auth/`).

Las pruebas unitarias van junto al código como `*.spec.ts` y se ejecutan con `npm test`. Las pruebas de extremo a extremo viven en `test/` como `*.e2e-spec.ts`, usan Supertest y bases de prueba reales, y se ejecutan con `npm run test:e2e`.

### Reglas de código

1. **Nombres:** tablas y columnas en inglés y `snake_case`; propiedades TypeScript en `camelCase` con `@Column({ name: 'created_at' })`.
2. **Esquemas:** `auth` y `app` separados con `@Entity({ schema: 'auth' })`. Un servicio solo escribe en su esquema.
3. **Claves foráneas entre esquemas:** durante el desarrollo `user_id` es una columna `uuid` sin FK. Dev 5 añade las FK en la migración final de integración.
4. **Transacciones:** todo cambio que toque más de una tabla usa `dataSource.transaction(async (em) => …)` y pasa el `EntityManager` hacia los servicios llamados.
5. **Errores HTTP:** 400 DTO inválido, 401 sin token, 403 sin permiso, 404 no existe o no es del usuario, 409 conflicto o repetido. Se lanzan con excepciones de Nest, nunca con `res.status()`.
6. **Paginación:** `?page=1&limit=20` con `limit` máximo 100; respuesta `{ items, total, page, limit }`. El DTO `PaginationQueryDto` y la interfaz `PaginatedResponse<T>` viven en `src/shared/`.
7. **Propiedad de datos:** el `userId` sale siempre del token (`@CurrentUser()`), nunca del cuerpo ni de la URL.
8. **Ramas y merge requests:** `feat/<dev>-<tema>`, merge requests pequeños (menos de 400 líneas), una revisión de otro dev antes de integrar.
9. **Definición de terminado:** compila sin errores (`npm run build`), ESLint limpio (`npm run lint`), pruebas verdes (`npm test` y, si toca endpoints, `npm run test:e2e`), endpoint visible en Swagger y migración incluida.
10. **Rutas HTTP:** el prefijo global es `/api` (`setGlobalPrefix('api')` en `src/main.ts`); los controladores no repiten `api` en `@Controller(...)`. El único proceso escucha en `PORT` (3000 por defecto).
