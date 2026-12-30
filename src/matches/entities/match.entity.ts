import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { MATCH_STATUSES } from '../../shared/contracts/match-status';
import type { MatchStatus } from '../../shared/contracts/match-status';
import { DifficultyLevel } from './difficulty-level.entity';

@Entity({ schema: 'app', name: 'matches' })
@Index('IDX_matches_user_id_started_at', ['userId', 'startedAt'])
@Check(
  'CH_matches_terminado_has_result',
  `"status" <> 'terminado' OR ("finished_at" IS NOT NULL AND "duration_seconds" IS NOT NULL AND "goals_for" IS NOT NULL AND "goals_against" IS NOT NULL)`,
)
export class Match {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'team_id', type: 'uuid', nullable: true })
  teamId!: string | null;

  @Column({ name: 'team_name', type: 'varchar', length: 30 })
  teamName!: string;

  @Column({ name: 'difficulty_id', type: 'int' })
  difficultyId!: number;

  @Column({ name: 'season_id', type: 'uuid', nullable: true })
  seasonId!: string | null;

  @Column({
    type: 'enum',
    enumName: 'match_status',
    enum: [...MATCH_STATUSES],
    default: 'en_curso',
  })
  status!: MatchStatus;

  @CreateDateColumn({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;

  @Column({ name: 'duration_seconds', type: 'smallint', nullable: true })
  durationSeconds!: number | null;

  @Column({ name: 'goals_for', type: 'smallint', nullable: true })
  goalsFor!: number | null;

  @Column({ name: 'goals_against', type: 'smallint', nullable: true })
  goalsAgainst!: number | null;

  @ManyToOne(() => DifficultyLevel)
  @JoinColumn({ name: 'difficulty_id' })
  difficulty?: DifficultyLevel;
}
