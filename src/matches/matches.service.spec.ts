import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { TEAM_LOOKUP } from '../shared/interfaces/injection-tokens';
import { DifficultyLevel } from './entities/difficulty-level.entity';
import { Match } from './entities/match.entity';
import { MatchesService } from './matches.service';

describe('MatchesService', () => {
  let service: MatchesService;
  let findOneMock: jest.Mock;
  let createMock: jest.Mock<Partial<Match>, [Partial<Match>]>;
  let saveMock: jest.Mock;
  let getTeamNameMock: jest.Mock;
  let queryMock: jest.Mock;

  beforeAll(async () => {
    findOneMock = jest.fn();
    createMock = jest.fn((value: Partial<Match>) => value);
    saveMock = jest.fn((value: Partial<Match>) =>
      Promise.resolve({ ...value, id: 'match-1' }),
    );
    getTeamNameMock = jest.fn(() =>
      Promise.resolve({ teamId: 'team-1', name: 'Los Pibes' }),
    );
    queryMock = jest.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        MatchesService,
        {
          provide: getRepositoryToken(DifficultyLevel, 'app'),
          useValue: { findOne: findOneMock },
        },
        {
          provide: getRepositoryToken(Match, 'app'),
          useValue: { create: createMock, save: saveMock },
        },
        { provide: TEAM_LOOKUP, useValue: { getTeamName: getTeamNameMock } },
        { provide: getDataSourceToken('app'), useValue: { query: queryMock } },
      ],
    }).compile();

    service = moduleRef.get(MatchesService);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    findOneMock.mockResolvedValue({ id: 2, code: 'normal' });
    createMock.mockImplementation((value: Partial<Match>) => value);
    saveMock.mockImplementation((value: Partial<Match>) =>
      Promise.resolve({ ...value, id: 'match-1' }),
    );
    getTeamNameMock.mockResolvedValue({
      teamId: 'team-1',
      name: 'Los Pibes',
    });
    // Por defecto la tabla app.seasons no existe todavia.
    queryMock.mockResolvedValue([{ tableName: null }]);
  });

  it('crea una partida en_curso y devuelve partidaId', async () => {
    const result = await service.start('user-1', 'normal');

    expect(result).toEqual({ partidaId: 'match-1' });
    expect(findOneMock).toHaveBeenCalledWith({
      where: { code: 'normal' },
    });
    expect(getTeamNameMock).toHaveBeenCalledWith('user-1');
    expect(createMock).toHaveBeenCalledWith({
      userId: 'user-1',
      teamId: 'team-1',
      teamName: 'Los Pibes',
      difficultyId: 2,
      seasonId: null,
      status: 'en_curso',
    });
    expect(saveMock).toHaveBeenCalledTimes(1);
  });

  it('no fija started_at en el servicio: lo pone el servidor al guardar', async () => {
    await service.start('user-1', 'facil');

    const created: Partial<Match> | undefined = createMock.mock.calls[0]?.[0];
    expect(created?.startedAt).toBeUndefined();
  });

  it('usa la temporada activa cuando app.seasons existe', async () => {
    queryMock.mockImplementation((sql: string) =>
      sql.includes('to_regclass')
        ? Promise.resolve([{ tableName: 'seasons' }])
        : Promise.resolve([{ id: 'season-1' }]),
    );

    const result = await service.start('user-1', 'dificil');

    expect(result).toEqual({ partidaId: 'match-1' });
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ seasonId: 'season-1' }),
    );
  });

  it('seasonId es null si la tabla existe pero no hay temporada activa', async () => {
    queryMock.mockImplementation((sql: string) =>
      sql.includes('to_regclass')
        ? Promise.resolve([{ tableName: 'seasons' }])
        : Promise.resolve([]),
    );

    await service.start('user-1', 'facil');

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ seasonId: null }),
    );
  });

  it('rechaza con 400 si la dificultad no esta en el catalogo', async () => {
    findOneMock.mockResolvedValue(null);

    await expect(service.start('user-1', 'normal')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(saveMock).not.toHaveBeenCalled();
  });
});
