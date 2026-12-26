# Agente D — Revisión final de integración (solo lectura)

## Contexto del proyecto
- **Repositorio:** `cayoUte/arcade-futbol-api`
- **Rama de trabajo:** `develop`
- **Arquitectura:** una sola aplicación NestJS 11, un solo `package.json`, PostgreSQL con esquemas `app` y `auth`, MongoDB con Mongoose.
- **Objetivo general:** validar que los agentes A, B y C hayan cumplido su alcance sin introducir regresiones.

## Misión
Revisar el resultado de A, B y C **sin modificar archivos**.

## Restricciones estrictas
- ❌ No editar ni formatear archivos.
- ❌ No ejecutar migraciones contra bases de datos.
- ❌ No imprimir secretos.
- ❌ No hacer commits ni push.
- ❌ No instalar dependencias.
- ❌ No ejecutar scripts que generen archivos nuevos.

## Checklist de revisiones
Verifica cada uno de los siguientes puntos y documenta la evidencia:

### Integridad estructural
- [ ] Sigue existiendo un único proyecto NestJS y un solo `package.json`.
- [ ] No hay monorepo, workspaces, `apps/`, `packages/` ni `package.json` adicionales.
- [ ] `package-lock.json` está sincronizado.

### TypeORM y migraciones (Agente A)
- [ ] Los DataSource de `app` y `auth` no mezclan entidades.
- [ ] Los comandos TypeORM son reales y tienen argumentos documentados.
- [ ] La reversión identifica el esquema (`app` | `auth`).
- [ ] No existe un `migration:generate` que solo imprima instrucciones y termine con código cero.
- [ ] No se usa `synchronize: true`.

### Modo E2E (Agente B)
- [ ] Las pruebas unitarias no abren conexiones.
- [ ] E2E habilita conexiones solo con la bandera `DATABASE_ENABLED=true`.
- [ ] El setup de Jest E2E carga antes de importar `AppModule`.
- [ ] `npm test` pasa sin servicios de base de datos activos.

### RSA y cookies (Agente C)
- [ ] Las claves RSA locales no se versionan (`.env.keys` en `.gitignore`).
- [ ] `cookie-parser` se instala y registra correctamente en `src/main.ts`.
- [ ] El script de generación no imprime la clave privada.
- [ ] El script respeta la existencia de claves previas sin `--force`.

### Validaciones automáticas
Ejecuta y registra el resultado de:
- `npm run build`
- `npm run lint`
- `npm test`

### Revisión del diff
- Ejecuta `git diff --check` y `git status --short`.
- Detecta cambios fuera de alcance y repórtalos.

## Informe final requerido
Entregar una **tabla** con las siguientes columnas:

| Hallazgo | Severidad | Archivo y línea | Evidencia | Estado |
|----------|-----------|-----------------|-----------|--------|
| ...      | Alta/Media/Baja | ... | ... | Corregido / Pendiente |

> ⚠️ **No corregir hallazgos.** Devolverlos al agente responsable (A, B o C) según corresponda.

## Prompt corto para iniciar la sesión
```
Trabaja únicamente en el repositorio abierto en modo solo lectura. No modifiques ningún archivo. Ejecuta las validaciones automáticas (build, lint, test) y revisa el diff. Entrega la tabla de hallazgos con severidad, evidencia y estado. No corrijas nada tú mismo: devuelve los pendientes a los agentes A, B o C según corresponda.
```

## Orden de ejecución recomendado
Los agentes A, B y C comparten `package.json`, `README.md` y posiblemente `.env.example`. Para evitar conflictos, ejecutarlos **secuencialmente, no en paralelo**:

1. **Agente A:** TypeORM CLI y migraciones.
2. **Agente B:** Modo E2E.
3. **Agente C:** RSA y cookies.
4. **Agente D:** Revisión de integración, solo lectura.

Después de cada agente:
- Revisar `git diff --check`.
- Revisar `git status --short`.
- Ejecutar las validaciones que el agente haya indicado.
- **No iniciar el siguiente agente si el anterior dejó el proyecto sin compilar.**