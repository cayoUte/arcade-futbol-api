import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ schema: 'app', name: 'user_stats' })
@Check(
  'CH_user_stats_non_negative',
  `"matches_played" >= 0 AND "wins" >= 0 AND "draws" >= 0 AND "losses" >= 0 AND "goals_for" >= 0 AND "goals_against" >= 0`,
)
export class UserStats {
  // PK sin generar: Dev 4 inserta solo user_id y el resto sale por defecto.
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'matches_played', type: 'int', default: 0 })
  matchesPlayed!: number;

  @Column({ type: 'int', default: 0 })
  wins!: number;

  @Column({ type: 'int', default: 0 })
  draws!: number;

  @Column({ type: 'int', default: 0 })
  losses!: number;

  @Column({ name: 'goals_for', type: 'int', default: 0 })
  goalsFor!: number;

  @Column({ name: 'goals_against', type: 'int', default: 0 })
  goalsAgainst!: number;
}
