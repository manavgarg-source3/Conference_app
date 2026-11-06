import { AppError } from '../../common/errors/app-error.js';

export function invalidAuthentication(): AppError {
  return new AppError('Invalid authentication credentials', 401, 'AUTHENTICATION_FAILED');
}
