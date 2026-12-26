> Base: *Especificaciones técnicas del backend por desarrollador* (19 dic 2026, @Santi). Adaptado al proyecto único NestJS 11 de este repositorio.

## Dev 1 · Identidad (módulo `src/auth`)

Dev 1 construye el módulo de autenticación completo dentro del único proceso NestJS, escuchado en el puerto 3000 con prefijo global `/api`. No hay `apps/auth` ni puerto 3001. Es el único que conoce contraseñas y la clave privada. Trabaja solo en el esquema `auth` y en la colección `auth_audit`.

### Dependencias de otros

Ninguna. Solo necesita el scaffold de Dev 5 (primeras 48 horas); mientras tanto escribe entidades y DTO en su carpeta.

### Paquetes

`@nestjs/jwt` (única estrategia de firma y verificación RS256; no se añade `jsonwebtoken` por duplicado), `bcrypt`, `@nestjs/throttler`, `cookie-parser`, `jwks-rsa` solo en las pruebas.

### Entidades (TypeORM, esquema `auth`)

| Entidad | Columnas | Restricciones |
| --- | --- | --- |
| `User` | id uuid, email, username, password\_hash, status, created\_at | email y username únicos; status `active` o `blocked`; `@Exclude()` en el hash |
| `Role` | id, name, description | name único: `player`, `admin` |
| `Permission` | id, code, description | code único |
| `UserRole` | user\_id, role\_id, assigned\_at | PK compuesta |
| `RolePermission` | role\_id, permission\_id | PK compuesta |
| `Session` | id uuid, user\_id, user\_agent, ip, created\_at, last\_used\_at, expires\_at, revoked\_at | índice por user\_id |
| `RefreshToken` | id, session\_id, token\_hash, issued\_at, expires\_at, used\_at | token\_hash único; FK a sessions |
| `PasswordResetToken` | id, user\_id, token\_hash, created\_by, expires\_at, used\_at | un solo uso |

Relaciones N:M escritas con entidades de unión explícitas, no con `@ManyToMany`, para controlar `assigned_at`.

### Módulos y endpoints

| Módulo | Endpoint | Acceso |
| --- | --- | --- |
| `auth` | `POST /api/auth/register`, `POST /api/auth/login` | Público |
| `auth` | `POST /api/auth/refresh`, `POST /api/auth/logout` | Cookie |
| `sessions` | `GET /api/auth/sessions`, `DELETE /api/auth/sessions/:id`, `DELETE /api/auth/sessions` | Usuario |
| `auth` | `POST /api/auth/password/change` | Usuario |
| `auth` | `POST /api/auth/password/reset` | Token de un solo uso |
| `users` | `GET /api/auth/admin/users`, `PATCH /api/auth/admin/users/:id` | Admin (`users.manage`) |
| `roles` | `PUT /api/auth/admin/users/:id/roles` | Admin (`roles.assign`) |
| `sessions` | `DELETE /api/auth/admin/users/:id/sessions` | Admin (`users.manage`) |
| `users` | `POST /api/auth/admin/users/:id/reset-link` | Admin (`users.manage`) |
| `audit` | `GET /api/auth/admin/audit` | Admin (`audit.read`) |
| `jwks` | `GET /api/.well-known/jwks.json` | Público |

Todas las rutas llevan el prefijo global `/api`; los `@Controller` no lo repiten. El health es único y lo implementa Dev 5 en D5-11: `GET /api/health`, público, con estado de PostgreSQL y MongoDB. No existe `/api/auth/health`.

### Reglas técnicas

1. **Contraseñas:** bcrypt costo 10. Política mínima: 8 caracteres, una letra y un número, validada en el DTO.
2. **Token de acceso:** JWT RS256 de 15 minutos con el `JwtPayload` de `src/shared`. Par de claves RSA 2048 en `AUTH_PRIVATE_KEY` y `AUTH_PUBLIC_KEY` (formato PEM, con `kid` fijo en el encabezado). `npm run keys:generate` crea el par de desarrollo y lo escribe en `.env.keys` (ignorado por Git), desde donde se copian `AUTH_PRIVATE_KEY` y `AUTH_PUBLIC_KEY` a `.env`; es un script de la raíz que Dev 5 añade en D5-05 y las variables se documentan en `.env.example`.
3. **Token de renovación:** 32 bytes aleatorios en base64url; en la base solo su SHA-256. Cookie `HttpOnly`, `Secure`, `SameSite=Strict`, `path=/api/auth`. En desarrollo local sin HTTPS, `Secure` se controla con `COOKIE_SECURE=false`.
4. **Rotación:** cada `POST /api/auth/refresh` marca `used_at` del token recibido y crea uno nuevo en la misma sesión. Si llega un token ya usado hace más de 10 segundos, se revoca toda la sesión (`revoked_at`); dentro de los 10 segundos se acepta y se devuelve el par más reciente.
5. **Límites de sesión:** `expires_at` a 8 horas desde el inicio; se rechaza si pasaron 30 minutos desde `last_used_at`.
6. **Revocación:** cerrar sesión, bloquear usuario y cambiar contraseña ponen `revoked_at`. Cambiar contraseña revoca las demás sesiones y conserva la actual.
7. **Bloqueo por intentos:** 5 fallos en 15 minutos por cuenta frenan nuevos intentos (se calcula consultando `auth_audit` con `ok: false`). Responde 429 sin revelar si el correo existe.
8. **Enlaces de restablecimiento:** token de 15 minutos, de un solo uso, solo hash en base. El administrador recibe el enlace en la respuesta; no hay envío de correos.
9. **Origin:** en las rutas con cookie se compara el encabezado `Origin` con `ALLOWED_ORIGIN`.
10. **Auditoría:** un `AuditInterceptor` o servicio registra en `auth_audit` los eventos `login`, `login_failed`, `refresh`, `refresh_reuse`, `logout`, `password_change`, `password_reset`, `user_blocked`, `roles_changed`, con IP y user agent. Índice `{ user_id, at }` y TTL de 90 días sobre `at`.

### Qué entrega al resto

- `GET /api/.well-known/jwks.json` con la clave pública, que Dev 5 consume en la API vía `JWKS_URL`.
- Los permisos viajan dentro del token; la API no consulta la base de autenticación.
- Un sub-seed (`src/auth/auth.seed.ts`) con roles, permisos y la matriz de §11.5; Dev 5 lo ejecuta junto al seed general.

### Pruebas mínimas

- Registro duplicado da 409; contraseña débil da 400.
- Login con contraseña incorrecta da 401; el sexto intento da 429.
- Refresh rota el token; reutilizar uno viejo fuera de gracia revoca la sesión y el siguiente refresh da 401.
- Dentro de los 10 segundos de gracia no se revoca.
- Usuario bloqueado no puede iniciar sesión ni renovar.
- Un `player` recibe 403 en `/api/auth/admin/*`.
- El hash de contraseña nunca aparece en ninguna respuesta.
