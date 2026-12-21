# Kit OpenCode + DeepSeek para Dev 5

Prepara tu repo para trabajar un issue por sesión gastando poco contexto.

## Qué trae

| Ruta | Para qué |
|---|---|
| `AGENTS.md` | Reglas permanentes del agente (corto a propósito) |
| `opencode.jsonc` | Carga fija de `instructions` y compactación |
| `docs/spec/` | El spec original troceado por tema y por dev, sin cambios de contenido |
| `docs/issues/d5/` | Tus 13 issues, uno por archivo, sin las líneas `/label` y `/milestone` de GitLab |
| `.opencode/skills/d5-tarea/` | Ciclo por issue y qué leer extra en cada uno |
| `.opencode/skills/nest-modulo/` | Esqueletos de entidad, DTO, controlador, transacción, TTL y prueba |
| `.opencode/skills/integracion-final/` | Los seis pasos de la semana 3 con sus verificaciones |

## Instalación

1. Copia el contenido en la raíz del monorepo. Si ya tienes `AGENTS.md` u `opencode.json`, **combínalos a mano** en vez de sobrescribir.
2. Ejecuta `opencode models` y descomenta en `opencode.jsonc` los IDs de tu proveedor (Flash por defecto, Pro para el agente `plan`).
3. Revisa las claves de `compaction` contra la doc de tu versión: https://opencode.ai/docs/compaction
4. Comprueba que OpenCode ve las skills (si no aparecen, el archivo debe llamarse exactamente `SKILL.md` y el `name` debe coincidir con la carpeta).

## Uso diario

```text
Usa la skill d5-tarea con @docs/issues/d5/d5-05-s2-jwt-guards.md
```

- Una sesión por issue. Al terminar, `/new`.
- Pro solo para planificar los issues 05, 07 y 13; el resto, Flash.
- En OpenCode v2, la skill `d5-tarea` puede aparecer como comando `/d5-tarea` (la metadata `opencode/slash` la expone). En v1 esa metadata se ignora y se invoca por nombre en el prompt.

## Presupuesto de contexto (estimado a ojo, ~3,5 caracteres por token)

- Siempre cargado: `AGENTS.md` + 3 archivos de `instructions`: unos 4k tokens.
- Un issue más lo que pide la tabla de `d5-tarea`: normalmente de 1k a 3k extra.
- Cada skill cuesta unos 150 tokens (nombre y descripción) hasta que se carga; ya cargada, unos 1,5k.

## Lo que encontré revisando issues contra spec

1. El issue de `packages/shared` no menciona `ITeamLookup` ni `IDisplayNameResolver`, pero el spec dice que Dev 5 los define y publica sus stubs.
2. Ningún issue menciona el `ThrottlerModule` global que pide el spec.
3. El spec no define cómo se marcan las rutas públicas (health, JWKS) si `JwtAuthGuard` es global.
4. La matriz de permisos §11.5 y los criterios CA-xx se citan pero no están en los archivos: el agente tiene instrucción de preguntar en vez de inventarlos.
