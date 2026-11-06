import type { AuthenticatedPrincipal } from '../../modules/auth/authenticated-principal.js';
import type { AuthorizationContext } from '../../modules/authorization/authorization.service.js';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthenticatedPrincipal;
      activeMembership?: { id: string; conferenceEditionId: string };
      authorization?: AuthorizationContext;
    }
  }
}

export {};
