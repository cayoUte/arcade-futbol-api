import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Season } from '../../seasons/entities/season.entity';

@Entity({ schema: 'app', name: 'season_standings' })
// Orden del ranking: season_id, difficulty_id, points DESC, goal_diff DESC.
// El DESC va en el SQL de la migracion D3: TypeORM 1.x no emite orden en
// indices PostgreSQL desde el decorador (el mapa con -1 solo aplica a Mongo)
// ni acepta synchronize:false a nivel de clase. Verificado: segunda
// generacion sin cambios.
@Index('idx_season_standings_ranking', () => ({
  seasonId: 1,
  difficultyId: 1,
  points: -1,
  goalDiff: -1,
}))
export class SeasonStanding {
  @PrimaryColumn({ name: 'season_id', type: 'uuid' })
  seasonId!: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ name: 'difficulty_id', type: 'int' })
  difficultyId!: number;

  @Column({ type: 'int', default: 0 })
  played!: number;

  @Column({ type: 'int', default: 0 })
  points!: number;

  @Column({ name: 'goal_diff', type: 'int', default: 0 })
  goalDiff!: number;

  @ManyToOne(() => Season)
  @JoinColumn({ name: 'season_id' })
  season?: Season;
}
