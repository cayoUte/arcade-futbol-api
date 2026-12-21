# Backend del juego: contexto para el agente

Trabajo como **Dev 5** (plataforma y administración) en un equipo de 5. Monorepo NestJS 10, TypeScript estricto y npm workspaces:

- `apps/auth`: servicio de identidad, puerto 3001 (Dev 1).
- `apps/api`: API del juego (Dev 2, 3, 4 y 5; yo soy dueño del módulo admin).
- `packages/shared` y `packages/db`: contratos, stubs, migraciones y seed (Dev 5).
- PostgreSQL y MongoDB instalados en la máquina, sin Docker.

## Ya cargado en cada sesión

Convenciones comunes, contratos compartidos y la sección de Dev 5 (`docs/spec/00-…`, `01-…` y `dev5-…`, cargados por `instructions` en `opencode.jsonc`). No los vuelvas a leer.

## Cómo trabajar

1. **Al empezar o retomar un issue [D5], carga la skill `d5-tarea`.** Ella dice qué más leer y cómo verificar. Los issues están en `docs/issues/d5/` (índice en su `README.md`).
2. **Una sesión = un issue.** Si el usuario pide otro, sugiere abrir sesión nueva (`/new`).
3. **Lee lo mínimo.** Las secciones de otros devs están en `docs/spec/dev1…dev4-*.md`: usa `grep -n "^###"` y lee solo el rango necesario, nunca el archivo entero.
4. **Si el issue y el spec se contradicen o se callan algo:** el spec manda en el detalle técnico y el issue en el alcance. Avisa antes de codificar; no decidas en silencio.
5. **Nunca edites carpetas de otros devs.** Si falta una dependencia, usa el stub de `packages/shared` y avísalo. Los cambios entre áreas se piden con un issue.
6. **No inventes lo que no está en el repo.** El spec cita secciones del GDD (§9.3, §11.5, §11.6) y criterios CA-xx que no están en estos archivos. Si hacen falta, pregunta.
7. **No digas "listo" sin evidencia:** compila, ESLint limpio y pruebas verdes, con la salida a la vista.

## Idioma y estilo

Responde en español. Los identificadores de código siguen las convenciones del spec (tablas y columnas en inglés y `snake_case`; propiedades en `camelCase`; los nombres del contrato de partida, como `partidaId` o `dificultad`, se mantienen tal cual).

## Mapa de documentos

| Archivo | Contenido |
|---|---|
| `docs/spec/00-convenciones.md` | Reglas comunes de estructura, validación y errores |
| `docs/spec/01-contratos-shared.md` | `JwtPayload`, contrato del resultado, interfaces y stubs |
| `docs/spec/dev1-identidad.md` … `dev4-perfil-logros.md` | Especificación de cada dev |
| `docs/spec/dev5-plataforma-admin.md` | Mi especificación |
| `docs/spec/integracion.md` | Orden de integración y lista de verificación final |
| `docs/issues/d5/` | Mis 13 issues, uno por archivo |
