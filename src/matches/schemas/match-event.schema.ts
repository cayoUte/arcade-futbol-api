import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type {
  Equipo,
  ResultadoTiro,
} from '../../shared/contracts/match-result.contract';

export const MATCH_EVENT_TYPES = ['goal', 'shot'] as const;
export type MatchEventType = (typeof MATCH_EVENT_TYPES)[number];

export const MATCH_EVENT_TEAMS: readonly Equipo[] = ['local', 'rival'];
export const MATCH_EVENT_OUTCOMES: readonly ResultadoTiro[] = [
  'gol',
  'atajado',
  'desviado',
];

// En Mongoose el nombre persistido es el de la propiedad: por eso match_id
// va en snake_case, igual que el campo en la coleccion (ver spec 02).
@Schema({ collection: 'match_events' })
export class MatchEvent {
  @Prop({ type: String, required: true })
  match_id!: string;

  @Prop({ type: Number, required: true, min: 0, max: 120 })
  t!: number;

  @Prop({
    type: String,
    required: true,
    enum: [...MATCH_EVENT_TYPES],
  })
  type!: MatchEventType;

  @Prop({ type: String, required: true, enum: [...MATCH_EVENT_TEAMS] })
  team!: Equipo;

  @Prop({ type: Number, required: true, min: 0, max: 1 })
  x!: number;

  @Prop({ type: Number, required: true, min: 0, max: 1 })
  y!: number;

  // Nulo en eventos goal; gol/atajado/desviado en eventos shot.
  @Prop({
    type: String,
    required: false,
    default: null,
    enum: [...MATCH_EVENT_OUTCOMES, null],
  })
  outcome!: ResultadoTiro | null;
}

export type MatchEventDocument = HydratedDocument<MatchEvent>;

export const MatchEventSchema = SchemaFactory.createForClass(MatchEvent);
MatchEventSchema.index({ match_id: 1, t: 1 });
