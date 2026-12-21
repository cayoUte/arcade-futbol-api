export const MATCH_STATUSES = ['en_curso', 'terminado', 'anulado'] as const;

export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const MATCH_RESULTS = ['win', 'draw', 'loss'] as const;

export type MatchResult = (typeof MATCH_RESULTS)[number];
