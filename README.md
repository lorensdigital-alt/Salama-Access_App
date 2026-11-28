# Salama Access

**Inclusive emergency response, coordinated.**

Salama Access connects people with disabilities, building administrators, and emergency responders so assistance can be requested, triaged, and delivered during an emergency.

> ## ⚠️ Safety notice
>
> **Salama Access supplements, and never replaces, official building evacuation procedures and qualified emergency personnel.** This is a hackathon demo: every alarm, sensor event, hazard, floor plan, occupant location, and route is **SIMULATED / UNVERIFIED**. No real sensors or live detection are integrated. AI-assisted text is a labelled communication aid only — **no LLM makes evacuation decisions, selects routes, or declares an area safe**. Always follow on-site instructions and qualified responders.

This repository contains the Spring Boot backend — authentication, accessibility profiles, building/floor/evacuation-point management, emergency incidents, the assistance-request workflow, approved floor-plan and procedure management, deterministic evacuation guidance, and responsible AI-assisted accessible instructions — documented with OpenAPI/Swagger — and the React frontend for all three roles: individuals, administrators, and emergency responders. The frontend includes a landing page, authentication, role dashboards, a responder command center, building/floor/evacuation-point management, accessible floor plans, a floor-plan editor and guidance screens, persisted display settings, and incident detail timelines.

It also includes a complete, clearly labelled **TechSavanna Hack 1.0 demo workflow**: activating a simulated fire identifies registered occupants on the affected floor, deduplicates individual assistance requests, creates deterministic guidance sessions from an approved floor plan and procedure, publishes persisted changes over WebSocket with polling fallback, and produces an auditable responder timeline and resolution summary. The demo data is explicitly marked **SIMULATED / UNVERIFIED** and does not describe a physically verified evacuation route. AI-assisted formats are generated only from the persisted approved building note, are clearly labelled, and fall back to deterministic formatting whenever an external model is unavailable or fails the safety gate.

---

## Stack

| Layer | Technology |
| --- | --- |
| Backend | Java 17, Spring Boot 3.5, Maven |
| API | Spring Web, Spring Data JPA, Spring Security, Bean Validation, WebSocket (STOMP) |
| Database | MySQL 8 (H2 in MySQL compatibility mode for tests) |
| Auth | Stateless JWT (JJWT), BCrypt password hashing |
| Frontend | React 19, Vite 7, TypeScript 5, Tailwind CSS 4 |
| Frontend libraries | React Router, Axios, `@stomp/stompjs`, Lucide React, Recharts, Leaflet |
| AI-assisted formats | Server-side `java.net.http.HttpClient` to any OpenAI-compatible `/chat/completions`; deterministic fallback; no LLM SDK dependency |

---

## Technical overview

A React SPA authenticates with JWT and reads role-specific dashboards from a Spring Boot REST API. Domain changes are written transactionally to JPA; after commit, an application-event bridge publishes realtime updates to authenticated STOMP subscribers, while polling reconciles any missed socket events. Emergency activation snapshots accessibility requirements from registered occupants into deduplicated assistance requests, and the authoritative summary endpoint is the source of truth for counts and duration.

For evacuation guidance, an administrator uploads a PDF/PNG/JPG floor plan, places nodes and edges against a normalized coordinate space, verifies the mapping, and explicitly approves it together with a structured incident procedure. On a labelled simulated activation, the backend resolves each affected occupant's location provenance (`MANUALLY_REPORTED` in the demo), runs a side-effect-free decision engine over the approved plan and procedure, filters unsafe or inaccessible graph candidates **before** Dijkstra search, and persists the outcome, numbered route steps, and an append-only audit trail. Hazards added by an administrator trigger an authorized recalculation or escalation; nothing is silently rerouted. The LLM is not part of this path.

For accessible communication, the browser sends only a building ID to `POST /api/v1/accessible-instructions/buildings/{id}`. The backend reads `Building.evacuationInformation`, optionally asks an OpenAI-compatible provider for a plain-language rephrasing, validates that suggestion against a safety gate, and otherwise uses a deterministic transformer. Steps, audio text, and alternative formats are always derived from the approved source. The UI labels generated output and preserves the approved note alongside it. No key, arbitrary source text, route, safe-area claim, or unverified floor detail can cross this boundary.

The full request flow, ER diagram, and safety gates are drawn in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Repository layout

```
salama-access/
├── backend/        Spring Boot API
├── frontend/       React + Vite SPA
├── docs/           Architecture, ER diagram, API reference, screenshots, implementation plan
├── README.md
└── .gitignore
```

Backend packages:

```
com.salamaaccess.backend/
├── config/         Security, CORS, JPA auditing, WebSocket, bootstrap and demo seeding
├── controller/     REST controllers
├── dto/            Request and response records
├── entity/         JPA entities
├── enums/          Domain enumerations
├── exception/      Centralized exception handling
├── repository/     Spring Data repositories
├── security/       JWT filter, user details, REST auth handlers
├── service/        Transactional services (feature phases)
│   ├── evacuation/ Deterministic decision engine
│   ├── navigation/ Graph loader and safety-filtered routing
│   ├── sensor/     Adapter interface and simulated adapter
│   └── storage/    Validated floor-plan file storage
└── websocket/      After-commit event bridge and STOMP publisher
```

Frontend structure:

```
frontend/src/
├── assets/         Logo and static assets
├── components/     UI primitives, dialogs, floor plan, map, badges, AI instruction formats, accessibility control,
│                   FloorPlanCanvas, FloorPlanEditor, GuidanceRouteSteps, HazardControlPanel, ApprovedFloorPlanPanel
├── contexts/       Auth, realtime STOMP events, persisted accessibility settings, and accessible toast notifications
├── hooks/          Health check and polling
├── layouts/        Public, auth, and role-aware app shells
├── pages/          Landing, auth, dashboards, buildings, incidents, map, profile,
│                   floor-plan editor, individual guidance, responder guidance
├── services/       Central Axios client and typed API services (floorPlans, navigation, procedures,
│                   sensorEvents, hazards, guidance)
├── types/          Backend-aligned domain types
└── utils/          Formatting, metadata, and class helpers
```

Frontend routes:

| Route | Access | Screen |
| --- | --- | --- |
| `/` | Public | Landing page |
| `/login`, `/register` | Public | Authentication |
| `/app/individual` | `INDIVIDUAL` | Personal safety dashboard, SOS, occupancy, request history |
| `/app/admin` | `ADMIN` | Building overview, occupancy, incidents, pending assistance |
| `/app/responder` | `ADMIN`, `RESPONDER` | Emergency response command center and response queue |
| `/app/buildings`, `/app/buildings/:id` | Authenticated | Building directory, floor plans, evacuation points, occupants |
| `/app/admin/buildings/:buildingId/floor-plans/:planId/editor` | `ADMIN` | Floor-plan editor; `planId=new` uploads a new plan |
| `/app/emergencies/:id` | Authenticated | Live incident detail, timeline, assistance requests |
| `/app/emergencies/:incidentId/guidance/:sessionId` | Authenticated (session owner or privileged) | Text-first deterministic guidance with steps, SOS, and safety notice |
| `/app/responder/guidance` | `ADMIN`, `RESPONDER` | Guidance sessions, decision rules, and audit trail |
| `/app/map` | Authenticated | Operations map (Leaflet) |
| `/app/profile` | Authenticated | Accessibility profile CRUD |

These three new routes are also available as top-level aliases without the `/app` prefix.

---

## Prerequisites

- Java 17+
- Maven 3.9+
- Node.js 20+ and npm 10+
- MySQL 8+ (or Docker)

---

## Quick start

### 1. Create the database

```sql
CREATE DATABASE salama_access
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'salama_access'@'localhost' IDENTIFIED BY 'salama_access';
GRANT ALL PRIVILEGES ON salama_access.* TO 'salama_access'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Configure and run the backend

```bash
cd salama-access/backend
cp .env.example .env
```

Edit `.env` if your database credentials differ, then export the variables and start the API:

```bash
set -a
source .env
set +a
mvn spring-boot:run
```

> Spring Boot does **not** load `.env` automatically. The `source` step exports the values into the process environment. Use your IDE's run configuration, `direnv`, or a process manager if you prefer.

The API starts on `http://localhost:8080`.

### 2a. Provision the first administrator or responder (optional)

Self-registration always creates an `INDIVIDUAL` account. To create a privileged account, set the bootstrap variables before the first start:

```bash
export BOOTSTRAP_ADMIN_EMAIL=admin@salamaaccess.local
export BOOTSTRAP_ADMIN_PASSWORD='ChangeMe123!'
export BOOTSTRAP_RESPONDER_EMAIL=responder@salamaaccess.local
export BOOTSTRAP_RESPONDER_PASSWORD='ChangeMe123!'
mvn spring-boot:run
```

Both the email and the password must be set for an account to be created; passwords must be at least 8 characters. The initializer is idempotent: if the email already exists it logs and skips. Remove or rotate these variables after provisioning.

### 2b. Local H2 fallback (no MySQL required)

If MySQL is not available, run the backend against in-memory H2 in MySQL compatibility mode. Data resets when the process stops. The test classpath supplies the H2 driver:

```bash
cd salama-access/backend
SPRING_APPLICATION_JSON='{"spring":{"datasource":{"url":"jdbc:h2:mem:salama_access;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE","driver-class-name":"org.h2.Driver","username":"sa","password":""},"jpa":{"hibernate":{"ddl-auto":"create-drop"}}}}' \
mvn spring-boot:run -Dspring-boot.run.useTestClasspath=true
```

The demo initializer seeds the TechSavanna scenario on startup under the local/default profile (`SALAMA_ACCESS_DEMO_ENABLED=true`, but it is disabled in `test` and `prod`). Open `http://localhost:8080/api/health` and expect `{"status":"UP","service":"salama-access-backend"}`. Demo accounts:

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@zetech.demo` | `Demo123!` |
| Responder | `responder@zetech.demo` | `Demo123!` |
| Occupant — wheelchair/mobility/designated assistant | `amina.otieno@zetech.demo` | `Demo123!` |
| Occupant — visual alerts | `brian.kimani@zetech.demo` | `Demo123!` |
| Occupant — audio instructions | `chloe.mwangi@zetech.demo` | `Demo123!` |

The seeded building is **Zetech University – Main Building**. It has only `Ground Floor` (0), `First Floor` (1), and `Third Floor` (3) — there is no second floor. The three occupants are registered on the third floor with illustrative map coordinates, simulated exits/refuge areas, and a building-level assembly point. The guidance seed adds an approved third-floor plan with a navigation graph, an approved `FIRE` procedure, `MANUALLY_REPORTED` occupant locations, and a simulated hazard on a route edge. **No incident is activated at startup**; all of this data is **SIMULATED / UNVERIFIED**.

Swagger UI is available at `http://localhost:8080/swagger-ui.html` and the raw spec at `http://localhost:8080/v3/api-docs`.

### 3. Run the frontend

In a second terminal:

```bash
cd salama-access/frontend
cp .env.example .env.development
npm install
npm run dev
```

The app starts on `http://localhost:5173`. The default `.env.development` uses a relative `/api` base and a same-origin `/ws` STOMP URL, so all browser traffic goes through Vite's proxy to the backend on `http://localhost:8080`. Override `VITE_BACKEND_TARGET` only if the backend listens on another address.

### Share through one Cloudflare Quick Tunnel

Only expose Vite; the backend stays private on localhost. Point the tunnel at port `5173`:

```bash
cd salama-access/frontend
npm run dev
cloudflared tunnel --url http://localhost:5173
```

The browser then calls `https://<name>.trycloudflare.com/api/...` and opens `wss://<name>.trycloudflare.com/ws`; Vite forwards both to `VITE_BACKEND_TARGET` and removes the forwarded browser `Origin` header because those requests are same-origin from the browser's perspective. JWT authentication still applies to every proxied request, so no tunnel-specific backend restart is required.

If you expose the backend directly, or change the proxy to preserve `Origin`, add the exact browser origin to the backend allowlist from the backend directory:

```bash
CORS_ALLOWED_ORIGINS=http://localhost:5173,https://<name>.trycloudflare.com mvn spring-boot:run
```

Do not set `VITE_API_BASE_URL` or `VITE_WS_URL` to `localhost` when tunneling. Spring CORS uses credentials, so `*` is not a valid allowed origin when `Origin` is forwarded. Authentication is a Bearer token stored in browser storage, not a cookie; no cookie `SameSite`/`Secure` change is needed.

### 4. Demo walkthrough — SIMULATED / UNVERIFIED

The demo seeds an approved third-floor plan, graph, `FIRE` procedure, manually reported occupant locations, and a simulated hazard. It does **not** activate an incident at startup and uses **no real sensors**.

1. Sign in as `admin@zetech.demo` (`Demo123!`) and open the building detail page. The approved plan panel shows the labelled third-floor plan and graph. To try the editor yourself, open `/app/admin/buildings/{buildingId}/floor-plans/new/editor`, upload a PDF/PNG/JPG (max 15 MiB), place nodes/edges, verify with `checklistConfirmed: true`, and approve after an approved `FIRE` procedure exists.
2. Activate the simulated fire from the admin UI or with `POST /api/v1/emergencies/simulated-fire` using the building's `buildingId`, the third-floor `floorId`, a title, description, and severity. The response is labelled `SIMULATED` and includes the sensor event and one guidance session per affected occupant.
3. Open a resident dashboard (for example `amina.otieno@zetech.demo`), then follow the guidance link to `/app/emergencies/{incidentId}/guidance/{sessionId}`. The screen shows the outcome and decision rule, `MANUALLY_REPORTED` provenance, numbered text-first steps, warnings, the standard supplement-to-official-procedures notice, audio playback, and an always-available SOS button. Brian and Chloe may receive independent-route guidance when eligible; Amina receives assisted/refuge guidance and an assistance request.
4. Sign in as `responder@zetech.demo` and open `/app/responder/guidance` to inspect session outcomes, rules, location provenance, route versions, and the append-only audit trail alongside the existing assistance queue.
5. Inject a simulated hazard on a route edge with `POST /api/v1/admin/hazards` (or the admin hazard panel), then call `POST /api/v1/guidance/sessions/{id}/recalculate`. The prior route is superseded, not overwritten; the session either gets a new approved route or escalates, showing the approved shelter procedure when applicable. Clearing the hazard does not silently re-guide anyone.
6. Resolve the incident with `PATCH /api/v1/emergencies/{id}/resolve`. Sessions complete and the resolution summary reports digital workflow status only — not verified physical evacuation.

The LLM is never asked to choose an outcome, route, or safety claim at any step.

---

## Verify the build

Backend:

```bash
cd salama-access/backend
mvn test
```

Frontend:

```bash
cd salama-access/frontend
npm run build
```

Health check (with the backend running):

```bash
curl http://localhost:8080/api/health
# {"status":"UP","service":"salama-access-backend"}
```

The backend test suite uses H2 in MySQL compatibility mode, so `mvn test` does not require a running MySQL server.

---

## Configuration

All backend secrets and environment-specific values come from environment variables.

| Variable | Default | Notes |
| --- | --- | --- |
| `DB_URL` | `jdbc:mysql://localhost:3306/salama_access?...` | MySQL JDBC URL |
| `DB_USERNAME` | `salama-access` | Database user |
| `DB_PASSWORD` | `salama-access` | Database password |
| `JPA_DDL_AUTO` | `update` | Use `validate` outside local development |
| `JWT_SECRET` | dev-only placeholder | Must be at least 32 bytes |
| `JWT_EXPIRATION_MS` | `86400000` | Token lifetime in milliseconds |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated allowlist |
| `BOOTSTRAP_ADMIN_EMAIL` | unset | Optional first administrator email |
| `BOOTSTRAP_ADMIN_PASSWORD` | unset | Optional first administrator password (min 8 chars) |
| `BOOTSTRAP_RESPONDER_EMAIL` | unset | Optional first responder email |
| `BOOTSTRAP_RESPONDER_PASSWORD` | unset | Optional first responder password (min 8 chars) |
| `SALAMA_ACCESS_DEMO_ENABLED` | `true` | Seed the labelled TechSavanna scenario (disabled for `test` and `prod`) |
| `SALAMA_ACCESS_DEMO_PASSWORD` | `Demo123!` | Password for the seeded demo accounts |
| `SALAMA_ACCESS_DEMO_ADMIN_EMAIL` | `admin@zetech.demo` | Seeded administrator email |
| `SALAMA_ACCESS_DEMO_RESPONDER_EMAIL` | `responder@zetech.demo` | Seeded responder email |
| `SALAMA_ACCESS_DEMO_FIRST_OCCUPANT_EMAIL` | `amina.otieno@zetech.demo` | Seeded wheelchair/mobility occupant |
| `SALAMA_ACCESS_DEMO_SECOND_OCCUPANT_EMAIL` | `brian.kimani@zetech.demo` | Seeded visual-alerts occupant |
| `SALAMA_ACCESS_DEMO_THIRD_OCCUPANT_EMAIL` | `chloe.mwangi@zetech.demo` | Seeded audio-instructions occupant |
| `SALAMA_ACCESS_FLOOR_PLAN_DIR` | `/tmp/salama-access/floor-plans` | Local storage root for uploaded floor-plan files |
| `SALAMA_ACCESS_FLOOR_PLAN_MAX_BYTES` | `15728640` | Maximum upload size (15 MiB) |
| `SALAMA_ACCESS_FLOOR_PLAN_PDF_RENDER_DPI` | `110` | Hint for PDF preview clients; browser previews vary |
| `SALAMA_ACCESS_GUIDANCE_ENABLED` | `true` | Enable deterministic guidance on activation (disabled in `test` to preserve event counts) |
| `SALAMA_ACCESS_SENSOR_MODE` | `SIMULATED` | Simulation only; the configured adapter rejects `IOT_SENSOR` events |
| `SALAMA_ACCESS_DEMO_GUIDANCE_ENABLED` | `true` | Seed the approved plan/graph/procedure, reported locations, and simulated hazard; no incident at startup |
| `SALAMA_ACCESS_AI_ENABLED` | `false` | Enable the optional external LLM; when false the deterministic fallback is used |
| `SALAMA_ACCESS_AI_API_KEY` | unset | Provider key, read only by the backend; never sent to the browser or status endpoint |
| `SALAMA_ACCESS_AI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible base URL; `/chat/completions` is appended server-side |
| `SALAMA_ACCESS_AI_MODEL` | `gpt-4o-mini` | Model identifier for the optional provider |
| `SALAMA_ACCESS_AI_TIMEOUT_MS` | `3000` | Provider request timeout; failures fall back deterministically |
| `SALAMA_ACCESS_AI_MAX_OUTPUT_TOKENS` | `300` | Output-token ceiling for the model request |
| `SERVER_PORT` | `8080` | API port |
| `VITE_API_BASE_URL` | `/api` | Browser-facing API base; keep relative so requests use the Vite proxy/tunnel |
| `VITE_BACKEND_TARGET` | `http://localhost:8080` | Server-side Vite dev-proxy target; not a browser URL |
| `VITE_WS_URL` | derived from API URL | Optional explicit STOMP URL; omit for same-origin tunneled WebSocket routing |

The `prod` profile sets `ddl-auto: validate`, refuses to start with the development JWT secret, and never seeds demo data.

AI credentials are optional. With `SALAMA_ACCESS_AI_ENABLED=false` (the default), `GET /api/v1/accessible-instructions/status` reports `deterministic-fallback` and all transformations run locally. If an external provider is enabled, its suggestion is accepted only after a server-side safety gate confirms that it preserves the approved concepts and adds no routes, numbers, or safety claims; otherwise the deterministic result is returned. The key is never included in an API response, frontend bundle, log line, or error message.

The evacuation guidance screens introduce no new domain-specific frontend variables; they reuse `VITE_API_BASE_URL`, `VITE_WS_URL`, and the dev-only `VITE_BACKEND_TARGET` proxy setting and render only server-persisted, labelled results.

---

## Domain model

Twenty-one domain entities are modelled with relationships, validation, timestamps, and indexes:

1. `User` — account and role (`INDIVIDUAL`, `ADMIN`, `RESPONDER`)
2. `AccessibilityProfile` — needs, notes, emergency contact, preferred language
3. `Building` — address, coordinates, admin, approved evacuation information
4. `Floor` — building floor with accessible exit count and floor-plan reference
5. `EvacuationPoint` — emergency exit, refuge area, assembly point, accessible exit, or emergency equipment
6. `EmergencyIncident` — type, severity, status, activation source, lifecycle timestamps, timeline parent
7. `AssistanceRequest` — requester, assigned responder, priority, location, requirements, guidance linkage, workflow timestamps
8. `IncidentUpdate` — authored timeline entry
9. `EmergencyDrill` — scheduled exercise and participant target
10. `FloorPlan` — immutable uploaded version with file hash, status, and approved graph hash
11. `NavigationNode` — normalized map marker with accessibility, verification, approval, and hazard state
12. `NavigationEdge` — connection between nodes with distance, capabilities, and approval state
13. `EvacuationProcedure` — approved incident-specific instructions and hashes
14. `BuildingOccupant` — user-to-building link with floor and illustrative coordinates
15. `OccupantLocation` — reported location with explicit provenance (`LIVE`, `MANUALLY_REPORTED`, `LAST_KNOWN`)
16. `SensorEvent` — labelled simulated/human-reported intake with validation status
17. `HazardEvent` — node/edge blockage with explicit simulation label
18. `GuidanceSession` — session outcome, decision rule, hashes, provenance, and active route
19. `GuidanceRoute` — supersedable route version with hash, warnings, and steps
20. `GuidanceStep` — ordered, text-first direction with accessibility flags and warnings
21. `GuidanceDecisionAudit` — append-only decision/recalculation/escalation record

Evacuation point types:

`EMERGENCY_EXIT`, `REFUGE_AREA`, `ASSEMBLY_POINT`, `ACCESSIBLE_EXIT`, `EMERGENCY_EQUIPMENT`

Emergency incident types and statuses:

- Types: `FIRE`, `MEDICAL`, `SECURITY`, `OTHER`
- Statuses: `ACTIVE`, `RESOLVED`, `CANCELLED`

Assistance request statuses:

`PENDING`, `ACKNOWLEDGED`, `ASSISTANCE_IN_PROGRESS`, `ASSISTANCE_CONFIRMED`, `CANCELLED`

Accessibility requirements:

`WHEELCHAIR_ASSISTANCE`, `MOBILITY_ASSISTANCE`, `AUDIO_INSTRUCTIONS`, `VISUAL_ALERTS`, `VIBRATION_ALERTS`, `SIMPLIFIED_INSTRUCTIONS`, `DESIGNATED_ASSISTANCE`

Guidance enums (full tables in [docs/API.md](docs/API.md)):

- Node types: `ROOM`, `CORRIDOR`, `JUNCTION`, `EMERGENCY_EXIT`, `ACCESSIBLE_EXIT`, `REFUGE_AREA`, `ASSEMBLY_POINT`, `STAIRCASE`, `RESTRICTED_AREA`
- Connection types: `CORRIDOR`, `DOORWAY`, `STAIRCASE`, `RAMP`, `REFUGE_CONNECTION`, `LIFT`
- Verification / approval / hazard: `UNVERIFIED`/`VERIFIED`/`REJECTED`; `PENDING`/`APPROVED`/`REVOKED`; `CLEAR`/`UNKNOWN`/`KNOWN_HAZARD`/`BLOCKED`
- Guidance outcomes: `EVACUATE_INDEPENDENTLY`, `EVACUATE_WITH_ASSISTANCE`, `MOVE_TO_DESIGNATED_REFUGE`, `FOLLOW_SHELTER_PROCEDURE`, `HUMAN_RESPONSE_REQUIRED`
- Sensor sources: `SIMULATED_FIRE_ALARM`, `SIMULATED_SENSOR`, `USER_REPORT`, `SECURITY_REPORT` (only simulated or human-reported sources are accepted)

The full ER diagram and relationship explanations are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Security model

- Stateless JWT authentication with a `Bearer` token.
- BCrypt password hashing.
- Role authorities (`ROLE_INDIVIDUAL`, `ROLE_ADMIN`, `ROLE_RESPONDER`).
- Deny-by-default route policy. Public routes: `GET /api/health`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, Swagger, the WebSocket handshake, and `/error`. `/api/v1/auth/me` requires authentication.
- `/api/v1/admin/**` requires `ADMIN`; `/api/v1/responder/**` requires `RESPONDER` or `ADMIN`.
- Building writes require `ADMIN` and ownership of the building; reads require any authenticated user.
- Floor-plan upload, graph editing, verification/approval, procedure approval, sensor intake, simulated fire, and hazard injection require `ADMIN` (with building ownership where applicable).
- Draft graphs are available only to the owning administrator; operational graph reads require the active approved plan and hash. Guidance sessions and audits are readable by the session owner or `ADMIN`/`RESPONDER`; recalculation requires `ADMIN`/`RESPONDER`.
- Uploads are untrusted: extension, MIME type, and magic bytes must agree; files are stored under generated keys and streamed only through authenticated endpoints.
- Emergency activation requires `ADMIN` only; resolution, cancellation, and incident updates require `ADMIN` or `RESPONDER`.
- Assistance requests can be created by any authenticated user for an `ACTIVE` emergency. Pending/detail/acknowledge/status operations for responders require `ADMIN` or `RESPONDER`; an individual can only read their own requests.
- CORS allowlist from `CORS_ALLOWED_ORIGINS`; include the exact tunnel origin when sharing via Cloudflare. Credentials are enabled, so `*` is rejected and no cookie settings are involved.
- Startup checks enforce a 32-byte minimum JWT secret and block the dev secret in production.
- AI transformation accepts only a persisted building ID. Clients cannot submit source instruction text or an API key. The provider key stays server-side, and the capability status endpoint deliberately omits credentials.
- The STOMP `CONNECT` frame carries the JWT in the `Authorization` header. Persisted changes are published only after their transaction commits; subscribers receive events on `/topic/emergencies`.

---

## API surface

Full request/response documentation is in [docs/API.md](docs/API.md). Swagger UI: `/swagger-ui.html`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Liveness probe |
| `POST` | `/api/v1/auth/register` | Public | Register an `INDIVIDUAL` account |
| `POST` | `/api/v1/auth/login` | Public | Authenticate and receive a JWT |
| `GET` | `/api/v1/auth/me` | Authenticated | Current user |
| `GET` | `/api/v1/users/me` | Authenticated | Current user |
| `POST` | `/api/v1/accessibility-profiles` | Authenticated | Create the caller's accessibility profile |
| `GET`/`PUT`/`DELETE` | `/api/v1/accessibility-profiles/me` | Authenticated | Read, update, or delete the caller's profile |
| `GET` | `/api/v1/accessibility-profiles` | `ADMIN` | List all profiles |
| `GET` | `/api/v1/accessibility-profiles/{id}` | `ADMIN` | Read a profile |
| `POST` | `/api/v1/buildings` | `ADMIN` | Create a building |
| `GET` | `/api/v1/buildings` | Authenticated | List buildings |
| `GET` | `/api/v1/buildings/{id}` | Authenticated | Building detail with floors and evacuation points |
| `POST` | `/api/v1/accessible-instructions/buildings/{id}` | Authenticated | Generate labelled accessible formats from the building's approved note only |
| `GET` | `/api/v1/accessible-instructions/status` | Authenticated | Report AI provider/fallback status without exposing credentials |
| `PUT` | `/api/v1/buildings/{id}` | `ADMIN` (owner) | Update a building |
| `POST` | `/api/v1/buildings/{id}/floors` | `ADMIN` (owner) | Add a floor |
| `GET` | `/api/v1/buildings/{id}/floors` | Authenticated | List floors |
| `POST` | `/api/v1/buildings/{id}/evacuation-points` | `ADMIN` (owner) | Add an evacuation point |
| `GET` | `/api/v1/buildings/{id}/evacuation-points` | Authenticated | List evacuation points |
| `PUT`/`DELETE` | `/api/v1/buildings/{id}/evacuation-points/{pointId}` | `ADMIN` (owner) | Update or delete an evacuation point |
| `POST`/`DELETE` | `/api/v1/buildings/{id}/occupants/me` | Authenticated | Register or remove the caller's occupancy link |
| `GET` | `/api/v1/buildings/{id}/occupants` | `ADMIN`, `RESPONDER` | Occupants with accessibility context |
| `GET` | `/api/v1/users/me/buildings` | Authenticated | Buildings linked to the caller |
| `POST` | `/api/v1/emergencies` | `ADMIN` | Activate an emergency |
| `GET` | `/api/v1/emergencies/active` | Authenticated | List active emergencies |
| `GET` | `/api/v1/emergencies` | Authenticated | Incident history, optional `?status=` |
| `GET` | `/api/v1/emergencies/{id}` | Authenticated | Incident detail with timeline |
| `GET` | `/api/v1/emergencies/{id}/summary` | `ADMIN`, `RESPONDER` | Authoritative counts, affected occupants, requests, duration |
| `GET` | `/api/v1/emergencies/{id}/updates` | Authenticated | Incident timeline |
| `PATCH` | `/api/v1/emergencies/{id}/resolve` | `ADMIN`, `RESPONDER` | Resolve an active emergency |
| `PATCH` | `/api/v1/emergencies/{id}/cancel` | `ADMIN`, `RESPONDER` | Cancel an active emergency |
| `POST` | `/api/v1/emergencies/{id}/updates` | `ADMIN`, `RESPONDER` | Record an incident update |
| `POST` | `/api/v1/emergencies/{incidentId}/assistance-requests` | Authenticated | Create an assistance request |
| `GET` | `/api/v1/assistance-requests/me` | Authenticated | The caller's assistance requests |
| `GET` | `/api/v1/assistance-requests/pending` | `ADMIN`, `RESPONDER` | Pending triage queue |
| `GET` | `/api/v1/assistance-requests` | `ADMIN`, `RESPONDER` | All requests, optional `?status=` |
| `GET` | `/api/v1/assistance-requests/{id}` | Owner or privileged | Request detail |
| `PATCH` | `/api/v1/assistance-requests/{id}/acknowledge` | `ADMIN`, `RESPONDER` | Acknowledge and assign |
| `PATCH` | `/api/v1/assistance-requests/{id}/status` | `ADMIN`, `RESPONDER` | Advance the workflow state |
| `PATCH` | `/api/v1/assistance-requests/{id}/notes` | `ADMIN`, `RESPONDER` | Record responder notes |
| `POST` | `/api/v1/admin/floor-plans` | `ADMIN` | Upload PDF/PNG/JPG draft plan (multipart, max 15 MiB) |
| `GET` | `/api/v1/floor-plans/{id}` | Authenticated | Floor-plan metadata |
| `GET` | `/api/v1/floor-plans/{id}/file` | Authenticated | Stream a stored plan file |
| `GET` | `/api/v1/floors/{floorId}/floor-plans` | Authenticated | Plan versions for a floor |
| `POST` | `/api/v1/admin/floor-plans/{id}/nodes` | `ADMIN` | Create a navigation node on a draft plan |
| `PUT`/`DELETE` | `/api/v1/admin/nodes/{id}` | `ADMIN` | Update or remove a navigation node |
| `POST` | `/api/v1/admin/floor-plans/{id}/edges` | `ADMIN` | Connect nodes on a draft plan |
| `PUT`/`DELETE` | `/api/v1/admin/edges/{id}` | `ADMIN` | Update or remove a navigation edge |
| `POST` | `/api/v1/admin/floor-plans/{id}/verify` | `ADMIN` | Record verification checklist and notes |
| `POST` | `/api/v1/admin/floor-plans/{id}/approve` | `ADMIN` | Approve plan version, graph hash, and active status |
| `GET` | `/api/v1/floors/{floorId}/navigation-graph` | Authenticated | Draft graph for owning admin; approved graph otherwise |
| `GET`/`POST`/`PUT` | `/api/v1/admin/buildings/{buildingId}/procedures` | `ADMIN` | List, create, or update procedure versions |
| `POST` | `/api/v1/admin/procedures/{id}/approve` | `ADMIN` | Approve a procedure for guidance |
| `POST` | `/api/v1/emergencies/simulated-fire` | `ADMIN` | Activate a clearly labelled simulated fire |
| `POST` | `/api/v1/sensor-events` | `ADMIN` | Intake a labelled simulated or human-reported event |
| `GET` | `/api/v1/emergencies/{id}/sensor-events` | Authenticated | Correlated sensor events |
| `POST` | `/api/v1/admin/hazards` | `ADMIN` | Inject a simulated node/edge hazard |
| `POST` | `/api/v1/admin/hazards/{id}/clear` | `ADMIN` | Clear a hazard (no automatic reroute) |
| `GET` | `/api/v1/admin/hazards` | `ADMIN` | List hazards for audit |
| `GET` | `/api/v1/guidance/sessions/{id}` | Owner, `ADMIN`, `RESPONDER` | Guidance session with active route |
| `GET` | `/api/v1/emergencies/{id}/guidance-sessions` | Participant or privileged | Sessions for an incident |
| `GET` | `/api/v1/responder/guidance-sessions` | `ADMIN`, `RESPONDER` | Responder guidance queue |
| `POST` | `/api/v1/guidance/sessions/{id}/recalculate` | `ADMIN`, `RESPONDER` | Recalculate after hazard or update |
| `POST` | `/api/v1/guidance/sessions/{id}/sos` | Owner, `ADMIN`, `RESPONDER` | Manual escalation with provenance |
| `GET` | `/api/v1/guidance/sessions/{id}/audit` | Owner, `ADMIN`, `RESPONDER` | Append-only decision history |

WebSocket handshake: `/ws` · STOMP topic: `/topic/emergencies` (JWT required on `CONNECT`). New event types include `FLOOR_PLAN_APPROVED`, `SENSOR_EVENT_VALIDATED`, `GUIDANCE_SESSION_CREATED`, `GUIDANCE_ROUTE_UPDATED`, `GUIDANCE_ESCALATED`, `HAZARD_ACTIVATED`, and `HAZARD_CLEARED`.

---

## Documentation

- [API reference](docs/API.md)
- [Architecture and ER diagram](docs/ARCHITECTURE.md)
- [Phased implementation plan](docs/IMPLEMENTATION_PLAN.md)

### Screenshots

| Screen | Image |
| --- | --- |
| Public landing page | [01-landing.png](docs/screenshots/01-landing.png) |
| Responder command center | [02-responder-command-center.png](docs/screenshots/02-responder-command-center.png) |
| Accessibility settings dialog | [03-accessibility-settings.png](docs/screenshots/03-accessibility-settings.png) |
| Incident detail with AI-assisted formats | [04-incident-accessible-instructions.png](docs/screenshots/04-incident-accessible-instructions.png) |
| Mobile command center | [05-mobile-command-center.png](docs/screenshots/05-mobile-command-center.png) |

---

## Testing

```bash
cd salama-access/backend
mvn test
```

The suite runs on H2 in MySQL compatibility mode with a dedicated `test` profile (`src/test/resources/application-test.yml`), so no MySQL server is needed. It covers registration, login, authorization boundaries, profile CRUD, building/floor/evacuation-point creation, emergency activation with automatic occupant identification and deduplication, the full assistance workflow with notes and timeline, the authoritative summary, AI endpoint authorization and approved-source-only behaviour, and validation/error handling. Unit tests cover `AuthService`, `AssistanceRequestService`, AI safety rules, the deterministic decision engine, safety-filtered routing, plan approval, sensor validation, and the guidance orchestrator.

Last executed result for this increment: **backend `mvn test`: 53 tests, 0 failures, 0 errors**. The frontend production build (`npm run build`) **passed** (TypeScript check plus Vite bundle). Both acceptance scripts passed `node --check`, then ran live against the demo stack.

With the demo stack running (backend on `:8080`, Vite on `:5173`, and headless Chrome with CDP on `:9222`), the live verification scripts exercise the complete demo workflow:

```bash
cd salama-access/frontend
npm run verify:api      # REST + STOMP end-to-end
npm run verify:browser  # CDP browser workflow
```

`verify:api` covers the original activation/deduplication/assistance/AI/WebSocket flow plus approved-plan upload and graph reads, simulated activation, guidance sessions and steps, hazard injection/recalculation, and responder updates: **65/65 checks passed**. `verify:browser` drives the UI through the original workflow plus the floor-plan editor, guidance screen accessibility, provenance badge, SOS, hazard-triggered route change or escalation, and responder guidance dashboard: **50/50 checks passed**. Both create and resolve a new simulated incident per run.

---

## Known limitations

- **Live updates are filtered in the browser, not on the server.** The backend publishes every event to the shared `/topic/emergencies` STOMP topic. The frontend hides events that are not relevant to the signed-in user, but a signed-in user could still receive events meant for other people over the socket. Server-side filtering of subscriptions is planned.
- Routes, locations, and hazards are computed over labelled, administrator-approved demo data. They are **SIMULATED / UNVERIFIED** and are not physically verified.
- No real sensors, ambulances, hospitals, or emergency services are connected.
- No offline capability; the app requires network access.
- No certification or compliance claim is made.

## Status

**Backend, frontend, responsible AI-assisted formats, accessibility settings, deterministic evacuation guidance, and TechSavanna demo workflow implemented and verified. Backend tests, the frontend build, and both live acceptance suites pass.**

Working:

- MySQL/JPA configuration with environment-based secrets, Hibernate `ddl-auto` (development `update`, `prod` `validate`), and automatic `created_at`/`updated_at` timestamps.
- Registration, login, BCrypt hashing, JWT authentication, role-based authorization, and the current-user endpoint.
- Accessibility profile CRUD with validated assistance requirements, contacts, language, and designated-assistant flag.
- Building, floor, and evacuation-point management with ownership checks, approved evacuation information, and floor-plan references.
- Emergency activation, active list, detail/timeline, resolve, cancel, and history.
- Assistance requests with snapshotted requirements, responder assignment, timestamped transitions, and responder updates.
- Occupancy links between individual accounts and buildings, including occupant lists for administrators and responders.
- OpenAPI/Swagger documentation and centralized JSON error responses.
- JUnit 5 + Mockito tests for the main workflows.
- Responsive React frontend with role-aware navigation and protected routes.
- Individual dashboard with a real SOS flow that creates an assistance request, occupancy registration, request history, and approved building instructions.
- Administrator dashboard with building creation/editing, floors, evacuation points, occupant visibility, real charts, emergency activation, and assistance triage.
- Responder command center with active incident cards, authoritative occupant/assistance counts, a status-based response queue, acknowledgement/start/note/confirm/cancel transitions, incident updates, and resolve/cancel actions.
- Real-time STOMP notifications over `/topic/emergencies` published only after persistence commits, with JWT on `CONNECT`, frontend subscription, event deduplication, an accessible notification surface, and polling fallback.
- Seeded TechSavanna demo: activation by building/floor/type/severity/description automatically identifies affected-floor occupants, generates deduplicated individual requests from accessibility profiles, and separates the general emergency notification from individual assistance requests.
- Simulated affected-floor visualization with occupant positions, exits, refuge areas, assembly points, and request markers, explicitly labelled **SIMULATED / NOT FOR NAVIGATION** with no unverified routing.
- Resolution summary with duration and generated/acknowledged/completed/outstanding counts, explicitly caveated as digital status only.
- Building detail with floor tabs, an SVG floor plan that distinguishes exits, refuge areas, assembly points, and equipment, evacuation-point CRUD, incident history, and occupant tables.
- Incident detail with a timeline of persisted changes, assistance requests, SOS for individuals, and building safety context.
- Accessibility support: skip links, visible focus rings, labelled forms and controls, screen-reader table captions and chart alternatives, keyboard-operable dialogs, reduced-motion handling, and mobile/desktop layouts.
- Persisted display settings: text scaling to 175%, high contrast, larger touch targets, reduced motion, and reset — all exercised in the browser acceptance flow.
- Responsible AI-assisted instructions: approved-source-only backend endpoint, labelled generated UI, simplified text, numbered steps, audio-ready script, easy-read/visual/short-line alternatives, read-aloud control, and deterministic fallback when the optional LLM is disabled, unavailable, or rejected by the safety gate.
- Validated PDF/PNG/JPG floor-plan uploads (max 15 MiB), a normalized coordinate space, node/edge editor, verification checklist, explicit approval, and authenticated file streaming.
- Deterministic evacuation guidance: approved-plan-only graphs, safety filtering before Dijkstra routing, a side-effect-free decision engine, structured approved procedures, explicit location provenance, numbered route steps, append-only decision audit, and hazard-triggered recalculation or escalation.
- Labelled simulated fire/sensor intake and simulated hazard injection with admin-only controls, plus new after-commit realtime event types for plan approval, sensor validation, guidance, and hazards.
- Individual guidance screen (outcome, steps, provenance, audio, SOS, safety notice), responder guidance queue, and approved-plan panel built from persisted server data.
- Centralized Axios client, environment-based API URL, auth context, API error normalization, loading/empty/error states, and accessible toast notifications.

Not implemented yet:

- Runtime verification against a live MySQL instance in this environment (no accessible MySQL credentials); the local run and tests use H2. Polling remains as a fallback alongside WebSocket delivery.
- Per-user or per-incident subscription authorization on the STOMP topic; the global topic is authenticated on `CONNECT` but not filtered per subscriber.
- Physically verified routes or real-world safety validation. Routes are deterministic over administrator-approved, labelled demo data; no physical walkthrough or live sensor feed backs them. AI output is blocked from adding routes, new numbers, directions, or safety claims; it is a communication aid, not an evacuation authority.
- Real sensor hardware or IoT intake. Only simulated and human-reported sources are accepted; `IOT_SENSOR` is rejected by the configured adapter.
- AI safety decisions. The LLM never selects an outcome, destination, route, or safety claim.
- A live external LLM call in this environment. The optional provider is implemented behind an OpenAI-compatible endpoint and tested through its safety/fallback contract, but the verified run used `deterministic-fallback`.
- Database migrations (Flyway/Liquibase) and deployment packaging.
- SMS/push notifications and external responder integrations.
- Password reset, email verification, and account management beyond registration.
