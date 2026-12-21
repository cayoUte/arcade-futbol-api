import { ArgumentsHost, BadRequestException, HttpStatus } from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

function createHost(url: string): {
  host: ArgumentsHost;
  status: jest.Mock;
  json: jest.Mock;
} {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ url }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('HttpExceptionFilter', () => {
  it('formatea una HttpException con mensaje de validacion', () => {
    const filter = new HttpExceptionFilter();
    const { host, status, json } = createHost('/api/test');
    const exception = new BadRequestException({
      message: ['name must be a string'],
      error: 'Bad Request',
      statusCode: 400,
    });

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        error: 'Bad Request',
        message: ['name must be a string'],
        path: '/api/test',
      }),
    );
    const payload = (json.mock.calls[0] as unknown[])[0] as {
      timestamp: string;
    };
    expect(typeof payload.timestamp).toBe('string');
  });

  it('formatea un error no HTTP como 500', () => {
    const filter = new HttpExceptionFilter();
    const { host, status, json } = createHost('/api/boom');

    filter.catch(new Error('boom'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        error: 'Internal Server Error',
        message: 'Internal server error',
        path: '/api/boom',
      }),
    );
  });
});
