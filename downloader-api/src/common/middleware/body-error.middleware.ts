import { NextFunction, Request, Response } from 'express';
import { AppError, ErrorEntry } from '../errors/app.error';

/**
 * Answers any failure to read a body with the given error. The parser's own
 * error is dropped, not logged: its message can quote the body, links included.
 */
export function bodyError(entry: ErrorEntry) {
  const error = new AppError(entry);
  // Express only takes it for an error handler with the four parameters.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return (_: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(error.getStatus()).json(error.getResponse());
  };
}
