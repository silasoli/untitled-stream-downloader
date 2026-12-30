import { HttpStatus } from '@nestjs/common';
import { ErrorEntry } from '../errors/app.error';

export const COMMON_ERRORS = {
  FOREIGN_REQUEST: {
    id: 'COM-001',
    message: 'Requisição recusada: ela não veio deste computador.',
    status: HttpStatus.FORBIDDEN,
  },
} satisfies Record<string, ErrorEntry>;
