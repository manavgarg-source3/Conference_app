# Staff Management and Permission Contract

## Staff classification

Staff records keep three concepts separate:

- `designation` is free text for an organizational title, such as Assistant Librarian, Deputy Librarian, or Librarian & Head.
- `staffTier` is the operational hierarchy enum: `CHAIRPERSON`, `DIRECTOR`, `MANAGER`, `COORDINATOR`, `OPERATIONS`, or `SUPPORT`.
- `roles` are conference-edition RBAC roles such as `STAFF` or `ADMINISTRATOR`. They determine capabilities through assigned permission codes.

Titles and designations must not be added to `StaffTier`; changing a tier does not grant permissions.

`showOnMobileApp` controls staff directory visibility only. It does not grant access to a module or change the effective permission set.

## Effective permissions

`GET /api/v1/auth/permissions?conferenceEditionId={uuid}` requires an authenticated session and an active membership in the requested edition. The response uses the standard API envelope:

```json
{
  "success": true,
  "message": "Effective permissions",
  "data": {
    "userId": "uuid",
    "membershipId": "uuid",
    "registrationId": "string",
    "organizationId": "uuid",
    "conferenceEditionId": "uuid",
    "membershipType": "STAFF",
    "isStaff": true,
    "staffProfile": {
      "firstName": "string",
      "lastName": "string or null",
      "designation": "string or null",
      "department": "string or null",
      "staffTier": "COORDINATOR",
      "showOnMobileApp": false,
      "isActive": true
    },
    "roles": [{ "code": "STAFF", "name": "Conference Staff" }],
    "permissionCodes": ["conference.read"],
    "permissionsMetadata": [
      {
        "key": "conference.read",
        "name": "View Conference Overview",
        "category": "Management",
        "module": "conference",
        "riskLevel": "LOW"
      }
    ],
    "permissionsVersion": 1,
    "evaluatedAt": "ISO-8601 timestamp"
  },
  "requestId": "uuid"
}
```

`permissionCodes` is the authoritative, de-duplicated effective set, sorted lexicographically. It is calculated from active roles plus explicit grants minus explicit denies, scoped to the requested edition. `permissionsMetadata` follows the same order and has one entry for each effective code. Clients should authorize by exact `permissionCodes` values; role names and staff directory visibility are descriptive only. `evaluatedAt` is generated per response and is not a cache key. `permissionsVersion` changes when persisted staff permissions change.

An invalid or missing edition ID returns `400 VALIDATION_ERROR`; an invalid session returns `401`; and a user without an active membership in the requested edition receives `403 FORBIDDEN`. The endpoint sends `Cache-Control: no-store` because permissions are resolved from current database state.
