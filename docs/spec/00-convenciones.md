> Fuente: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Contenido sin cambios; solo se separó por archivo.

## Convenciones comunes

Todos los módulos siguen las mismas reglas de estructura, validación y errores, para que el código de cinco personas se lea como uno solo.

| Tema | Decisión |
| --- | --- |
| Runtime | Node 20 LTS, TypeScript en modo estricto, npm workspaces |
| Framework | NestJS 10, un módulo por dominio, sin imports cruzados entre módulos de dueños distintos |
| ORM relacional | TypeORM 0.3 con `DataSource`, migraciones versionadas y `synchronize: false` siempre |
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
  __tests__/
```

### Reglas de código

1. **Nombres:** tablas y columnas en inglés y `snake_case`; propiedades TypeScript en `camelCase` con `@Column({ name: 'created_at' })`.
2. **Esquemas:** `auth` y `app` separados con `@Entity({ schema: 'auth' })`. Un servicio solo escribe en su esquema.
3. **Claves foráneas entre esquemas:** durante el desarrollo `user_id` es una columna `uuid` sin FK. Dev 5 añade las FK en la migración final de integración.
4. **Transacciones:** todo cambio que toque más de una tabla usa `dataSource.transaction(async (em) => …)` y pasa el `EntityManager` hacia los servicios llamados.
5. **Errores HTTP:** 400 DTO inválido, 401 sin token, 403 sin permiso, 404 no existe o no es del usuario, 409 conflicto o repetido. Se lanzan con excepciones de Nest, nunca con `res.status()`.
6. **Paginación:** `?page=1&limit=20` con `limit` máximo 100; respuesta `{ items, total, page, limit }`. El DTO `PaginationQueryDto` vive en `packages/shared`.
7. **Propiedad de datos:** el `userId` sale siempre del token (`@CurrentUser()`), nunca del cuerpo ni de la URL.
8. **Ramas y merge requests:** `feat/<dev>-<tema>`, merge requests pequeños (menos de 400 líneas), una revisión de otro dev antes de integrar.
9. **Definición de terminado:** compila sin errores, ESLint limpio, pruebas verdes, endpoint visible en Swagger y migración incluida.
