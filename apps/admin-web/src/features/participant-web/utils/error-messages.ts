const TECHNICAL_ERROR_PATTERNS = [
  /axios/i,
  /network error/i,
  /failed to fetch/i,
  /fetch/i,
  /status code/i,
  /econn/i,
  /etimedout/i,
  /prisma/i,
  /postgres/i,
  /sql/i,
  /jwt/i,
  /typeerror/i,
  /referenceerror/i,
  /syntaxerror/i,
  /conferenceEditionId/i,
  /\/api\/v\d/i,
];

function isSafeUserMessage(message: unknown): message is string {
  if (typeof message !== 'string') return false;
  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 180) return false;
  return !TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function toUserFriendlyWebError(
  error: unknown,
  options: { context?: 'login' | 'general'; fallback?: string } = {},
): string {
  const { context = 'general', fallback } = options;

  const errObj = error as {
    status?: number;
    code?: string;
    message?: string;
  } | null;

  const status = errObj?.status;

  if (
    errObj instanceof TypeError ||
    (typeof errObj?.message === 'string' && /network|fetch|timeout|connect/i.test(errObj.message))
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

  if (isSafeUserMessage(errObj?.message)) {
    return errObj!.message!.trim();
  }

  if (fallback) {
    return fallback;
  }

  return context === 'login'
    ? 'Unable to sign in right now. Please check your details and try again.'
    : 'Something went wrong. Please try again.';
}
