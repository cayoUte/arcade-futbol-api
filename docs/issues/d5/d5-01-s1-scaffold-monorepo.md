# [D5][S1] Scaffold del monorepo y arranque local sin Docker

**Dueño:** Dev 5 · Plataforma y administración · Semana 1

**Alcance**
- npm workspaces: apps/auth, apps/api, packages/shared
- NestJS + TypeScript estricto, ESLint, Prettier
- Scripts: start:auth, start:api, migration:run, seed
- PRIORIDAD: entregar en las primeras 24-48 h

**Criterios de aceptación**
- npm install y npm run start:auth / start:api levantan ambos servicios
- Rama main protegida y plantilla de merge request

**Independencia:** Es lo único que bloquea el arranque; los demás empiezan escribiendo entidades y DTO en su carpeta mientras tanto.
