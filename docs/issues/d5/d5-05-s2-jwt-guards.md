# [D5][S2] JwtAuthGuard con JWKS y PermissionsGuard en la API

**Dueño:** Dev 5 · Plataforma y administración · Semana 2

**Alcance**
- Validar RS256 con la clave pública (jwks-rsa, caché)
- Decorador @RequirePermissions y @CurrentUser
- Perfil de desarrollo con DevAuthGuard intercambiable por configuración

**Criterios de aceptación**
- 401 sin token, 403 sin permiso, 400 con DTO inválido

**Independencia:** Se desarrolla con tokens firmados por una clave local de prueba; no necesita el servicio auth levantado.
