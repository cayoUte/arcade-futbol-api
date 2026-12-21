---
name: nest-modulo
description: Patrones de referencia para crear un módulo, entidad, DTO, endpoint, migración o prueba en este backend NestJS 10 (TypeORM en PostgreSQL, Mongoose en MongoDB, class-validator, Supertest). Úsala siempre que vayas a escribir código nuevo de API (controlador, servicio, entidad, esquema de Mongo, DTO con mapped types, transacción, índice TTL o prueba e2e de un endpoint), aunque el usuario solo diga "añade el endpoint X" o "crea la tabla Y".
---

# Patrones para módulos del backend

Las reglas (nombres, esquemas, errores, paginación, propiedad de datos) ya están cargadas desde `00-convenciones.md`; aquí no se repiten. Esta skill solo da esqueletos para no inventar la forma del código.

**Imita antes que inventar.** Si el repo ya tiene un módulo terminado, léelo (solo uno) y sigue su estilo. Estos esqueletos son el punto de partida cuando no hay nada parecido, y las rutas de importación son marcadores: revisa los alias reales de `packages/shared`.

## Estructura

```text
src/<modulo>/
  <modulo>.module.ts
  <modulo>.controller.ts   // solo HTTP: DTO entra, DTO sale
  <modulo>.service.ts      // reglas de negocio
  entities/  schemas/  dto/
  <modulo>.seed.ts
  __tests__/
```

## Entidad TypeORM (esquema `app`)

TypeScript estricto exige `!` en las propiedades sin inicializar. Una columna `user_id` entre esquemas va como `uuid` sin FK durante el desarrollo; las FK llegan en la migración final.

```ts
@Entity({ schema: 'app', name: 'match_reviews' })
export class MatchReview {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'match_id', type: 'uuid' }) matchId!: string;
  @Column({ name: 'admin_id', type: 'uuid' }) adminId!: string;
  @Column({ type: 'varchar', length: 20 }) action!: string;
  @Column({ type: 'text' }) reason!: string;
  @CreateDateColumn({ name: 'created_at' }) createdAt!: Date;
}
```

## DTO

Reutiliza con `@nestjs/mapped-types` (`PartialType`, `PickType`, `OmitType`); nunca copies un DTO a mano. La paginación extiende `PaginationQueryDto` de `packages/shared`.

```ts
export class VoidMatchDto {
  @IsString() @Length(10, 300) reason!: string;
}
export class AdminMatchesQueryDto extends PaginationQueryDto {
  @IsOptional() @IsIn(['en_curso', 'terminado', 'anulado']) status?: string;
}
```

## Controlador

El `userId` sale del token con `@CurrentUser()`, nunca del cuerpo ni de la URL. Los guards se registran globalmente; el controlador solo declara el permiso. El prefijo `api` lo pone `setGlobalPrefix` en `main.ts`, no el controlador.

```ts
@ApiTags('admin')
@Controller('admin/matches')
export class AdminMatchesController {
  constructor(private readonly service: AdminMatchesService) {}

  @Post(':id/void')
  @RequirePermissions('matches.void')
  void(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload, @Body() dto: VoidMatchDto) {
    return this.service.void(id, user.sub, dto);
  }
}
```

## Servicio con transacción

Todo cambio sobre más de una tabla va en una transacción, y el `EntityManager` se pasa a cada servicio llamado. Lo que no debe revertir el cambio (avisos, bitácora) va después y no puede tumbar la respuesta.

```ts
async void(matchId: string, adminId: string, dto: VoidMatchDto) {
  await this.dataSource.transaction(async (em) => {
    await em.insert(MatchReview, { matchId, adminId, action: 'void', reason: dto.reason });
    await this.recalculator.voidMatch(matchId, adminId, dto.reason, em);
  });
  try { /* notificar y registrar actividad */ } catch (e) { this.logger.error(e); }
}
```

Errores con excepciones de Nest (`NotFoundException`, `ConflictException`…), nunca con `res.status()`.

## Esquema de MongoDB y TTL

Un índice TTL debe ser de **un solo campo**. Si el spec pide un índice `{ action, at }` y un TTL de 90 días, son dos índices distintos:

```ts
@Schema({ collection: 'activity_logs' })
export class ActivityLog {
  @Prop({ required: true }) userId!: string;
  @Prop({ required: true }) action!: string;
  @Prop({ type: Object }) detail?: Record<string, unknown>;
  @Prop({ required: true, default: () => new Date() }) at!: Date;
}
export const ActivityLogSchema = SchemaFactory.createForClass(ActivityLog);
ActivityLogSchema.index({ action: 1, at: 1 });
ActivityLogSchema.index({ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });
```

## Migraciones

Un directorio por esquema. El archivo lleva prefijo del dev para no chocar: `1710000000000-D5-CreateMatchReviews.ts`. Siempre con `down()` que deshaga lo hecho, y `synchronize: false`. Los índices que TypeORM no expresa con decoradores van con SQL directo en la migración.

## Prueba de un endpoint (Jest + Supertest)

Con `AUTH_MODE=dev` el `DevAuthGuard` arma el `JwtPayload` desde la cabecera `X-Dev-User`. El `ValidationPipe` y el prefijo global se configuran en `main.ts`; en la prueba hay que repetirlos o la validación y la ruta `/api` no existirán.

```ts
const app = moduleRef.createNestApplication();
app.setGlobalPrefix('api');
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
await app.init();

await request(app.getHttpServer())
  .post(`/api/admin/matches/${id}/void`)
  .set('X-Dev-User', JSON.stringify({ sub: ADMIN_ID, roles: ['admin'], permissions: ['matches.void'] }))
  .send({ reason: 'corto' })
  .expect(400);
```

Mínimo: una prueba por endpoint (camino feliz más 401, 403 y 400 donde apliquen) y una unitaria por cada regla de negocio.

## Antes de entregar

- [ ] Compila, ESLint limpio y pruebas verdes.
- [ ] Endpoint visible en Swagger (`@ApiTags`, DTO con decoradores).
- [ ] Migración incluida, con `down()`.
- [ ] Ninguna respuesta expone `password_hash`, `token_hash` ni campos internos.
- [ ] No hay imports cruzados con módulos de otro dev: se usan las interfaces de `packages/shared`.
