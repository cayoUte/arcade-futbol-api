import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

// shared no define un tipo para el estado de temporada: vive con la entidad
// duena (Dev 3) y el resto de modulos lo importa desde aqui.
export const SEASON_STATUSES = ['draft', 'active', 'closed'] as const;
export type SeasonStatus = (typeof SEASON_STATUSES)[number];

@Entity({ schema: 'app', name: 'seasons' })
@Index('uq_seasons_active', ['status'], {
  unique: true,
  where: `"status" = 'active'`,
})
@Check('CH_seasons_ends_after_starts', `"ends_at" > "starts_at"`)
export class Season {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60 })
  name!: string;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt!: Date;

  @Column({ name: 'ends_at', type: 'timestamptz' })
  endsAt!: Date;

  @Column({
    type: 'enum',
    enumName: 'season_status',
    enum: [...SEASON_STATUSES],
    default: 'draft',
  })
  status!: SeasonStatus;
}
