# Salama Access API reference

Base URL: `http://localhost:8080` directly, or the same-origin `/api` path when the frontend's Vite proxy/tunnel is used.

All request and response bodies are JSON (`Content-Type: application/json`). Timestamps are UTC ISO-8601 instants. The only content-type exception is the multipart floor-plan upload (`POST /api/v1/admin/floor-plans`); the authenticated file-stream endpoint returns raw bytes.

Swagger UI: `/swagger-ui.html` · OpenAPI JSON: `/v3/api-docs`

---

## Authentication

Protected endpoints expect a JWT in the `Authorization` header:

```http
Authorization: Bearer <token>
```

Obtain a token with `POST /api/v1/auth/login`. Tokens expire after `JWT_EXPIRATION_MS` (24 hours by default). No cookies are used: the browser stores the token and sends it as a Bearer header, so no `SameSite`/`Secure` cookie changes are needed. The Vite tunnel proxy removes the browser `Origin` from same-origin `/api` and `/ws` requests. If the backend is exposed directly or a proxy preserves `Origin`, include the exact browser origin in `CORS_ALLOWED_ORIGINS`; Spring CORS allows credentials and therefore rejects `*`.

Public routes:

- `GET /api/health`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- Swagger routes (`/swagger-ui.html`, `/swagger-ui/**`, `/v3/api-docs/**`)
- WebSocket handshake (`/ws/**`) and `/error`

Every other `/api/**` route requires a valid token.

### Roles

| Role | Description |
| --- | --- |
| `INDIVIDUAL` | Person requesting assistance. Created by self-registration. |
| `RESPONDER` | Emergency responder. Provisioned by bootstrap. |
| `ADMIN` | Building administrator and system administrator. Provisioned by bootstrap. |

Self-registration can never create `ADMIN` or `RESPONDER`. To provision them, set `BOOTSTRAP_ADMIN_EMAIL`/`BOOTSTRAP_ADMIN_PASSWORD` and/or `BOOTSTRAP_RESPONDER_EMAIL`/`BOOTSTRAP_RESPONDER_PASSWORD` before starting the API. Each pair is optional and applied only once per email.

For local demos, a separate idempotent initializer can seed the labelled TechSavanna scenario (`SALAMA_ACCESS_DEMO_ENABLED`, default `true`, disabled in the `test` and `prod` profiles). It creates the five demo accounts and the Zetech University building described in the README. With `SALAMA_ACCESS_DEMO_GUIDANCE_ENABLED=true`, it also seeds an approved third-floor plan and navigation graph, an approved `FIRE` procedure, `MANUALLY_REPORTED` occupant locations, and a simulated hazard on a route edge. **No incident is activated at startup.** All seeded data is marked **SIMULATED / UNVERIFIED**; there are no real sensors, and no LLM makes safety decisions.

### Permission summary

| Area | Read | Write |
| --- | --- | --- |
| Own account | Any authenticated user | Registration only |
| Accessibility profile | Owner; `ADMIN` may list/read all | Owner |
| Buildings, floors, evacuation points | Any authenticated user | `ADMIN`, and only buildings they administer |
| AI-assisted accessible instructions | Any authenticated user (building ID only) | Transform operation is `POST`; no client-supplied source text |
| Emergencies, incident updates, and incident summary | Any authenticated user for details/updates; summary is `ADMIN`/`RESPONDER` | `ADMIN` or `RESPONDER` |
| Assistance requests | Owner; `ADMIN`/`RESPONDER` may read any | Create: any authenticated user. Triage/status/notes: `ADMIN` or `RESPONDER` |
| Floor plans, navigation graph, procedures | Any authenticated user may read plan metadata and file streams; `ADMIN` also reads draft graphs | `ADMIN` (building owner): upload, node/edge CRUD, verify, approve, procedure CRUD/approval |
| Simulated events, sensors, hazards | Correlated events: any authenticated user; hazard list: `ADMIN` | `ADMIN`: simulated fire, `POST /sensor-events`, hazard inject/clear |
| Guidance sessions and audits | Session owner, `ADMIN`, or `RESPONDER`; incident sessions require ownership or privilege; responder queue is `ADMIN`/`RESPONDER` | Recalculate: `ADMIN`/`RESPONDER`. SOS: owner, `ADMIN`, or `RESPONDER` |

---

## Error format

Every handled error uses the same shape:

```json
{
  "timestamp": "2026-11-25T12:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "path": "/api/v1/auth/register",
  "violations": [
    { "field": "email", "message": "must be a well-formed email address" },
    { "field": "password", "message": "size must be between 8 and 100" }
  ]
}
```

| Status | When |
| --- | --- |
| `200 OK` | Successful read or update |
| `201 Created` | Resource created |
| `204 No Content` | Successful delete |
| `400 Bad Request` | Bean Validation failure, malformed JSON, or invalid query/path value |
| `401 Unauthorized` | Missing/invalid/expired token, or bad login credentials |
| `403 Forbidden` | Authenticated but not allowed (role or resource ownership) |
| `404 Not Found` | Unknown resource or route |
| `409 Conflict` | Duplicate email/building/floor/profile, invalid workflow transition, or data-integrity conflict |
| `413 Payload Too Large` | Floor-plan upload over 15 MiB (or over `SALAMA_ACCESS_FLOOR_PLAN_MAX_BYTES`) |
| `500 Internal Server Error` | Unexpected server failure. Details are logged, not returned. |

Invalid multipart data, missing files, and extension/MIME/magic-byte mismatches return `400`, as do unmet approval prerequisites. Passwords, hashes, and internal database fields are never returned.

---

## Enumerations

| Enum | Values |
| --- | --- |
| `AccessibilityRequirement` | `WHEELCHAIR_ASSISTANCE`, `MOBILITY_ASSISTANCE`, `AUDIO_INSTRUCTIONS`, `VISUAL_ALERTS`, `VIBRATION_ALERTS`, `SIMPLIFIED_INSTRUCTIONS`, `DESIGNATED_ASSISTANCE` |
| `EvacuationPointType` | `EMERGENCY_EXIT`, `REFUGE_AREA`, `ASSEMBLY_POINT`, `ACCESSIBLE_EXIT`, `EMERGENCY_EQUIPMENT` |
| `IncidentType` | `FIRE`, `MEDICAL`, `SECURITY`, `OTHER` |
| `IncidentStatus` | `ACTIVE`, `RESOLVED`, `CANCELLED` |
| `SeverityLevel` | `LOW`, `MODERATE`, `HIGH`, `CRITICAL` |
| `AssistanceStatus` | `PENDING`, `ACKNOWLEDGED`, `ASSISTANCE_IN_PROGRESS`, `ASSISTANCE_CONFIRMED`, `CANCELLED` |
| `PriorityLevel` | `ROUTINE`, `URGENT`, `IMMEDIATE` |
| `UpdateType` | `STATUS_CHANGE`, `OPERATIONAL`, `ASSISTANCE`, `ALL_CLEAR`, `NOTE` |
| `FloorPlanStatus` | `DRAFT`, `PENDING_VERIFICATION`, `APPROVED`, `REJECTED`, `ARCHIVED` |
| `FloorPlanFileType` | `PDF`, `PNG`, `JPG` |
| `NavigationNodeType` | `ROOM`, `CORRIDOR`, `JUNCTION`, `EMERGENCY_EXIT`, `ACCESSIBLE_EXIT`, `REFUGE_AREA`, `ASSEMBLY_POINT`, `STAIRCASE`, `RESTRICTED_AREA` |
| `ConnectionType` | `CORRIDOR`, `DOORWAY`, `STAIRCASE`, `RAMP`, `REFUGE_CONNECTION`, `LIFT` |
| `VerificationStatus` | `UNVERIFIED`, `VERIFIED`, `REJECTED` |
| `ApprovalStatus` | `PENDING`, `APPROVED`, `REVOKED` |
| `HazardStatus` | `CLEAR`, `UNKNOWN`, `KNOWN_HAZARD`, `BLOCKED` |
| `HazardType` | `FIRE`, `SMOKE`, `HEAT`, `BLOCKAGE`, `STRUCTURAL`, `UNKNOWN` |
| `ActivationSource` | `MANUAL_ADMIN`, `SECURITY_REPORT`, `USER_REPORT`, `SIMULATED_FIRE_ALARM`, `IOT_SENSOR` (enum reserved; no hardware adapter) |
| `SensorSource` | `SIMULATED_FIRE_ALARM`, `SIMULATED_SENSOR`, `USER_REPORT`, `SECURITY_REPORT`, `IOT_SENSOR` (enum reserved; rejected by the configured adapter) |
| `SensorEventStatus` | `RECEIVED`, `VALIDATED`, `REJECTED`, `INCIDENT_CREATED`, `DISCARDED` |
| `LocationProvenance` | `LIVE`, `MANUALLY_REPORTED`, `LAST_KNOWN` (the demo never claims `LIVE`) |
| `ProcedureStatus` | `DRAFT`, `APPROVED`, `ARCHIVED` |
| `GuidanceOutcome` | `EVACUATE_INDEPENDENTLY`, `EVACUATE_WITH_ASSISTANCE`, `MOVE_TO_DESIGNATED_REFUGE`, `FOLLOW_SHELTER_PROCEDURE`, `HUMAN_RESPONSE_REQUIRED` |
| `GuidanceSessionStatus` | `ACTIVE`, `ROUTE_UPDATED`, `ASSISTANCE_REQUESTED`, `REFUGE_ASSIGNED`, `ESCALATED`, `COMPLETED`, `CANCELLED` |
| `AssistanceRequestSource` | `AUTO_GUIDANCE`, `SOS`, `SECURITY_REPORT`, `RESPONDER_CREATED` |

`GuidanceRouteResponse.status` is a string: `ACTIVE` for the current route and `SUPERSEDED` for a prior version. Guidance routes are only built from `APPROVED` plans and never from unknown or unverified graph data.

---

## Health

### `GET /api/health` — public

```bash
curl http://localhost:8080/api/health
```

```json
{ "status": "UP", "service": "salama-access-backend" }
```

---

## Authentication endpoints

### `POST /api/v1/auth/register` — public

Creates an `INDIVIDUAL` account and returns `201 Created`.

```json
{
  "email": "ada@example.com",
  "password": "Password123!",
  "firstName": "Ada",
  "lastName": "Lovelace",
  "phone": "555-0100"
}
```

```json
{
  "id": 1,
  "email": "ada@example.com",
  "firstName": "Ada",
  "lastName": "Lovelace",
  "phone": "555-0100",
  "role": "INDIVIDUAL",
  "enabled": true,
  "createdAt": "2026-11-25T12:00:00Z"
}
```

Validation: valid email (max 255), password 8–100 characters, first/last name required (max 100), phone optional (max 32). Duplicate email returns `409`.

### `POST /api/v1/auth/login` — public

```json
{ "email": "ada@example.com", "password": "Password123!" }
```

```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInMs": 86400000,
  "user": {
    "id": 1,
    "email": "ada@example.com",
    "firstName": "Ada",
    "lastName": "Lovelace",
    "phone": "555-0100",
    "role": "INDIVIDUAL",
    "enabled": true,
    "createdAt": "2026-11-25T12:00:00Z"
  }
}
```

Wrong credentials return `401` with `"message": "Invalid email or password"`. The message is intentionally identical for unknown email and wrong password.

### `GET /api/v1/auth/me` and `GET /api/v1/users/me` — authenticated

Return the same `UserResponse` shape shown above.

---

## Accessibility profiles

A user has at most one profile. `requirements` may contain up to 7 distinct values.

| Method | Path | Access |
| --- | --- | --- |
| `POST` | `/api/v1/accessibility-profiles` | Authenticated |
| `GET` | `/api/v1/accessibility-profiles/me` | Authenticated |
| `PUT` | `/api/v1/accessibility-profiles/me` | Authenticated |
| `DELETE` | `/api/v1/accessibility-profiles/me` | Authenticated |
| `GET` | `/api/v1/accessibility-profiles` | `ADMIN` |
| `GET` | `/api/v1/accessibility-profiles/{id}` | `ADMIN` |

### Create — `POST /api/v1/accessibility-profiles`

```json
{
  "mobilityNotes": "Uses a power wheelchair",
  "communicationNotes": "Prefers written instructions",
  "preferredLanguage": "en",
  "emergencyContactName": "Jordan Contact",
  "emergencyContactPhone": "555-0199",
  "requiresDesignatedAssistant": true,
  "requirements": [
    "WHEELCHAIR_ASSISTANCE",
    "VISUAL_ALERTS",
    "SIMPLIFIED_INSTRUCTIONS"
  ]
}
```

`201 Created`:

```json
{
  "id": 1,
  "userId": 1,
  "mobilityNotes": "Uses a power wheelchair",
  "communicationNotes": "Prefers written instructions",
  "preferredLanguage": "en",
  "emergencyContactName": "Jordan Contact",
  "emergencyContactPhone": "555-0199",
  "requiresDesignatedAssistant": true,
  "requirements": [
    "WHEELCHAIR_ASSISTANCE",
    "VISUAL_ALERTS",
    "SIMPLIFIED_INSTRUCTIONS"
  ],
  "updatedAt": "2026-11-25T12:05:00Z"
}
```

Creating a second profile returns `409`. `PUT` uses the same request body. `DELETE` returns `204`. Reading a missing profile returns `404`.

Validation: notes max 2000, preferred language max 40, contact name max 150, contact phone max 32, requirements required (may be empty), max 7 distinct values.

---

## Buildings

| Method | Path | Access |
| --- | --- | --- |
| `POST` | `/api/v1/buildings` | `ADMIN` |
| `GET` | `/api/v1/buildings` | Authenticated |
| `GET` | `/api/v1/buildings/{id}` | Authenticated |
| `PUT` | `/api/v1/buildings/{id}` | `ADMIN` who administers the building |
| `POST` | `/api/v1/buildings/{id}/floors` | `ADMIN` who administers the building |
| `GET` | `/api/v1/buildings/{id}/floors` | Authenticated |
| `POST` | `/api/v1/buildings/{id}/evacuation-points` | `ADMIN` who administers the building |
| `GET` | `/api/v1/buildings/{id}/evacuation-points` | Authenticated |
| `PUT` | `/api/v1/buildings/{id}/evacuation-points/{pointId}` | `ADMIN` who administers the building |
| `DELETE` | `/api/v1/buildings/{id}/evacuation-points/{pointId}` | `ADMIN` who administers the building |

The creating administrator becomes the building's owner. Another administrator can read the building but cannot modify it; that returns `403`.

### Create — `POST /api/v1/buildings`

```json
{
  "name": "Harbor Hall",
  "addressLine": "10 Quay Street",
  "city": "Port City",
  "region": "Harbor",
  "postalCode": "10001",
  "country": "Testland",
  "latitude": 40.7128,
  "longitude": -74.0060,
  "description": "Accessible waterfront building",
  "evacuationInformation": "Use the north stairwell. The approved refuge area is on level 2."
}
```

`201 Created`:

```json
{
  "id": 10,
  "name": "Harbor Hall",
  "addressLine": "10 Quay Street",
  "city": "Port City",
  "region": "Harbor",
  "postalCode": "10001",
  "country": "Testland",
  "latitude": 40.7128,
  "longitude": -74.0060,
  "description": "Accessible waterfront building",
  "evacuationInformation": "Use the north stairwell. The approved refuge area is on level 2.",
  "administratorId": 2,
  "createdAt": "2026-11-25T12:10:00Z",
  "updatedAt": "2026-11-25T12:10:00Z"
}
```

Validation: name/address/city required (max 200/255/120), latitude −90..90, longitude −180..180, description max 2000, evacuation information max 4000. Duplicate name + city returns `409`.

### Detail — `GET /api/v1/buildings/{id}`

```json
{
  "building": { "...": "BuildingResponse" },
  "floors": [
    {
      "id": 20,
      "buildingId": 10,
      "floorNumber": 1,
      "label": "Level 1",
      "accessibleExitCount": 2,
      "notes": "Two accessible exits",
      "floorPlanReference": "plans/harbor-level-1.pdf"
    }
  ],
  "evacuationPoints": [
    {
      "id": 30,
      "buildingId": 10,
      "floorId": 20,
      "name": "North accessible exit",
      "pointType": "ACCESSIBLE_EXIT",
      "description": "Step-free exit beside the north stairwell",
      "latitude": 40.7130,
      "longitude": -74.0062,
      "wheelchairAccessible": true,
      "capacity": 40,
      "instructions": "Follow the green accessible-exit signs"
    }
  ]
}
```

### Add a floor — `POST /api/v1/buildings/{id}/floors`

```json
{
  "floorNumber": 1,
  "label": "Level 1",
  "accessibleExitCount": 2,
  "notes": "Two accessible exits",
  "floorPlanReference": "plans/harbor-level-1.pdf"
}
```

`201 Created` returns the `FloorResponse` shown above. `floorNumber` is required (−20..200), `label` required (max 80), `accessibleExitCount` required and non-negative, notes max 1000, floor-plan reference max 500. Duplicate floor number in the same building returns `409`.

### Add an evacuation point — `POST /api/v1/buildings/{id}/evacuation-points`

```json
{
  "floorId": 20,
  "name": "North accessible exit",
  "pointType": "ACCESSIBLE_EXIT",
  "description": "Step-free exit beside the north stairwell",
  "latitude": 40.7130,
  "longitude": -74.0062,
  "wheelchairAccessible": true,
  "capacity": 40,
  "instructions": "Follow the green accessible-exit signs"
}
```

`floorId` is optional (a null floor means the point is building-level or outdoors). If supplied, the floor must belong to the same building. `pointType` is required. `capacity` must be non-negative. `PUT` and `DELETE` use `/{id}/evacuation-points/{pointId}`; delete returns `204`.

### Occupancy — `/api/v1/buildings/{id}/occupants/me`

An authenticated user can link their account to a building:

```json
{
  "floorId": 20,
  "unitLabel": "Room 3.14",
  "mapX": 240,
  "mapY": 180
}
```

`POST` returns `201` with the occupancy record and `DELETE` removes it (`204`). `unitLabel` is optional. `floorId` is optional but, if supplied, must belong to the building; it is the key used to identify which occupants are on an affected floor when an emergency is activated. `mapX` (0–800) and `mapY` (0–590) are optional illustrative coordinates for the affected-floor visualization; they are not verified locations. Re-registering an existing link returns `409`.

`GET /api/v1/buildings/{id}/occupants` returns occupant records with name, email, phone, unit, `floorId`, `floorLabel`, `mapX`, `mapY`, requirements, notes, and `registeredAt`; it requires `ADMIN` or `RESPONDER`. `GET /api/v1/users/me/buildings` returns the caller's linked buildings.

Legacy `floorPlanReference` and `mapX`/`mapY` values remain illustrative and are **not** navigation coordinates. Deterministic routes are built only from an uploaded, verified, and approved floor-plan graph plus an approved procedure; see [Floor plans, procedures, simulated events, and guidance](#floor-plans-procedures-simulated-events-and-guidance). Routes are decision support over **SIMULATED / UNVERIFIED** demo data and are not physically verified.

---

## AI-assisted accessible instructions

| Method | Path | Access |
| --- | --- | --- |
| `POST` | `/api/v1/accessible-instructions/buildings/{buildingId}` | Authenticated |
| `GET` | `/api/v1/accessible-instructions/status` | Authenticated |

These endpoints create communication formats from the persisted `Building.evacuationInformation` note. The request has **no body**; clients cannot submit arbitrary source text or an API key. A missing building returns `404`, and an unauthenticated request returns `401`.

### Transform — `POST /api/v1/accessible-instructions/buildings/{buildingId}`

```json
{
  "buildingId": 10,
  "buildingName": "Zetech University – Main Building",
  "approvedSource": "SIMULATED / UNVERIFIED demo data for TechSavanna Hack 1.0. Proceed to the designated refuge area on your floor and await assistance from the emergency response team. Exit, refuge and assembly point labels are illustrative only. Verify all locations with the building warden before using this information.",
  "approvedOnly": true,
  "generatedLabel": "AI-assisted format · generated from approved instructions",
  "simplified": "Go to the marked waiting area on your floor. Stay there. The emergency team will help you. Exit, refuge and assembly point labels are examples only. Check all locations with the building warden before using this information.",
  "steps": ["Go to the marked waiting area on your floor.", "Stay there.", "The emergency team will help you."],
  "audioReadyText": "Step 1. Go to the marked waiting area on your floor. Step 2. Stay there. …",
  "alternatives": [
    { "format": "EASY_READ", "label": "Easy read", "content": "• Go to the marked waiting area on your floor." },
    { "format": "VISUAL_STEPS", "label": "Visual step list", "content": "1. Go to the marked waiting area on your floor." },
    { "format": "AUDIO_SCRIPT", "label": "Audio-ready script", "content": "Step 1. …" },
    { "format": "SHORT_LINES", "label": "Short lines", "content": "Go to the marked waiting area on your floor." }
  ],
  "provider": "deterministic-fallback",
  "fallbackUsed": true,
  "generatedAt": "2026-11-26T01:12:00Z",
  "safetyNotice": "AI-assisted formats are generated from the approved building note. They do not replace on-site instructions, do not identify safe areas and do not define evacuation routes."
}
```

`approvedOnly` is always `true`: only the persisted building note can be transformed. `provider` is `deterministic-fallback` when the optional LLM is disabled or its output is rejected, and `llm-validated` when a provider suggestion passes the safety gate. `steps`, `audioReadyText`, and `alternatives` are always derived from the approved source, never from unverified extra model wording.

### Status — `GET /api/v1/accessible-instructions/status`

```json
{
  "llmConfigured": false,
  "provider": "deterministic-fallback",
  "model": null,
  "notice": "Credentials are server-side only. Generated content is labelled and falls back to deterministic formatting if the provider is unavailable or uncertain."
}
```

This endpoint intentionally contains no key, base URL credential, or request detail.

### Safety contract

- The optional provider receives a system prompt that forbids routes, directions, floor/room numbers, safety claims, and overrides of qualified fire-safety instructions.
- `AiOutputValidator` rejects any suggestion containing unsafe phrases, invented route details, new digits not present in the approved source, or missing required concepts such as assistance, warden, refuge, and verification.
- Network errors, non-2xx responses, malformed JSON, empty content, and validation failures all return the deterministic result; an AI outage never breaks the emergency UI.
- Blank approved notes produce a fallback message telling the user to follow on-site emergency staff, with no invented content.
- Generated output is labelled in both API and UI. It never declares an area safe and never replaces the approved note or on-site instructions.

Configuration is server-side only: `SALAMA_ACCESS_AI_ENABLED`, `SALAMA_ACCESS_AI_API_KEY`, `SALAMA_ACCESS_AI_BASE_URL`, `SALAMA_ACCESS_AI_MODEL`, `SALAMA_ACCESS_AI_TIMEOUT_MS`, and `SALAMA_ACCESS_AI_MAX_OUTPUT_TOKENS`. The default is `SALAMA_ACCESS_AI_ENABLED=false`.

---

## Emergencies

| Method | Path | Access |
| --- | --- | --- |
| `POST` | `/api/v1/emergencies` | `ADMIN` |
| `GET` | `/api/v1/emergencies/active` | Authenticated |
| `GET` | `/api/v1/emergencies?status=RESOLVED` | Authenticated |
| `GET` | `/api/v1/emergencies/{id}` | Authenticated |
| `GET` | `/api/v1/emergencies/{id}/summary` | `ADMIN`, `RESPONDER` |
| `GET` | `/api/v1/emergencies/{id}/updates` | Authenticated |
| `PATCH` | `/api/v1/emergencies/{id}/resolve` | `ADMIN`, `RESPONDER` |
| `PATCH` | `/api/v1/emergencies/{id}/cancel` | `ADMIN`, `RESPONDER` |
| `POST` | `/api/v1/emergencies/{id}/updates` | `ADMIN`, `RESPONDER` |

### Activate — `POST /api/v1/emergencies`

```json
{
  "buildingId": 10,
  "floorId": 20,
  "title": "Smoke on level 2",
  "description": "Smoke reported near the east stairwell",
  "incidentType": "FIRE",
  "severity": "HIGH"
}
```

`201 Created`:

```json
{
  "id": 100,
  "buildingId": 10,
  "floorId": 20,
  "reportedById": 3,
  "title": "Smoke on level 2",
  "description": "Smoke reported near the east stairwell",
  "incidentType": "FIRE",
  "severity": "HIGH",
  "status": "ACTIVE",
  "startedAt": "2026-11-25T12:20:00Z",
  "resolvedAt": null,
  "cancelledAt": null,
  "version": 0,
  "updatedAt": "2026-11-25T12:20:00Z"
}
```

`buildingId`, `title`, `incidentType`, and `severity` are required. `floorId` is optional but must belong to the building. Activating an incident with a `floorId` performs the following in one transaction:

1. Writes an initial general-emergency timeline entry (`General emergency notification issued`).
2. Identifies occupants registered on that floor; an occupant with no `floorId` is treated as being on the affected floor for compatibility.
3. For each occupant with at least one accessibility requirement or `requiresDesignatedAssistant = true`, creates a **deduplicated** individual `AssistanceRequest` (`autoGenerated: true`) with the requirements snapshotted from the profile, priority derived from the requirements (`IMMEDIATE` when wheelchair/designated assistance is required, otherwise `URGENT`), and a note reminding the responder to confirm location and needs.
4. Appends a timeline entry per generated request plus a summary entry (`Auto-identification generated N individual assistance requests`).

A unique `(incident_id, requester_id)` constraint prevents duplicate requests. A later self-request (`autoGenerated: false`) via SOS for the same occupant and incident returns `409`. The general emergency notification and the individual assistance requests are distinct concepts and are reported separately in the timeline and summary.

### Detail — `GET /api/v1/emergencies/{id}`

```json
{
  "incident": { "...": "EmergencyIncidentResponse" },
  "updates": [
    {
      "id": 500,
      "incidentId": 100,
      "authorId": 3,
      "updateType": "STATUS_CHANGE",
      "message": "Emergency activated: Smoke on level 2",
      "createdAt": "2026-11-25T12:20:00Z"
    }
  ]
}
```

### Summary — `GET /api/v1/emergencies/{id}/summary` — `ADMIN`, `RESPONDER`

Returns an authoritative snapshot computed from persisted records. This is the endpoint responders should use rather than deriving counts in the UI.

```json
{
  "incidentId": 100,
  "title": "Fire on Third Floor — SIMULATED",
  "status": "ACTIVE",
  "incidentType": "FIRE",
  "severity": "CRITICAL",
  "buildingId": 10,
  "buildingName": "Zetech University – Main Building",
  "floorId": 20,
  "floorLabel": "Third Floor",
  "startedAt": "2026-11-25T12:20:00Z",
  "endedAt": null,
  "durationSeconds": 42,
  "registeredOccupants": 3,
  "occupantsRequiringAssistance": 3,
  "requestsGenerated": 3,
  "requestsAcknowledged": 0,
  "requestsCompleted": 0,
  "requestsOutstanding": 3,
  "requestsCancelled": 0,
  "occupants": [
    {
      "occupantId": 1,
      "userId": 1,
      "firstName": "Amina",
      "lastName": "Otieno",
      "email": "amina.otieno@zetech.demo",
      "phone": null,
      "unitLabel": "Room 3.14",
      "floorId": 20,
      "floorLabel": "Third Floor",
      "mapX": 240,
      "mapY": 180,
      "requiresDesignatedAssistant": true,
      "requirements": ["WHEELCHAIR_ASSISTANCE", "MOBILITY_ASSISTANCE", "DESIGNATED_ASSISTANCE"],
      "mobilityNotes": null,
      "communicationNotes": null,
      "registeredAt": "2026-11-25T12:00:00Z",
      "assistanceRequestId": 200,
      "assistanceStatus": "PENDING",
      "autoGenerated": true
    }
  ],
  "requests": ["...": "AssistanceRequestResponse"]
}
```

`durationSeconds` is measured from `startedAt` to `resolvedAt`/`cancelledAt`, or to the current time while active. `registeredOccupants` and `occupantsRequiringAssistance` count persisted occupants on the affected floor. `requestsAcknowledged` counts requests with `acknowledgedAt` set; `requestsCompleted` counts `ASSISTANCE_CONFIRMED`; `requestsOutstanding` counts `PENDING`, `ACKNOWLEDGED`, and `ASSISTANCE_IN_PROGRESS`; `requestsCancelled` counts `CANCELLED`. Digital status does **not** prove physical evacuation.

### Lifecycle

- `PATCH /api/v1/emergencies/{id}/resolve` sets `status` to `RESOLVED`, records `resolvedAt`, and appends a timeline entry.
- `PATCH /api/v1/emergencies/{id}/cancel` sets `status` to `CANCELLED`, records `cancelledAt`, and appends a timeline entry.
- Both return `409` if the incident is not `ACTIVE`.
- `POST /api/v1/emergencies/{id}/updates` records an operator update:

```json
{ "updateType": "OPERATIONAL", "message": "Refuge area is staffed" }
```

`updateType` and `message` (max 4000) are required. Returns `201`.

---

## Assistance requests

### Status workflow

```
PENDING → ACKNOWLEDGED → ASSISTANCE_IN_PROGRESS → ASSISTANCE_CONFIRMED
   └──────────────┴──────────────┴──────────────────────→ CANCELLED
```

- Requests can only be created for an `ACTIVE` emergency.
- Acknowledging assigns the responder and records `acknowledgedAt`.
- `ASSISTANCE_IN_PROGRESS` records `assistanceStartedAt`.
- `ASSISTANCE_CONFIRMED` records `confirmedAt` and `resolvedAt`.
- `CANCELLED` records `cancelledAt`. A confirmed request cannot be cancelled.
- Invalid transitions return `409`. A non-assigned responder (other than `ADMIN`) updating an already-assigned request gets `403`.

| Method | Path | Access |
| --- | --- | --- |
| `POST` | `/api/v1/emergencies/{incidentId}/assistance-requests` | Authenticated |
| `GET` | `/api/v1/assistance-requests/me` | Authenticated |
| `GET` | `/api/v1/assistance-requests/pending` | `ADMIN`, `RESPONDER` |
| `GET` | `/api/v1/assistance-requests` | `ADMIN`, `RESPONDER`; optional `?status=` |
| `GET` | `/api/v1/assistance-requests/{id}` | Owner or `ADMIN`/`RESPONDER` |
| `PATCH` | `/api/v1/assistance-requests/{id}/acknowledge` | `ADMIN`, `RESPONDER` |
| `PATCH` | `/api/v1/assistance-requests/{id}/status` | `ADMIN`, `RESPONDER` |
| `PATCH` | `/api/v1/assistance-requests/{id}/notes` | `ADMIN`, `RESPONDER` |

### Create — `POST /api/v1/emergencies/{incidentId}/assistance-requests`

```json
{
  "floorId": 20,
  "evacuationPointId": 30,
  "priority": "IMMEDIATE",
  "locationNote": "Outside room 204",
  "notes": "Wheelchair user needs evacuation assistance",
  "requirements": [
    "WHEELCHAIR_ASSISTANCE",
    "DESIGNATED_ASSISTANCE"
  ]
}
```

`201 Created`:

```json
{
  "id": 200,
  "incidentId": 100,
  "requesterId": 1,
  "assignedResponderId": null,
  "floorId": 20,
  "evacuationPointId": 30,
  "status": "PENDING",
  "priority": "IMMEDIATE",
  "locationNote": "Outside room 204",
  "notes": "Wheelchair user needs evacuation assistance",
  "autoGenerated": false,
  "requirements": [
    "WHEELCHAIR_ASSISTANCE",
    "DESIGNATED_ASSISTANCE"
  ],
  "acknowledgedAt": null,
  "assistanceStartedAt": null,
  "confirmedAt": null,
  "resolvedAt": null,
  "cancelledAt": null,
  "version": 0
}
```

`priority` and `requirements` are required. If `requirements` is empty and the requester has an accessibility profile, the profile's requirements are snapshotted into the request. `floorId` and `evacuationPointId` are optional but must belong to the incident's building; if both are supplied, the point must be on that floor.

Self-created requests have `autoGenerated: false`. Only one request per `(incident, requester)` is allowed: if activation already generated a request for that occupant, or the caller already self-requested, a further `POST` returns `409`. `createdAt`, `updatedAt`, and every workflow timestamp are persisted UTC instants.

### Record notes — `PATCH /api/v1/assistance-requests/{id}/notes`

```json
{ "notes": "SIMULATED: occupant located; step-free support confirmed." }
```

`notes` is required and max 2000 characters. Returns `200` with the updated request and appends an `ASSISTANCE` timeline entry — including the note text — to the incident. `ADMIN` or `RESPONDER` only.

### Acknowledge — `PATCH /api/v1/assistance-requests/{id}/acknowledge`

No body. Returns `200` with `status: "ACKNOWLEDGED"`, the caller as `assignedResponderId`, and `acknowledgedAt` set. Returns `409` if the request is not `PENDING`.

### Update status — `PATCH /api/v1/assistance-requests/{id}/status`

```json
{ "status": "ASSISTANCE_IN_PROGRESS" }
```

Returns `200` with the updated request. Allowed targets: `ACKNOWLEDGED`, `ASSISTANCE_IN_PROGRESS`, `ASSISTANCE_CONFIRMED`, `CANCELLED`. `PENDING` is rejected with `409`.

### Pending queue — `GET /api/v1/assistance-requests/pending`

Returns an array of `AssistanceRequestResponse` in oldest-first order.

---

## Floor plans, procedures, simulated events, and guidance

All endpoints in this section require a JWT. Admin paths are additionally restricted to buildings the administrator owns. Every plan, event, hazard, occupant location, and route in the demo is **SIMULATED / UNVERIFIED**: there are no real sensors, and no LLM decides an outcome, route, or destination.

### Floor plans and navigation graph

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/floor-plans` | `ADMIN` | Multipart upload of a PDF/PNG/JPG plan (max 15 MiB) as an untrusted draft |
| `GET` | `/api/v1/floor-plans/{id}` | Authenticated | Floor-plan metadata |
| `GET` | `/api/v1/floor-plans/{id}/file` | Authenticated | Stream the stored file with a safe `Content-Type` |
| `GET` | `/api/v1/floors/{floorId}/floor-plans` | Authenticated | All versions for a floor |
| `POST` | `/api/v1/admin/floor-plans/{id}/nodes` | `ADMIN` | Create a node on a draft plan |
| `PUT`/`DELETE` | `/api/v1/admin/nodes/{id}` | `ADMIN` | Update or delete a node on a draft plan |
| `POST` | `/api/v1/admin/floor-plans/{id}/edges` | `ADMIN` | Connect two nodes on a draft plan |
| `PUT`/`DELETE` | `/api/v1/admin/edges/{id}` | `ADMIN` | Update or delete an edge on a draft plan |
| `POST` | `/api/v1/admin/floor-plans/{id}/verify` | `ADMIN` | Record the verification checklist and notes |
| `POST` | `/api/v1/admin/floor-plans/{id}/approve` | `ADMIN` | Approve the verified version and its graph hash |
| `GET` | `/api/v1/floors/{floorId}/navigation-graph` | Authenticated | Latest draft for the owning admin; otherwise the active approved graph |

#### Upload — `POST /api/v1/admin/floor-plans`

`Content-Type: multipart/form-data`:

| Field | Constraint |
| --- | --- |
| `floorId` | Required; floor must exist and belong to the administrator's building |
| `label` | Optional, max 150 characters |
| `pdfPage` | Optional positive page number for PDFs |
| `coordinateWidth`, `coordinateHeight` | Optional positive canonical viewBox dimensions (images use intrinsic dimensions) |
| `file` | Required PDF, PNG, or JPG, at most 15 MiB / `SALAMA_ACCESS_FLOOR_PLAN_MAX_BYTES` |

```bash
curl -X POST "$BASE/api/v1/admin/floor-plans" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -F "floorId=30" \
  -F "label=SIMULATED Third Floor Plan" \
  -F "coordinateWidth=800" -F "coordinateHeight=590" \
  -F "file=@third-floor.png;type=image/png"
```

`201 Created` returns a `FloorPlanResponse` with `status: "DRAFT"`, `fileType: "PNG"`, `contentType`, `originalFilename`, `fileSize`, `coordinateWidth`, `coordinateHeight`, `contentSha256`, `version`, `active`, and the uploaded/created timestamps. Extension, declared MIME type, and file magic bytes must agree. Invalid files return `400`; oversized files return `413`. Files are stored under generated keys and never exposed from a public directory.

#### Verify and approve

```json
{ "verificationNotes": "SIMULATED: markers checked against the labelled demo diagram.", "checklistConfirmed": true }
```

`POST .../verify` sets `status: "PENDING_VERIFICATION"` and records `verifiedAt`. `checklistConfirmed: false` is rejected.

```json
{ "approvalNotes": "SIMULATED: approved only for the hackathon demonstration." }
```

`POST .../approve` requires `PENDING_VERIFICATION`, a non-empty node/edge set, at least one verified and approved exit/refuge/assembly node, every node traversable/verified/approved/`CLEAR`, every edge verified/approved/`CLEAR`, and an approved `FIRE` procedure with a content hash. It archives the previous approved version, sets `status: "APPROVED"`, `active: true`, and `approvedGraphSha256` (canonical graph hash plus procedure hash), and emits `FLOOR_PLAN_APPROVED` after commit. Approved plans are immutable; upload a new version to edit one.

#### Node and edge requests

`NavigationNodeRequest` fields: `evacuationPointId` (optional link to an evacuation point in the same building), `label` (required, max 150), `nodeType` (required), `relativeX`/`relativeY` (required, `0.0–1.0`), `traversable`, `wheelchairAccessible`, `stepFree`, `requiresAssistance`, `ordinaryLift`, `verificationStatus`, `approvalStatus`, `hazardStatus`, `description` (max 1000).

```json
{
  "label": "SIMULATED Refuge Alcove",
  "nodeType": "REFUGE_AREA",
  "relativeX": 0.60,
  "relativeY": 0.75,
  "traversable": true,
  "wheelchairAccessible": true,
  "stepFree": true,
  "requiresAssistance": true,
  "ordinaryLift": false,
  "verificationStatus": "VERIFIED",
  "approvalStatus": "APPROVED",
  "hazardStatus": "CLEAR",
  "description": "SIMULATED demo node; verify on site before real use."
}
```

`NavigationEdgeRequest` fields: `fromNodeId`, `toNodeId`, `distanceMeters` (required, ≥ 0.01), `connectionType` (required), `bidirectional`, `wheelchairAccessible`, `stepFree`, `requiresAssistance`, `ordinaryLift`, `verificationStatus`, `approvalStatus`, `hazardStatus`, `description` (max 1000).

```json
{
  "fromNodeId": 301,
  "toNodeId": 302,
  "distanceMeters": 10.0,
  "connectionType": "CORRIDOR",
  "bidirectional": true,
  "wheelchairAccessible": true,
  "stepFree": true,
  "requiresAssistance": false,
  "ordinaryLift": false,
  "verificationStatus": "VERIFIED",
  "approvalStatus": "APPROVED",
  "hazardStatus": "CLEAR",
  "description": "SIMULATED demo edge; verify on site before real use."
}
```

Omitted booleans default to `false` (except `traversable` and `bidirectional`, which default to `true`); omitted statuses default to `UNVERIFIED`/`PENDING`/`CLEAR`. A `LIFT` edge is always persisted with `ordinaryLift: true`. Both nodes must belong to the same draft plan. `DELETE` returns `204`.

#### Graph response — `GET /api/v1/floors/{floorId}/navigation-graph`

```json
{
  "floorPlan": { "id": 40, "floorId": 30, "status": "APPROVED", "active": true, "approvedGraphSha256": "1a2b..." },
  "nodes": [
    { "id": 301, "label": "SIMULATED Refuge Alcove", "nodeType": "REFUGE_AREA", "relativeX": 0.60, "relativeY": 0.75,
      "wheelchairAccessible": true, "stepFree": true, "verificationStatus": "VERIFIED", "approvalStatus": "APPROVED", "hazardStatus": "CLEAR" }
  ],
  "edges": [
    { "id": 501, "fromNodeId": 301, "toNodeId": 302, "distanceMeters": 10.0, "connectionType": "CORRIDOR",
      "bidirectional": true, "verificationStatus": "VERIFIED", "approvalStatus": "APPROVED", "hazardStatus": "CLEAR" }
  ],
  "graphSha256": "9f3c...",
  "approvedPlan": true,
  "safetyNotice": "Approved plans only. This graph supplements, never replaces, official evacuation procedures."
}
```

Administrators receive the latest draft version for the floor (`approvedPlan` may be `false`). Other authenticated users receive only the active approved version; a missing active approved plan returns `404`.

### Approved procedures

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/buildings/{buildingId}/procedures` | `ADMIN` | List procedure versions |
| `POST` | `/api/v1/admin/buildings/{buildingId}/procedures` | `ADMIN` | Create a draft version |
| `PUT` | `/api/v1/admin/buildings/{buildingId}/procedures?procedureId={id}` | `ADMIN` | Update a draft version |
| `POST` | `/api/v1/admin/procedures/{id}/approve` | `ADMIN` | Approve the version for operational guidance |

`ProcedureRequest` fields: `incidentType` (required), `sourceReference` (max 500), `approvedInstructions` (required, max 4000), `accessibleRoutePolicy`, `assistedEvacuationProcedure`, `refugeProcedure`, `shelterProcedure`, `prohibitedActions` (each max 4000), `evacuationAllowed`.

```json
{
  "incidentType": "FIRE",
  "sourceReference": "SIMULATED TechSavanna scenario",
  "approvedInstructions": "SIMULATED: do not use ordinary lifts; follow the verified step-free route when clear.",
  "accessibleRoutePolicy": "SIMULATED: step-free corridors are preferred; ordinary lifts are prohibited during a fire.",
  "assistedEvacuationProcedure": "SIMULATED: a trained assistant accompanies occupants who request help.",
  "refugeProcedure": "SIMULATED: move to the designated refuge alcove and await responder instruction.",
  "shelterProcedure": "SIMULATED: if the route out is blocked, remain in the verified refuge area.",
  "prohibitedActions": "SIMULATED: do not use ordinary lifts or unverified shortcuts.",
  "evacuationAllowed": true
}
```

`201 Created` returns a `ProcedureResponse` with `status: "DRAFT"`, `version`, and `contentSha256`. `POST .../approve` returns the same shape with `status: "APPROVED"`, `approvedAt`, and `approvedById`. An approved procedure is required before a plan can be approved; without one, guidance escalates to `HUMAN_RESPONSE_REQUIRED`.

### Simulated activation, sensor events, and hazards

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/emergencies/simulated-fire` | `ADMIN` | Activate a labelled simulated fire alarm |
| `POST` | `/api/v1/sensor-events` | `ADMIN` | Intake a simulated or human-reported event with explicit source |
| `GET` | `/api/v1/emergencies/{id}/sensor-events` | Authenticated | Events correlated to an incident |
| `POST` | `/api/v1/admin/hazards` | `ADMIN` | Inject a simulated node/edge hazard |
| `POST` | `/api/v1/admin/hazards/{id}/clear` | `ADMIN` | Clear a hazard (no automatic reroute) |
| `GET` | `/api/v1/admin/hazards` | `ADMIN` | List hazards for audit |

`SimulatedFireRequest` fields: `buildingId` (required), `floorId`, `title` (max 200), `description` (max 4000), `severity`. It creates a `SIMULATED_FIRE_ALARM` sensor event, activates an incident with `activationSource: "SIMULATED_FIRE_ALARM"`, and, when `SALAMA_ACCESS_GUIDANCE_ENABLED=true`, creates deterministic guidance sessions.

```bash
curl -X POST "$BASE/api/v1/emergencies/simulated-fire" \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"buildingId":10,"floorId":30,"title":"SIMULATED fire on third floor","description":"Demo alarm only","severity":"CRITICAL"}'
```

`201 Created` returns:

```json
{
  "incident": { "id": 100, "title": "SIMULATED fire on third floor", "incidentType": "FIRE", "status": "ACTIVE",
                "activationSource": "SIMULATED_FIRE_ALARM", "severity": "CRITICAL" },
  "activationSource": "SIMULATED_FIRE_ALARM",
  "simulationLabel": "SIMULATED - fire alarm activation for demonstration, not real detection.",
  "sensorEvent": { "id": 700, "source": "SIMULATED_FIRE_ALARM", "status": "VALIDATED", "simulated": true,
                   "simulationLabel": "SIMULATED - no real hardware detection", "incidentId": 100 },
  "guidanceSessions": [ { "id": 900, "userId": 5, "outcome": "MOVE_TO_DESIGNATED_REFUGE", "status": "ASSISTANCE_REQUESTED" } ]
}
```

`SensorEventRequest` fields: `source` (required; only `SIMULATED_FIRE_ALARM`, `SIMULATED_SENSOR`, `USER_REPORT`, `SECURITY_REPORT` are accepted by the configured adapter), `eventType` (required, max 100), `buildingId` (required), `floorId`, `nodeId`, `severity`, `eventTime`, `payloadJson` (JSON object/array text, max 4000), `createIncident`, `title` (max 200), `description` (max 4000). A `SensorEventResponse` includes `status`, `validationNotes`, `simulated`, `simulationLabel`, and event timestamps. Unknown/duplicate/stale events are rejected or discarded without activation; `IOT_SENSOR` is rejected because no hardware adapter exists.

`HazardRequest` fields: `incidentId` (optional), `floorId` (required), `nodeId` or `edgeId` (at least one target), `hazardType`, `description` (max 1000).

```json
{
  "incidentId": 100,
  "floorId": 30,
  "edgeId": 501,
  "hazardType": "BLOCKAGE",
  "description": "SIMULATED hazard injection for the demo"
}
```

`201 Created` returns a `HazardEventResponse` with `status: "KNOWN_HAZARD"`, `source`, `simulated: true`, `simulationLabel: "SIMULATED hazard - no real detection"`, `reportedAt`, and `clearedAt: null`. Clearing returns `200` with `clearedAt` set; it does not reroute sessions. Guidance recalculation is an explicit, authorized call.

### Guidance sessions

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/guidance/sessions/{id}` | Owner, `ADMIN`, or `RESPONDER` | Session with active route and safety notice |
| `GET` | `/api/v1/emergencies/{id}/guidance-sessions` | Incident participant or privileged | All sessions for an incident |
| `GET` | `/api/v1/responder/guidance-sessions` | `ADMIN`, `RESPONDER` | Responder queue |
| `POST` | `/api/v1/guidance/sessions/{id}/recalculate` | `ADMIN`, `RESPONDER` | Recalculate after a hazard or update |
| `POST` | `/api/v1/guidance/sessions/{id}/sos` | Owner, `ADMIN`, or `RESPONDER` | Manual escalation with provenance |
| `GET` | `/api/v1/guidance/sessions/{id}/audit` | Owner, `ADMIN`, or `RESPONDER` | Append-only decision history |

`GuidanceSessionResponse` includes `id`, `incidentId`, `userId`, `floorId`, `floorPlanId`, `startNodeId`, `targetNodeId`, `activeRouteId`, `assistanceRequestId`, `outcome`, `status`, `locationProvenance`, `decisionReason`, `ruleId`, `planSha256`, `procedureSha256`, `warnings`, `lastCalculatedAt`, `completedAt`, `cancelledAt`, `version`, `activeRoute`, and `safetyNotice`.

```json
{
  "id": 900,
  "incidentId": 100,
  "userId": 5,
  "floorId": 30,
  "floorPlanId": 40,
  "startNodeId": 305,
  "targetNodeId": 310,
  "activeRouteId": 950,
  "assistanceRequestId": null,
  "outcome": "EVACUATE_INDEPENDENTLY",
  "status": "ROUTE_UPDATED",
  "locationProvenance": "MANUALLY_REPORTED",
  "decisionReason": "Approved step-free route exists in the approved FIRE procedure.",
  "ruleId": "R40_ACCESSIBLE_ROUTE",
  "planSha256": "1a2b...",
  "procedureSha256": "7c8d...",
  "warnings": "SIMULATED / UNVERIFIED demo data; verify with on-site staff.",
  "lastCalculatedAt": "2026-11-26T01:12:00Z",
  "completedAt": null,
  "cancelledAt": null,
  "version": 1,
  "activeRoute": {
    "id": 950, "sessionId": 900, "floorPlanId": 40, "routeVersion": 2, "status": "ACTIVE",
    "totalDistanceMeters": 40.0, "destinationLabel": "SIMULATED Accessible Exit",
    "routeSha256": "9f3c...", "warnings": null, "calculatedAt": "2026-11-26T01:12:00Z",
    "steps": [
      { "id": 8001, "routeId": 950, "fromNodeId": 305, "toNodeId": 306, "edgeId": 501,
        "stepNumber": 1, "instruction": "Move along the step-free corridor to Hall A.",
        "distanceMeters": 10.0, "accessible": true, "warnings": null }
    ]
  },
  "safetyNotice": "Salama Access is decision support only and supplements, never replaces, official building evacuation procedures and qualified emergency personnel."
}
```

`GuidanceRouteResponse` fields: `id`, `sessionId`, `floorPlanId`, `routeVersion`, `status` (`ACTIVE` or `SUPERSEDED`), `totalDistanceMeters`, `destinationLabel`, `routeSha256`, `warnings`, `calculatedAt`, `steps`. Step fields: `id`, `routeId`, `fromNodeId`, `toNodeId`, `edgeId`, `stepNumber`, `instruction`, `distanceMeters`, `accessible`, `warnings`. Every session response carries the standard supplement-to-official-procedures notice.

```json
{ "reason": "SIMULATED hazard blocks the entry corridor" }
```

`POST .../recalculate` (admin/responder) runs the deterministic decision and routing again with the new hazard, supersedes the old route, emits `GUIDANCE_ROUTE_UPDATED` or `GUIDANCE_ESCALATED`, and appends an audit row. `POST .../sos` accepts `{ "provenance": "MANUALLY_REPORTED", "locationNote": "Room 3.14", "notes": "Need assistance" }` (all optional), sets `status: "ESCALATED"`, ensures an assistance request, and records a `HUMAN_RESPONSE_REQUIRED` audit entry.

`GET .../audit` returns `GuidanceAuditResponse` rows with `id`, `sessionId`, `incidentId`, `userId`, `outcome`, `ruleId`, `decisionReason`, `inputSnapshotJson`, `routeSha256`, `planSha256`, `procedureSha256`, `triggeredBy`, and `decidedAt`. Rows are append-only and never expose credentials or an LLM decision source.

---

## Quick end-to-end example

```bash
BASE=http://localhost:8080

# 1. Register and log in
curl -s -X POST "$BASE/api/v1/auth/register" -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"Password123!","firstName":"Ada","lastName":"Lovelace"}'

TOKEN=$(curl -s -X POST "$BASE/api/v1/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"Password123!"}' | jq -r .token)

# 2. Create a profile
curl -s -X POST "$BASE/api/v1/accessibility-profiles" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"mobilityNotes":"Uses a wheelchair","preferredLanguage":"en","requiresDesignatedAssistant":true,"requirements":["WHEELCHAIR_ASSISTANCE"]}'

# 3. Read active emergencies (authenticated)
curl -s "$BASE/api/v1/emergencies/active" -H "Authorization: Bearer $TOKEN"
```

Building creation requires an `ADMIN` token, and emergency activation requires `ADMIN` only; resolution, cancellation, and incident updates require `ADMIN` or `RESPONDER`. Provision those accounts with the bootstrap environment variables described in the README, or use the seeded demo accounts.

---

## Real-time notifications

STOMP over WebSocket at `/ws`. The HTTP handshake is public, but the STOMP `CONNECT` frame must carry the JWT:

```js
const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
const client = new Client({
  // Same-origin when Vite proxies /ws, including HTTPS Cloudflare tunnels.
  webSocketFactory: () => new WebSocket(`${protocol}//${window.location.host}/ws`),
  connectHeaders: { Authorization: `Bearer ${token}` },
});
client.onConnect = () => client.subscribe("/topic/emergencies", (message) => {
  const event = JSON.parse(message.body);
});
client.activate();
```

Every authenticated subscriber receives events on `/topic/emergencies`. When Vite is tunneled, its `/ws` proxy removes the browser `Origin` because the socket is same-origin from the browser's perspective; a directly exposed backend or a proxy that preserves `Origin` must list the exact `https://<name>.trycloudflare.com` origin in `CORS_ALLOWED_ORIGINS`. The publisher also supports `/topic/incidents/{id}`, `/topic/buildings/{id}/incidents`, and `/queue/notifications`, but the frontend currently consumes only the global topic.

Event payload:

```json
{
  "eventId": "9f2b...",
  "eventType": "ASSISTANCE_STATUS_CHANGED",
  "incidentId": 100,
  "buildingId": 10,
  "requestId": 200,
  "requestStatus": "ACKNOWLEDGED",
  "floorLabel": "Third Floor",
  "message": "Assistance request #200 changed to ACKNOWLEDGED",
  "occurredAt": "2026-11-25T12:21:00Z"
}
```

Event types include `INCIDENT_ACTIVATED`, `INCIDENT_UPDATED`, `INCIDENT_RESOLVED`, `INCIDENT_CANCELLED`, `ASSISTANCE_REQUEST_CREATED`, `ASSISTANCE_STATUS_CHANGED`, `ASSISTANCE_NOTES_ADDED`, `FLOOR_PLAN_APPROVED`, `SENSOR_EVENT_VALIDATED`, `GUIDANCE_SESSION_CREATED`, `GUIDANCE_ROUTE_UPDATED`, `GUIDANCE_ESCALATED`, `HAZARD_ACTIVATED`, and `HAZARD_CLEARED`. Guidance is disabled via `salama-access.guidance.enabled=false` in the `test` profile so existing activation event/timeline counts are preserved.

**Publishing guarantee:** services emit Spring application events inside their transaction; an `@TransactionalEventListener(AFTER_COMMIT)` bridge converts them to STOMP messages only after the database commit succeeds. A rolled-back change never produces a WebSocket event. Each event has a UUID `eventId`, which the frontend uses to deduplicate when polling and WebSocket delivery overlap. Polling remains as a fallback if the socket is unavailable.

---

## Known limitations

- Routes are generated deterministically only from an approved floor-plan graph and an approved procedure over **SIMULATED / UNVERIFIED** demo data. They are not physically verified, and legacy occupant map coordinates remain illustrative. AI formatting is blocked from adding routes, new numbers, directions, or safety claims; the LLM never makes a safety decision.
- No real sensor hardware or IoT adapter. Only simulated and human-reported sources pass validation; the `IOT_SENSOR` enum value is reserved and rejected by the configured adapter.
- No live external LLM call was exercised in the verified run; the optional OpenAI-compatible path is implemented and guarded by the safety/fallback contract, while the executed checks used `deterministic-fallback`.
- The frontend prefers WebSocket events and falls back to polling when disconnected; no server-side per-subscriber authorization on the global topic beyond authentication at `CONNECT`.
- No password reset, email verification, refresh tokens, or token revocation.
- No Flyway/Liquibase migrations yet; production is expected to use `ddl-auto: validate` with external schema management.
- PDF previews depend on browser support; text-first route steps remain authoritative. An approved plan version is immutable — edit by uploading a new version.
- Live MySQL verification is environment-limited; local runs and tests use H2 in MySQL compatibility mode. The local demo stack was verified with `verify:api` (65/65) and `verify:browser` (50/50).
