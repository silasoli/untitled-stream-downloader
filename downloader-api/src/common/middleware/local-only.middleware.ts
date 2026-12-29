import { NextFunction, Request, Response } from 'express';
import { COMMON_ERRORS } from '../constants/common.errors';
import { ALLOWED_HOSTS, ALLOWED_ORIGINS } from '../constants/server';
import { AppError } from '../errors/app.error';

// Listening on loopback is not enough: a site open in the user's browser can
// still reach it, through DNS rebinding (Host) or a cross-site request (Origin).
export function localOnly(req: Request, res: Response, next: NextFunction) {
  const { host, origin } = req.headers;
  const isLocal =
    host !== undefined &&
    ALLOWED_HOSTS.includes(host) &&
    (origin === undefined || ALLOWED_ORIGINS.includes(origin));

  if (isLocal) {
    next();
    return;
  }

  const error = new AppError(COMMON_ERRORS.FOREIGN_REQUEST);
  res.status(error.getStatus()).json(error.getResponse());
}
