import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Achievement } from './achievement.entity';

@Entity({ schema: 'app', name: 'user_achievements' })
@Index('IDX_user_achievements_match_id', ['matchId'])
export class UserAchievement {
  // PK compuesta; user_id sin FK (es de Dev 1, esquema auth).
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ name: 'achievement_id', type: 'int' })
  achievementId!: number;

  // Sin FK hacia matches (es de Dev 2); solo se indexa.
  @Column({ name: 'match_id', type: 'uuid' })
  matchId!: string;

  @Column({ name: 'earned_at', type: 'timestamptz', default: () => 'now()' })
  earnedAt!: Date;

  @ManyToOne(() => Achievement)
  @JoinColumn({ name: 'achievement_id' })
  achievement?: Achievement;
}
