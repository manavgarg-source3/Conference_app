const TECHNICAL_ERROR_PATTERNS = [
  /axios/i,
  /network error/i,
  /request failed with status code/i,
  /econn/i,
  /etimedout/i,
  /enotfound/i,
  /eai_again/i,
  /prisma/i,
  /sequelize/i,
  /postgres/i,
  /sql/i,
  /jwt/i,
  /typeerror/i,
  /referenceerror/i,
  /syntaxerror/i,
  /conferenceEditionId/i,
  /stack/i,
  /\bat\s+\S+\s+\(/i,
  /\/api\/v\d/i,
];

function isSafeUserMessage(message: unknown): message is string {
  if (typeof message !== 'string') return false;
  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 180) return false;
  return !TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export interface FriendlyErrorOptions {
  context?: 'login' | 'general';
  fallback?: string;
}

export function toUserFriendlyError(
  error: unknown,
  options: FriendlyErrorOptions = {},
): string {
  const { context = 'general', fallback } = options;

  const errObj = error as {
    code?: string;
    message?: string;
    response?: {
      status?: number;
      data?: {
        message?: string;
        code?: string;
      };
    };
  } | null;

  const status = errObj?.response?.status;
  const code = errObj?.code || errObj?.response?.data?.code;
  const serverMessage = errObj?.response?.data?.message;

  if (
    code === 'ECONNABORTED' ||
    code === 'ERR_NETWORK' ||
    (!errObj?.response &&
      typeof errObj?.message === 'string' &&
      /network|timeout|connect/i.test(errObj.message))
  ) {
    return 'Unable to connect. Please check your internet connection and try again.';
  }

  if (status === 401) {
    return context === 'login'
      ? 'Incorrect email, registration ID, or password. Please check your details and try again.'
      : 'Your session has expired. Please sign in again.';
  }

  if (status === 403) {
    return context === 'login'
      ? 'Your account is currently unable to sign in. Please contact your conference organizer.'
      : 'You do not have permission to perform this action.';
  }

  if (status === 404) {
    return context === 'login'
      ? 'We could not find an account matching those details. Please check and try again.'
      : 'The requested information could not be found.';
  }

  if (status === 429) {
    return 'Too many attempts right now. Please wait a moment and try again.';
  }

  if (typeof status === 'number' && status >= 500) {
    return 'Something went wrong on our end. Please try again in a moment.';
  }

  if (isSafeUserMessage(serverMessage)) {
    return serverMessage.trim();
  }

  if (!errObj?.response && isSafeUserMessage(errObj?.message)) {
    return errObj!.message!.trim();
  }

  if (fallback) {
    return fallback;
  }

  return context === 'login'
    ? 'Unable to sign in right now. Please check your details and try again.'
    : 'Something went wrong. Please try again.';
}
