# Agente C — Claves RSA de desarrollo y cookies HTTP

## Contexto del proyecto
- **Repositorio:** `cayoUte/arcade-futbol-api`
- **Rama de trabajo:** `develop`
- **Arquitectura:** una sola aplicación NestJS 11, un solo `package.json`, PostgreSQL con esquemas `app` y `auth`, MongoDB con Mongoose.
- **Objetivo general:** completar y corregir únicamente la infraestructura previa a la Semana 1.

## Misión
Preparar las herramientas de infraestructura que necesitará el módulo de autenticación: generación local de claves RSA y lectura de cookies HTTP.

## Reglas comunes
### Antes de editar
1. Ejecuta `git status --short --branch` y registra la rama y los cambios existentes.
2. Confirma que estás en `develop`. No cambies de rama ni hagas checkout destructivo.
3. Lee `README.md`, `docs/spec/00-convenciones.md`, `docs/spec/dev5-plataforma-admin.md` y los archivos directamente relacionados con tu tarea.
4. Inspecciona el código actual antes de proponer cambios.
5. Si hay cambios locales ajenos a tu tarea, no los sobrescribas ni los reviertas.

### Restricciones
- No crear otro proyecto NestJS, monorepo, workspaces, `apps/`, `packages/` ni otro `package.json`.
- No implementar login, refresh, JWKS ni controladores de autenticación. Solo deja preparadas las dependencias y herramientas.
- No imprimir secretos, claves privadas, contraseñas ni valores de `.env` en logs o en el reporte.
- No hacer `git push`, no crear commits y no abrir merge requests.
- Mantener compatibilidad con Windows 11 y Node 20 LTS.
- No usar comandos POSIX que no funcionen en Windows.
- No instalar dependencias que ya están presentes.

### Calidad obligatoria
- TypeScript estricto.
- Errores explícitos y mensajes útiles.
- Pruebas automatizadas para los comportamientos nuevos.
- No marcar una tarea como terminada si no se pudo ejecutar una validación.

## Archivos a inspeccionar
- `package.json`
- `package-lock.json`
- `src/main.ts`
- `src/config/env.validation.ts`
- `.env.example`
- `.gitignore`
- `docs/spec/dev1-identidad.md`
- `docs/spec/dev5-plataforma-admin.md`
- `README.md`

## Archivos que puedes modificar o crear
- `package.json`
- `package-lock.json`
- `src/main.ts`
- `src/config/env.validation.ts`
- `scripts/generate-dev-keys.cjs` (o equivalente)
- `.env.example`
- `.gitignore`
- `docs/spec/dev1-identidad.md`
- `docs/spec/dev5-plataforma-admin.md`
- `README.md`

> ⚠️ No implementes login, refresh, JWKS ni controladores de autenticación. Solo deja preparadas las dependencias y herramientas.

## Parte 1 — cookie-parser
- Añadir `cookie-parser` como dependencia de runtime y `@types/cookie-parser` como dependencia de desarrollo, si no están ya instaladas.
- Registrar `cookieParser()` en `src/main.ts` antes de que se atiendan peticiones.
- Mantener el prefijo `/api`, CORS y puerto actuales.
- No configurar una política de cookies diferente de la especificación. La cookie de refresh seguirá siendo responsabilidad de Dev 1.

## Parte 2 — Generación RSA local
- Crear un script Node ejecutable en Windows y Linux que use `node:crypto` para generar RSA de 2048 bits.
- Generar:
  - Clave privada en formato PKCS#8 PEM.
  - Clave pública en formato SPKI PEM.
- Preparar variables `AUTH_PRIVATE_KEY` y `AUTH_PUBLIC_KEY` para el `.env` local.
- No imprimir el contenido de las claves privadas en consola.
- Escribir un archivo local ignorado por Git, por ejemplo `.env.keys`, con formato dotenv válido y saltos de línea PEM escapados correctamente.
- No sobrescribir un archivo de claves existente por defecto. Permitir sobrescritura solo mediante una opción explícita como `--force`.
- Añadir `.env.keys` y cualquier archivo privado generado al `.gitignore`.
- Añadir `keys:generate` a `package.json`.
- Documentar cómo generar las claves y copiar las dos variables a `.env`.
- Añadir `AUTH_PRIVATE_KEY` y `AUTH_PUBLIC_KEY` a `.env.example` como placeholders, nunca con claves reales.

## Decisión sobre jsonwebtoken
El proyecto ya incluye `@nestjs/jwt`, `bcrypt` y `jwks-rsa`. **No añadir `jsonwebtoken` ni otra biblioteca JWT por duplicado sin una justificación técnica concreta.** Si la especificación de Dev 1 lo enumera como dependencia obligatoria, actualizar esa línea para indicar que se utilizará `@nestjs/jwt` y mantener una sola estrategia de firma/verificación.

## Pruebas y aceptación
- El script genera claves RSA válidas que pueden volver a leerse con `node:crypto`.
- La clave privada no se imprime ni se incorpora al repositorio.
- Una segunda ejecución sin `--force` no destruye las claves existentes.
- `--force` reemplaza solo el archivo local esperado.
- `.env.keys` está ignorado por Git.
- La aplicación registra `cookie-parser` sin alterar el arranque actual.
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