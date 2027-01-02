import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ schema: 'app', name: 'player_profiles' })
@Check('CH_player_profiles_avatar_code', `"avatar_code" ~ '^a(0[1-9]|1[0-2])$'`)
export class PlayerProfile {
  // PK sin generar y sin FK: el usuario es de Dev 1 (esquema auth).
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({
    name: 'display_name',
    type: 'varchar',
    length: 30,
    default: 'Jugador',
  })
  displayName!: string;

  @Column({ name: 'avatar_code', type: 'varchar', length: 3, default: 'a01' })
  avatarCode!: string;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt!: Date;
}
