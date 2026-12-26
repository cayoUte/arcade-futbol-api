# Agente A — TypeORM CLI y migraciones por esquema

## Contexto del proyecto
- **Repositorio:** `cayoUte/arcade-futbol-api`
- **Rama de trabajo:** `develop`
- **Arquitectura:** una sola aplicación NestJS 11, un solo `package.json`, PostgreSQL con esquemas `app` y `auth`, MongoDB con Mongoose.
- **Objetivo general:** completar y corregir únicamente la infraestructura previa a la Semana 1.

## Misión
Hacer que la generación, ejecución y reversión de migraciones funcione de forma real y segura para los dos esquemas PostgreSQL: `app` y `auth`.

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
- No modificar los contratos de `src/shared/` salvo que una prueba demuestre que es imprescindible. Si fuera imprescindible, detenerse y documentar el motivo.
- No modificar ni regenerar migraciones de dominio existentes. Si ya existen en la rama, preservarlas.
- No imprimir secretos, claves privadas, contraseñas ni valores de `.env` en logs o en el reporte.
- No hacer `git push`, no crear commits y no abrir merge requests. El humano revisará e integrará los cambios.
- Mantener compatibilidad con Windows 11 y Node 20 LTS.
- No usar comandos POSIX que no funcionen en Windows (`export VAR=...`, `sed`, `rm -rf`).
- No instalar dependencias que ya están presentes. Mantener `package-lock.json` sincronizado si se agregan dependencias.

### Calidad obligatoria
- TypeScript estricto.
- Errores explícitos y mensajes útiles.
- Pruebas automatizadas para los comportamientos nuevos.
- No marcar una tarea como terminada si no se pudo ejecutar una validación. Informar qué falló y por qué.

## Archivos a inspeccionar
- `package.json`
- `src/database/data-source.ts`
- `src/database/cli.ts`
- `src/config/typeorm.config.ts`
- `src/config/database.module.ts`
- `docs/spec/00-convenciones.md`
- `docs/spec/dev5-plataforma-admin.md`
- `README.md`
- `.gitignore`

## Archivos que puedes modificar o crear
- `package.json`
- `package-lock.json`
- `src/database/cli.ts`
- `src/database/data-source.ts`
- `src/database/data-source-app.ts` (si se requiere un DataSource dedicado)
- `src/database/data-source-auth.ts` (si se requiere un DataSource dedicado)
- `src/config/typeorm.config.ts`
- Pruebas específicas del CLI/configuración
- `README.md`
- `docs/spec/00-convenciones.md`
- `docs/spec/dev5-plataforma-admin.md`
- `.gitignore`

> ⚠️ No edites entidades ni migraciones propiedad de los desarrolladores de dominio.

## Diseño requerido
- Mantener dos DataSource identificables: `app` y `auth`.
- Cada DataSource de generación debe exportar una única instancia `DataSource` para que TypeORM CLI pueda resolverla sin ambigüedad.
- Aislar las entidades:
  - `auth`: solo entidades bajo `src/auth/**`.
  - `app`: solo entidades de módulos de aplicación bajo `src/**`, excluyendo `src/auth/**`.
- Evitar que el generador de `app` detecte entidades de `auth` o viceversa.
- Mantener las migraciones separadas:
  - `src/database/migrations/app/`
  - `src/database/migrations/auth/`
- La generación debe usar el CLI TypeORM compatible con TypeScript y el `ts-node` que ya está instalado. Sigue el patrón documentado oficialmente por TypeORM (`typeorm-ts-node-commonjs`); no añadas un segundo ORM ni un generador casero.
- Exponer comandos inequívocos, por ejemplo:
  - `npm run migration:generate:app -- src/database/migrations/app/NombreMigracion`
  - `npm run migration:generate:auth -- src/database/migrations/auth/NombreMigracion`
  - `migration:run` debe conservar la ejecución de ambos esquemas y cerrar cada conexión incluso si falla una migración.
- La reversión debe requerir un esquema explícito para no deshacer accidentalmente la migración equivocada:
  - `npm run migration:revert:app`
  - `npm run migration:revert:auth`
  - O un comando equivalente que valide estrictamente `app | auth`.
- No dejar un `migration:generate` que simplemente imprima instrucciones y termine con código cero.
- No usar `synchronize: true`.

## Pruebas y aceptación
- La configuración de `app` no incluye entidades de `auth`.
- La configuración de `auth` no incluye entidades de `app`.
- El CLI reconoce los DataSource sin error de exportación ambigua.
- Los comandos de generación crean archivos en el directorio correcto.
- La reversión sin esquema falla con mensaje claro, si se conserva un comando genérico.
- `migration:run` inicializa y destruye correctamente cada DataSource.
- `npm run build`, `npm run lint` y `npm test` pasan.
- No se necesita una base real para las pruebas unitarias del CLI/configuración.
- Si no hay PostgreSQL disponible, no afirmar que se verificó generación contra una base real. Dejar el comando exacto para validación manual.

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