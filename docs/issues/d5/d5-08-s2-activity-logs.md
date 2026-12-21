# [D5][S2] activity_logs en MongoDB: interceptor y GET /admin/activity

**Dueño:** Dev 5 · Plataforma y administración · Semana 2

**Alcance**
- Esquema Mongoose con índice {action, at} y TTL 90 días
- Interceptor reutilizable que registra acciones relevantes
- GET /admin/activity con filtros

**Criterios de aceptación**
- Los eventos expiran por TTL y se filtran por acción y fecha
