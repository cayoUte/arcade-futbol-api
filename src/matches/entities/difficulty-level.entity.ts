import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { Dificultad } from '../../shared/contracts/match-result.contract';

@Entity({ schema: 'app', name: 'difficulty_levels' })
export class DifficultyLevel {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 10, unique: true })
  code!: Dificultad;

  @Column({ type: 'varchar', length: 30 })
  name!: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  description!: string | null;

  @Column({ name: 'sort_order', type: 'smallint' })
  sortOrder!: number;
}
