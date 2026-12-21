# [D5][S1] Configuración común: TypeORM, Mongoose, pipes, interceptores y filtros

**Dueño:** Dev 5 · Plataforma y administración · Semana 1

**Alcance**
- ConfigModule con validación de .env y .env.example
- DataSource de TypeORM con esquemas auth y app, migraciones y usuario por servicio
- Conexión @nestjs/mongoose
- ValidationPipe global (whitelist, transform), ClassSerializerInterceptor, filtro global de errores

**Criterios de aceptación**
- Un módulo nuevo se conecta a ambas bases con una línea
- Errores con formato uniforme (400, 401, 403, 409)
