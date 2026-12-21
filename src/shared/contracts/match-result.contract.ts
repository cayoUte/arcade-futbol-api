export type Dificultad = 'facil' | 'normal' | 'dificil';
export type Equipo = 'local' | 'rival';
export type ResultadoTiro = 'gol' | 'atajado' | 'desviado';

export interface GolDto {
  t: number;
  equipo: Equipo;
  x: number;
  y: number;
}

export interface TiroDto extends GolDto {
  resultado: ResultadoTiro;
}

export interface ResultadoPartidoDto {
  partidaId: string;
  duracionSeg: number;
  marcador: { local: number; rival: number };
  goles: GolDto[];
  tiros: TiroDto[];
}
