import { Check, Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ schema: 'app', name: 'teams' })
@Check(
  'CH_teams_name_length',
  `char_length("name") >= 2 AND char_length("name") <= 30`,
)
@Check('CH_teams_short_code', `"short_code" ~ '^[A-Z]{2,4}$'`)
@Check('CH_teams_color', `"color" ~ '^#[0-9A-Fa-f]{6}$'`)
export class Team {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // Sin FK hacia auth.users hasta la migracion de integracion (semana 3).
  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId!: string;

  @Column({ type: 'varchar', length: 30 })
  name!: string;

  @Column({ name: 'short_code', type: 'varchar', length: 4 })
  shortCode!: string;

  @Column({ type: 'varchar', length: 7 })
  color!: string;
}
