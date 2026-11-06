# Authorization middleware guide

## Required route order

Every conference-scoped route must authenticate first, resolve authorization context from the edition selected by a trusted route parameter, and then check permissions before accessing data:

```ts
router.patch(
  '/editions/:editionId/settings',
  createAuthenticationMiddleware(prisma),
  createAuthorizationContextMiddleware(prisma, (request) => request.params.editionId),
  createPermissionMiddleware(prisma, ['settings.manage']),
  updateSettingsHandler,
);
```

Route params may select a resource scope but never prove the caller belongs to it. The middleware validates the ID and independently checks the authenticated user’s live membership and role grants. Do not resolve an edition from a body field or an arbitrary header.

Use `createPermissionMiddleware(client, codes, 'ALL')` for every required code. Use `'ANY'` only when any one of several codes is an explicitly intended alternative. The simple `requirePermission('x', 'y')` helper uses AND semantics and emits a structured warning; prefer the client-backed factory when persistent permission-denial auditing is needed.

Unauthenticated or invalid-session requests receive 401. Authenticated requests with no active membership, no resolved context, or missing permissions receive 403 with a generic message. Database exceptions are handled centrally and do not reveal permission rows or internal query details.

## Request context

After successful context middleware, handlers may use:

- `request.auth`: verified user and session principal.
- `request.authorization`: trusted organization, edition, active membership, and permission codes.
- `request.activeMembership`: compatibility membership identifiers.

Never overwrite these properties from request data. Do not store them across requests or cache role checks. The role assignment helpers reload the actor and check permissions inside the mutation transaction.

## Sensitive actions

For a sensitive administrative read, first apply a permission guard and then call `recordSensitiveAdministrativeAccess` with `request.authorization`. Mutation services should write their change and audit row in one database transaction. Do not log credentials, tokens, request bodies, or routine harmless reads.
