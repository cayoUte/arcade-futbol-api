---
name: d5-tarea
description: Ciclo de trabajo para implementar un issue [D5] (Dev 5, plataforma y administración) del backend NestJS. Identifica el issue, lee solo el contexto extra que necesita, planifica, implementa y verifica con la definición de terminado. Úsala SIEMPRE al empezar o retomar cualquier issue D5, cuando el usuario mencione "issue", "tarea", "d5-NN" o un archivo de docs/issues/d5/, o pida implementar el monorepo, packages/shared, guards JWT, el módulo admin, activity_logs, seed, Swagger, health, pruebas e2e o la integración final, aunque no nombre la skill.
metadata:
  "opencode/slash": "true"
---

# Ciclo de un issue de Dev 5

Meta: cerrar un issue con el menor contexto posible y con evidencia de que cumple. Ya están cargados las convenciones, los contratos compartidos y la sección de Dev 5; no los releas.

## 1. Identifica el issue

Los issues están en `docs/issues/d5/` (índice en `README.md`). Si el usuario no dijo cuál, muéstrale la lista y pregúntalo. Lee el archivo completo y anota alcance, criterios de aceptación e "Independencia".

## 2. Lee solo lo que la tabla indica

Para secciones de otros devs, localiza el encabezado con `grep -n "^###" docs/spec/<archivo>` y lee solo ese rango. Cargar un archivo entero de otro dev gasta contexto y distrae.

| # | Lee además | Notas y modo sugerido |
|---|---|---|
| 01 | nada | Flash sin razonamiento. Criterio: `npm install` y ambos `start:*` arrancan. |
| 02 | nada | Flash con razonamiento bajo. **El issue no menciona `ITeamLookup` ni `IDisplayNameResolver`, pero el spec dice que Dev 5 los define con stub** (`"Mi equipo"` y `"Jugador"`). Impleméntalos y avisa. Todos dependen de este paquete: muestra el diff completo. |
| 03 | nada | Flash. **El `ThrottlerModule` global está en el spec y en ningún issue.** Propón en cuál va (03 o 05) antes de codificar. |
| 04 | nada | Flash. Las variables de entorno están en "Configuración común". |
| 05 | dev1 `### Reglas técnicas` (regla 2: RS256 y `kid`) y `### Qué entrega al resto` (JWKS) | Plan con razonamiento alto, luego Build. **El spec no define cómo se marcan las rutas públicas** si el guard es global (por ejemplo un decorador `@Public()`); propónlo. Pruébalo con un token firmado de prueba. |
| 06 | dev2 `### Entidades y esquemas` (`Match`, estados) | Flash. El conteo de usuarios exige `GRANT SELECT` de `app_user` sobre el esquema `auth`. |
| 07 | dev3 `### Servicios que implementan interfaces` (`RecalculationService`); dev2 `### Entidades y esquemas`; dev4 `### Notificaciones` (tipo `match_voided`) | Plan con razonamiento alto, luego Build. Orden: transacción (`match_reviews` + `voidMatch`), después notificar y registrar actividad. Motivo de 10 a 300 caracteres. 409 si ya está anulada. |
| 08 | nada | Flash. Un TTL exige un índice de un solo campo; ver `nest-modulo`. |
| 09 | dev4 `### Entidades y esquemas` (`survey_responses`) y `### Encuesta` | Flash. |
| 10 | `grep -n -i "sub-seed" docs/spec/dev*.md` y la sección "Qué entrega al resto" de cada dev | Flash. **La matriz de permisos §11.5 no está en el repo**: pídela, no la inventes. Debe ser idempotente. |
| 11 | nada | Flash. El health de la API debe ser público: reutiliza el mecanismo que definiste en el 05. |
| 12 | `docs/spec/integracion.md` y las `### Pruebas mínimas` de dev1, dev2 y dev3 | Razonamiento alto. Usa la skill `integracion-final`. |
| 13 | `docs/spec/integracion.md`; dev3 y dev4 `### Qué entrega al resto` | Plan con Pro o razonamiento máximo. Usa la skill `integracion-final`. |

## 3. Plan corto antes de tocar código

Escribe, en pocas líneas:
- los archivos que crearás o modificarás;
- los contratos e interfaces que tocas;
- las pruebas que escribirás (una por endpoint y una unitaria por regla de negocio);
- las discrepancias entre issue y spec, si las hay.

El spec manda en el detalle técnico y el issue en el alcance. Si hay una discrepancia o una decisión de diseño abierta, detente y pregunta. Si no, continúa sin esperar.

## 4. Implementa

Las reglas completas ya están cargadas; estas son las que más se rompen:
- Solo tocas tu carpeta. Un cambio en el área de otro dev se pide con un issue.
- Si falta una dependencia, usa el stub y avísalo; nunca esperes en silencio.
- Todo cambio que toque más de una tabla va en `dataSource.transaction` y pasa el `EntityManager` a los servicios llamados.
- Una migración la escribe solo el dueño de la tabla. Nómbrala con prefijo `D5` y deja `synchronize: false`.
- Un cambio a `packages/shared` va en un merge request pequeño que revisa quien lo consume.
- Rama `feat/d5-<tema>` y merge request de menos de 400 líneas. Si el cambio crece, propón partirlo.

Al crear un módulo, entidad, DTO, endpoint o prueba de API, usa la skill `nest-modulo`.

## 5. Verifica antes de decir "listo"

Ejecuta y muestra la salida de:
1. la compilación de `apps/auth` y `apps/api`;
2. `npm run lint`;
3. `npm test`.

Si este issue es el scaffold y algún script aún no existe, créalo.

Definición de terminado: compila sin errores, ESLint limpio, pruebas verdes, endpoint visible en Swagger y migración incluida. Después recorre los criterios de aceptación del issue uno por uno y marca cada uno como "cumplido (evidencia)" o "no verificado (por qué)". Lo que no ejecutaste no es "cumplido".

## 6. Cierra

Entrega un resumen de cinco líneas como máximo: qué se hizo, qué quedó pendiente o sin verificar, decisiones tomadas, mensaje de commit sugerido y título del merge request. Termina sugiriendo abrir una sesión nueva (`/new`) para el siguiente issue: así el contexto no arrastra el anterior.
