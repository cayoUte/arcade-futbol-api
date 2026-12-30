import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

// En Mongoose el nombre persistido es el de la propiedad: por eso
// shots_on_target va en snake_case, igual que el campo en la coleccion.
@Schema({ _id: false })
export class TeamShotStats {
  @Prop({ type: Number, required: true, default: 0, min: 0 })
  shots!: number;

  @Prop({ type: Number, required: true, default: 0, min: 0 })
  shots_on_target!: number;
}

export const TeamShotStatsSchema = SchemaFactory.createForClass(TeamShotStats);

@Schema({ collection: 'match_stats' })
export class MatchStats {
  @Prop({ type: String, required: true, unique: true })
  match_id!: string;

  @Prop({ type: TeamShotStatsSchema, required: true, default: () => ({}) })
  local!: TeamShotStats;

  @Prop({ type: TeamShotStatsSchema, required: true, default: () => ({}) })
  rival!: TeamShotStats;
}

export type MatchStatsDocument = HydratedDocument<MatchStats>;

export const MatchStatsSchema = SchemaFactory.createForClass(MatchStats);
