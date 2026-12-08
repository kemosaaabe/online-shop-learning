import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

@Catch()
export class AllExceptionFilter implements ExceptionFilter {
  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const { httpAdapter } = this.httpAdapterHost;

    const ctx = host.switchToHttp();

    const error =
      exception instanceof HttpException
        ? { status: exception.getStatus(), message: exception.message }
        : {
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            message: 'Something went wront',
          };

    const responseBody = {
      statusCode: error.status,
      message: error.message,
      path: httpAdapter.getRequestUrl(ctx.getRequest()),
    };

    httpAdapter.reply(ctx.getResponse(), responseBody, error.status);
  }
}
