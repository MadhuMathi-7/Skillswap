import { AppError } from '../utils/AppError.js';

export const notFound = (req, res, next) => {
  next(new AppError(`Endpoint not found - ${req.originalUrl}`, 404));
};
