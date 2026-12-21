# [D5][S2] Admin: entidad match_reviews, listado de partidas y anulación

**Dueño:** Dev 5 · Plataforma y administración · Semana 2

**Alcance**
- Entidad match_reviews + migración
- GET /admin/matches con filtros y paginación
- POST /admin/matches/:id/void con motivo obligatorio; orquesta IMatchRecalculator en una transacción

**Criterios de aceptación**
- Anular registra match_reviews y cambia status a anulado
- Con el stub se verifica el flujo; con la implementación real de Dev 3 se recalcula todo

**Independencia:** Depende solo de la interfaz IMatchRecalculator.
