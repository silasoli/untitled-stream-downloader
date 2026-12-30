import { HttpException, HttpStatus } from '@nestjs/common';

export interface ErrorEntry {
  id: string;
  message: string;
  status: HttpStatus;
}

export class AppError extends HttpException {
  readonly id: string;

  constructor({ id, message, status }: ErrorEntry) {
    super({ id, message }, status);
    this.id = id;
  }
}
