# [D5][S1] packages/shared: contrato, payload JWT, permisos e interfaces de extensión

**Dueño:** Dev 5 · Plataforma y administración · Semana 1

**Alcance**
- Tipos del contrato §9.3 (resultado, goles, tiros), enums de estado, lista de permisos
- Interfaces: IStatsApplier, IStandingsApplier, IAchievementsEvaluator, INotifier, IMatchRecalculator
- Stubs en memoria de cada interfaz
- DevAuthGuard: en NODE_ENV=development lee la cabecera X-Dev-User (id, roles, permisos) y evita depender del servicio auth

**Criterios de aceptación**
- Cualquier módulo compila e inyecta los stubs sin importar código de otro módulo
- Documento corto en docs/ con las reglas de integración
