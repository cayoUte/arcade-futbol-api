# Agente B — Habilitación segura de bases reales en E2E

## Contexto del proyecto
- **Repositorio:** `cayoUte/arcade-futbol-api`
- **Rama de trabajo:** `develop`
- **Arquitectura:** una sola aplicación NestJS 11, un solo `package.json`, PostgreSQL con esquemas `app` y `auth`, MongoDB con Mongoose.
- **Objetivo general:** completar y corregir únicamente la infraestructura previa a la Semana 1.

## Misión
Separar el modo de pruebas unitarias, que no debe abrir conexiones, del modo E2E, que debe poder usar PostgreSQL y MongoDB reales mediante una activación explícita.

## Reglas comunes
### Antes de editar
1. Ejecuta `git status --short --branch` y registra la rama y los cambios existentes.
2. Confirma que estás en `develop`. No cambies de rama ni hagas checkout destructivo.
3. Lee `README.md`, `docs/spec/00-convenciones.md`, `docs/spec/dev5-plataforma-admin.md` y los archivos directamente relacionados con tu tarea.
4. Inspecciona el código actual antes de proponer cambios. No asumas que las rutas o scripts siguen iguales.
5. Si hay cambios locales ajenos a tu tarea, no los sobrescribas ni los reviertas.

### Restricciones
- No crear otro proyecto NestJS, monorepo, workspaces, `apps/`, `packages/` ni otro `package.json`.
- No ejecutar `typeorm schema:sync`, no activar `synchronize: true` y no modificar el esquema de la base fuera de migraciones.
- No crear tablas de dominio ni entidades que correspondan a Dev 1, 2, 3 o 4.
- No modificar los contratos de `src/shared/` salvo que una prueba demuestre que es imprescindible.
- No modificar ni regenerar migraciones de dominio existentes.
- No imprimir secretos, claves privadas, contraseñas ni valores de `.env` en logs o en el reporte.
- No hacer `git push`, no crear commits y no abrir merge requests.
- Mantener compatibilidad con Windows 11 y Node 20 LTS.
- No usar comandos POSIX que no funcionen en Windows (`export VAR=...`, `sed`, `rm -rf`).
- No instalar dependencias que ya están presentes.

### Calidad obligatoria
- TypeScript estricto.
- Errores explícitos y mensajes útiles.
- Pruebas automatizadas para los comportamientos nuevos.
- No marcar una tarea como terminada si no se pudo ejecutar una validación.

## Archivos a inspeccionar
- `src/config/database.module.ts`
- `src/config/env.validation.ts`
- `src/app.module.ts`
- `test/jest-e2e.json`
- `test/app.e2e-spec.ts`
- `package.json`
- `.env.example`
- `README.md`

## Archivos que puedes modificar o crear
- `src/config/database.module.ts`
- `src/config/env.validation.ts`
- `src/config/env.validation.spec.ts`
- `test/jest-e2e.json`
- `test/setup-e2e.ts` (o nombre equivalente)
- `test/app.e2e-spec.ts`
- `package.json`
- `README.md`
- `.env.example`

## Diseño requerido
- Las pruebas unitarias deben seguir funcionando con `NODE_ENV=test` sin requerir PostgreSQL ni MongoDB.
- Añadir una bandera explícita `DATABASE_ENABLED=true` para permitir conexiones durante E2E aunque `NODE_ENV=test`.
- La condición de desactivación debe ser equivalente a:
  - Desactivar conexiones cuando `NODE_ENV=test` y `DATABASE_ENABLED` no sea exactamente `true`.
  - Habilitarlas en E2E solo cuando la bandera sea `true`.
- Configurar la bandera desde el setup de Jest E2E, ejecutado antes de importar `AppModule`. No depender de `export`, `set VAR=...` ni sintaxis específica de una shell.
- Validar `DATABASE_ENABLED` de forma segura (`true` o `false`) si se incorpora al esquema de variables de entorno.
- Documentar que `npm run test:e2e` necesita PostgreSQL, MongoDB y `.env` correctamente configurado.
- No hacer que `npm test` active conexiones.
- No usar bases de producción. Documentar nombres/credenciales de bases de prueba y exigir bases aisladas para E2E.

## Pruebas y aceptación
- Una prueba de `DatabaseModule` o su función de decisión confirma que `NODE_ENV=test` sin bandera no registra conexiones.
- Otra prueba confirma que `NODE_ENV=test` con `DATABASE_ENABLED=true` sí habilita conexiones.
- `npm test` pasa sin servicios de base de datos activos.
- `npm run test:e2e` carga el setup antes de `AppModule`.
- Si las bases no están disponibles, E2E falla con un error de conexión identificable, no con un falso éxito.
- `npm run build`, `npm run lint` y `npm test` pasan.

## Informe final requerido
Al finalizar, entregar:
- Resumen
- Lista de archivos modificados
- Comandos ejecutados y resultados
- Decisiones tomadas y riesgos pendientes

## Prompt corto para iniciar la sesión
```
Trabaja únicamente en el repositorio abierto. Primero inspecciona el estado real y los archivos indicados. Implementa el alcance completo sin salirte de él. No hagas commit ni push. Ejecuta las pruebas y validaciones posibles. Si una decisión afecta contratos, arquitectura o datos existentes y no está resuelta en estas instrucciones, no inventes una solución: detente y presenta las alternativas con sus consecuencias. Al terminar, entrega el informe exigido.
```