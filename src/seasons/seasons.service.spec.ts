import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import type { SeasonStatus } from './entities/season.entity';
import { Season } from './entities/season.entity';
import { SeasonsService } from './seasons.service';

const ID = '11111111-1111-1111-1111-111111111111';
const OTHER_ID = '22222222-2222-2222-2222-222222222222';
const START = new Date('2027-01-01T00:00:00.000Z');
const END = new Date('2027-02-01T00:00:00.000Z');

function makeSeason(overrides: Partial<Season> = {}): Season {
  return {
    id: ID,
    name: 'Temporada 1',
    startsAt: START,
    endsAt: END,
    status: 'draft',
    ...overrides,
  };
}

describe('SeasonsService', () => {
  let service: SeasonsService;
  let createMock: jest.Mock;
  let saveMock: jest.Mock;
  let findAndCountMock: jest.Mock;
  let emFindOneMock: jest.Mock;
  let emSaveMock: jest.Mock;

  beforeAll(async () => {
    createMock = jest.fn((value: Partial<Season>) => value);
    saveMock = jest.fn((value: Partial<Season>) =>
      Promise.resolve({ id: ID, ...value }),
    );
    findAndCountMock = jest.fn();
    emFindOneMock = jest.fn();
    emSaveMock = jest.fn((_entity: unknown, value: Season) =>
      Promise.resolve(value),
    );

    const entityManager = { findOne: emFindOneMock, save: emSaveMock };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SeasonsService,
        {
          provide: getRepositoryToken(Season, 'app'),
          useValue: {
            create: createMock,
            save: saveMock,
            findAndCount: findAndCountMock,
          },
        },
        {
          provide: getDataSourceToken('app'),
          useValue: {
            transaction: jest.fn(
              (callback: (em: typeof entityManager) => Promise<unknown>) =>
                callback(entityManager),
            ),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(SeasonsService);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    createMock.mockImplementation((value: Partial<Season>) => value);
    saveMock.mockImplementation((value: Partial<Season>) =>
      Promise.resolve({ id: ID, ...value }),
    );
    emSaveMock.mockImplementation((_entity: unknown, value: Season) =>
      Promise.resolve(value),
    );
  });

  describe('create', () => {
    it('crea la temporada como draft', async () => {
      const result = await service.create({
        name: 'Temporada 1',
        startsAt: START,
        endsAt: END,
      });

      expect(createMock).toHaveBeenCalledWith({
        name: 'Temporada 1',
        startsAt: START,
        endsAt: END,
        status: 'draft',
      });
      expect(result.status).toBe('draft');
    });

    it('rechaza endsAt <= startsAt con 400', async () => {
      await expect(
        service.create({ name: 'X', startsAt: END, endsAt: START }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(saveMock).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it('pagina con skip/take y orden por startsAt DESC', async () => {
      const season = makeSeason();
      findAndCountMock.mockResolvedValue([[season], 7]);

      const result = await service.list({ page: 2, limit: 10 });

      expect(findAndCountMock).toHaveBeenCalledWith({
        order: { startsAt: 'DESC' },
        skip: 10,
        take: 10,
      });
      expect(result).toEqual({ items: [season], total: 7, page: 2, limit: 10 });
    });
  });

  describe('update', () => {
    it('responde 404 si la temporada no existe', async () => {
      emFindOneMock.mockResolvedValue(null);

      await expect(
        service.update(ID, { name: 'Nueva' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('edita campos bloqueando la fila y sin tocar el estado', async () => {
      const season = makeSeason();
      emFindOneMock.mockResolvedValue(season);

      const result = await service.update(ID, { name: 'Renombrada' });

      expect(emFindOneMock).toHaveBeenCalledWith(Season, {
        where: { id: ID },
        lock: { mode: 'pessimistic_write' },
      });
      expect(result.name).toBe('Renombrada');
      expect(result.status).toBe('draft');
    });

    it('rechaza con 400 si el nuevo endsAt queda antes que startsAt', async () => {
      emFindOneMock.mockResolvedValue(makeSeason());

      await expect(
        service.update(ID, {
          endsAt: new Date('2026-12-01T00:00:00.000Z'),
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(emSaveMock).not.toHaveBeenCalled();
    });

    it.each([
      ['draft', 'closed'],
      ['active', 'draft'],
      ['closed', 'active'],
    ] as Array<[SeasonStatus, SeasonStatus]>)(
      'rechaza la transicion %s -> %s con 409',
      async (from, to) => {
        emFindOneMock.mockResolvedValue(makeSeason({ status: from }));

        await expect(service.update(ID, { status: to })).rejects.toBeInstanceOf(
          ConflictException,
        );
        expect(emSaveMock).not.toHaveBeenCalled();
      },
    );

    it('activa si no hay otra activa', async () => {
      emFindOneMock
        .mockResolvedValueOnce(makeSeason({ status: 'draft' }))
        .mockResolvedValueOnce(null);

      const result = await service.update(ID, { status: 'active' });

      expect(result.status).toBe('active');
    });

    it('rechaza activar si ya existe otra activa (409)', async () => {
      emFindOneMock
        .mockResolvedValueOnce(makeSeason({ status: 'draft' }))
        .mockResolvedValueOnce(makeSeason({ id: OTHER_ID, status: 'active' }));

      await expect(
        service.update(ID, { status: 'active' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(emSaveMock).not.toHaveBeenCalled();
    });

    it('traduce el choque con uq_seasons_active a 409 (activaciones simultaneas)', async () => {
      emFindOneMock
        .mockResolvedValueOnce(makeSeason({ status: 'draft' }))
        .mockResolvedValueOnce(null);
      emSaveMock.mockRejectedValue({
        code: '23505',
        constraint: 'uq_seasons_active',
        message:
          'duplicate key value violates unique constraint "uq_seasons_active"',
      });

      const error = await service
        .update(ID, { status: 'active' })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ConflictException);
    });

    it('cierra una temporada activa', async () => {
      emFindOneMock.mockResolvedValue(makeSeason({ status: 'active' }));

      const result = await service.update(ID, { status: 'closed' });

      expect(result.status).toBe('closed');
    });

    it('trata el mismo estado como sin cambio', async () => {
      emFindOneMock.mockResolvedValue(makeSeason({ status: 'active' }));

      const result = await service.update(ID, { status: 'active' });

      expect(result.status).toBe('active');
      expect(emFindOneMock).toHaveBeenCalledTimes(1);
    });
  });
});
