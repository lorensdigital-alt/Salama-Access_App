# Salama Access — Technical Handover Report

**Project:** Salama Access – Inclusive Emergency Response Platform
**Event:** TechSavanna Hack 1.0
**Workspace:** `/home/loren/Hack2/salama-access`
**GitHub:** `git@github.com:lorensdigital-alt/Salama-Access_App.git` (main, commit `8423baf`, "Initial commit: Salama Access scaffold")
**Git config:** `lorensdigital-alt` / `lorensdigitaledge@gmail.com`
**Report date:** 2026-11-27

This report is written for another AI assistant to guide project completion. It is inspection-only; no project files were modified during this review.

---

## 1. Project Overview

Salama Access connects people with disabilities, building administrators, and emergency responders so assistance can be requested, triaged, and delivered during an emergency.

It is a full-stack Spring Boot + React application with three roles: INDIVIDUAL (occupants), ADMIN (building administrators), and RESPONDER (emergency responders). Core capabilities: authentication, accessibility profiles, building/floor/evacuation-point management, emergency incidents, assistance-request workflow, approved floor-plan and procedure management, deterministic evacuation guidance, AI-assisted accessible instructions (communication aid only — the LLM never makes evacuation decisions), OpenAPI/Swagger documentation, realtime STOMP notifications, and a seeded TechSavanna demo workflow.

Safety posture: every alarm, sensor event, hazard, floor plan, occupant location, and route is SIMULATED / UNVERIFIED. No real sensors or live detection. The LLM is never asked to choose an outcome, route, or safety claim.

---

## 2. Architecture & Stack

| Layer | Technology |
|-------|------------|
| Backend | Java 25, Spring Boot 3.5.16, Maven |
| API | Spring Web, Spring Data JPA, Spring Security, Bean Validation, WebSocket (STOMP) |
| Database | MySQL 8 (H2 in MySQL compatibility mode for tests) |
| Auth | Stateless JWT (JJWT 0.12.6), BCrypt password hashing |
| Frontend | React 19.2.0, Vite 7.3.8, TypeScript 5.9.3, Tailwind CSS 4.1.17 |
| Frontend libraries | React Router, Axios, `@stomp/stompjs` 7.5.0, Lucide React, Recharts, Leaflet |
| API docs | SpringDoc OpenAPI 2.8.9 (Swagger UI at `/swagger-ui.html`, spec at `/v3/api-docs`) |

Backend packages (`com.salamaaccess.backend`):
- `config/` — Security, CORS, JPA auditing, WebSocket, bootstrap/demo seeding, properties
- `controller/` — REST controllers
- `dto/` — request/response records
- `entity/` — JPA entities (21 domain entities)
- `enums/` — domain enumerations
- `exception/` — centralized exception handling
- `repository/` — Spring Data repositories (21)
- `security/` — JWT filter, user details, REST auth handlers
- `service/` — transactional services (feature phases): evacuation, navigation, sensor, storage
- `websocket/` — after-commit event bridge and STOMP publisher

Frontend (`frontend/src`):
- `assets/`, `components/` (UI primitives + domain components), `contexts/`, `hooks/`, `layouts/`, `pages/`, `services/`, `types/`, `utils/`

---

## 3. Domain Model (21 entities)

1. `User` — account + role (`INDIVIDUAL`, `ADMIN`, `RESPONDER`)
2. `AccessibilityProfile` — needs, notes, emergency contact, preferred language
3. `Building` — address, coordinates, admin, approved evacuation information
4. `Floor` — building floor with accessible exit count and floor-plan reference
5. `EvacuationPoint` — EMERGENCY_EXIT / REFUGE_AREA / ASSEMBLY_POINT / ACCESSIBLE_EXIT / EMERGENCY_EQUIPMENT
6. `EmergencyIncident` — FIRE/MEDICAL/SECURITY/OTHER; ACTIVE/RESOLVED/CANCELLED
7. `AssistanceRequest` — PENDING/ACKNOWLEDGED/ASSISTANCE_IN_PROGRESS/ASSISTANCE_CONFIRMED/CANCELLED
8. `IncidentUpdate` — authored timeline entry
9. `EmergencyDrill` — scheduled exercise and participant target
10. `FloorPlan` — immutable uploaded version with file hash, status, approved graph hash
11. `NavigationNode` — normalized map marker (ROOM/CORRIDOR/JUNCTION/EMERGENCY_EXIT/ACCESSIBLE_EXIT/REFUGE_AREA/ASSEMBLY_POINT/STAIRCASE/RESTRICTED_AREA)
12. `NavigationEdge` — connection (CORRIDOR/DOORWAY/STAIRCASE/RAMP/REFUGE_CONNECTION/LIFT)
13. `EvacuationProcedure` — approved incident-specific instructions and hashes
14. `BuildingOccupant` — user-to-building link with floor and illustrative coordinates
15. `OccupantLocation` — reported location with provenance (LIVE/MANUALLY_REPORTED/LAST_KNOWN)
16. `SensorEvent` — labelled simulated/human-reported intake with validation status
17. `HazardEvent` — node/edge blockage with explicit simulation label
18. `GuidanceSession` — session outcome, decision rule, hashes, provenance, active route
19. `GuidanceRoute` — supersedable route version with hash, warnings, steps
20. `GuidanceStep` — ordered, text-first direction with accessibility flags and warnings
21. `GuidanceDecisionAudit` — append-only decision/recalculation/escalation record

Guidance outcomes: EVACUATE_INDEPENDENTLY, EVACUATE_WITH_ASSISTANCE, MOVE_TO_DESIGNATED_REFUGE, FOLLOW_SHELTER_PROCEDURE, HUMAN_RESPONSE_REQUIRED.
Sensor sources (only accepted): SIMULATED_FIRE_ALARM, SIMULATED_SENSOR, USER_REPORT, SECURITY_REPORT. `IOT_SENSOR` is rejected.

All entities carry `created_at`/`updated_at` auditing via `BaseEntity` + `JpaConfig`.

---

## 4. Backend — Key Source Files

| File | Purpose |
|------|---------|
| `Salama AccessApplication.java` | Main Spring Boot application class |
| `config/SecurityConfig.java` | Filter chain, CORS, deny-by-default authorization |
| `config/JwtProperties.java`, `config/CorsProperties.java`, etc. | `@ConfigurationProperties` beans |
| `config/BootstrapUserInitializer.java` | Idempotent bootstrap admin/responder accounts |
| `config/DemoDataInitializer.java` | Seeds TechSavanna scenario (disabled in test/prod) |
| `config/WebSocketConfig.java` | STOMP `/ws` endpoint config |
| `config/StartupSecurityChecks.java` | 32-byte JWT secret enforcement, dev-secret blocked in prod |
| `config/OpenApiConfig.java` | OpenAPI/Swagger bean customization |
| `controller/AuthController.java` | register/login/me endpoints |
| `controller/EmergencyController.java` | activate/resolve/cancel/summary/incident updates |
| `controller/AssistanceRequestController.java` | assistance workflow |
| `controller/GuidanceController.java` | guidance sessions, recalculation, SOS, audit |
| `controller/BuildingController.java` | buildings, floors, evacuation points, occupants |
| `controller/FloorPlanController.java` | upload, node/edge editor, verify, approve, graph reads |
| `controller/ProcedureController.java` | procedure versions, approval |
| `controller/SensorEventController.java` | simulated/human sensor intake |
| `controller/HazardController...` | hazard injection/clear/list (admin) |
| `controller/AccessibleInstructionsController.java` | AI-assisted formats (approved-source only) |
| `controller/AccessibilityProfileController.java` | profile CRUD |
| `controller/NavigationController.java` | navigation graph reads |
| `controller/HealthController.java` | `/api/health` |
| `security/JwtService.java` | JWT generation/validation |
| `security/JwtAuthenticationFilter.java` | JWT filter |
| `security/GlobalExceptionHandler.java` | centralized JSON error responses |
| `service/EmergencyService.java` | incident lifecycle + activation |
| `service/AssistanceRequestService.java` | assistance workflow |
| `service/GuidanceOrchestrator.java` | guidance session orchestration |
| `service/evacuation/EvacuationDecisionEngine.java` | deterministic decision engine (5 outcomes) |
| `service/navigation/EvacuationRoutingService.java` | Dijkstra routing with safety filtering |
| `service/navigation/NavigationGraphService.java` | graph loader |
| `service/AiInstructionService.java` | AI + deterministic accessible instructions |
| `service/LlmInstructionClient.java` | OpenAI-compatible HTTP client |
| `service/AiOutputValidator.java` | safety gate |
| `service/DeterministicInstructionTransformer.java` | deterministic fallback transformer |
| `service/EvacuationProcedureService.java` | procedure management |
| `service/FloorPlanService.java` | floor-plan CRUD |
| `service/HazardEventService.java` | hazard management |
| `service/SensorEventService.java` | sensor event validation |
| `service/sensor/SimulatedSensorEventAdapter.java` | simulated adapter (rejects IOT_SENSOR) |
| `service/storage/FloorPlanStorageService.java` | validated file storage |
| `websocket/RealtimeEventService.java` / `RealtimeWebSocketBridge.java` | after-commit event publishing |

DTOs: 20+ request and response records under `dto/request/` and `dto/response/`.
Repositories: 21 Spring Data JPA repositories under `repository/`.
Exceptions: `GlobalExceptionHandler`, `ResourceNotFoundException`, `ConflictException`, `FileValidationException`, `FileTooLargeException`.

---

## 5. Frontend — Key Source Files

| File | Purpose |
|------|---------|
| `App.tsx` | App root with routing |
| `main.tsx` | Vite entry |
| `vite.config.ts` | Vite config with `/api` and `/ws` proxy to localhost:8080 |
| `services/api.ts` | Central Axios client + auth interceptors |
| `services/salama-access.ts`, `services/guidance.ts`, `services/floorPlans.ts`, `services/procedures.ts`, `services/hazards.ts`, `services/sensorEvents.ts`, `services/navigation.ts` | Typed API services |
| `contexts/AuthContext.tsx` | Auth state + token storage |
| `contexts/RealtimeContext.tsx` | STOMP connection + `/topic/emergencies` subscription |
| `contexts/AccessibilitySettingsContext.tsx` | Persisted accessibility settings |
| `contexts/ToastContext.tsx` | Accessible toast notifications |
| `hooks/useHealth.ts`, `hooks/usePolling.ts` | Health check + polling fallback |
| `types/domain.ts` | Backend-aligned domain types |
| `pages/LandingPage.tsx`, `LoginPage.tsx`, `RegisterPage.tsx` | Public pages |
| `pages/IndividualDashboard.tsx` | Individual dashboard (SOS, occupancy, history) |
| `pages/AdminDashboard.tsx` | Admin dashboard (buildings, incidents, triage) |
| `pages/ResponderDashboard.tsx` | Responder command center |
| `pages/ResponderGuidancePage.tsx` | Responder guidance queue |
| `pages/BuildingDetailPage.tsx`, `pages/BuildingsPage.tsx` | Building directory + detail |
| `pages/EmergencyDetailPage.tsx` | Incident detail, timeline, assistance requests |
| `pages/GuidancePage.tsx` | Individual guidance screen |
| `pages/FloorPlanEditorPage.tsx` | Floor-plan editor |
| `pages/ProfilePage.tsx` | Accessibility profile CRUD |
| `pages/MapPage.tsx` | Operations map (Leaflet) |
| `components/domain/GuidanceRouteSteps.tsx`, `ApprovedFloorPlanPanel.tsx`, `FloorPlanCanvas.tsx`, `FloorPlanEditor.tsx`, `HazardControlPanel.tsx`, `SosDialog.tsx`, `RealtimeNotifications.tsx`, `AccessibleInstructions.tsx`, `AccessibilitySettingsButton.tsx` | Domain components |
| `layouts/AppLayout.tsx`, `PublicLayout.tsx`, `ProtectedRoute.tsx` | Layouts + route guards |
| `acceptance.mjs` | Live acceptance test (65 checks) |

Frontend routes (from README): `/`, `/login`, `/register`, `/app/individual`, `/app/admin`, `/app/responder`, `/app/buildings`, `/app/buildings/:id`, `/app/admin/buildings/:buildingId/floor-plans/:planId/editor`, `/app/emergencies/:id`, `/app/emergencies/:incidentId/guidance/:sessionId`, `/app/responder/guidance`, `/app/map`, `/app/profile`. Three routes also available as top-level aliases without `/app`.

---

## 6. Authentication & Authorization

- Stateless JWT authentication with `Bearer` token.
- BCrypt password hashing (`PasswordEncoder` bean).
- Role authorities: `ROLE_INDIVIDUAL`, `ROLE_ADMIN`, `ROLE_RESPONDER`.
- Deny-by-default route policy. Public routes: `GET /api/health`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, Swagger, WebSocket handshake (`/ws/**`), `/error`. `/api/v1/auth/me` requires authentication.
- `/api/v1/admin/**` requires ADMIN; `/api/v1/responder/**` requires RESPONDER or ADMIN.
- Building writes require ADMIN and ownership; reads require any authenticated user.
- Floor-plan upload, graph editing, verification/approval, procedure approval, sensor intake, simulated fire, hazard injection require ADMIN (with building ownership where applicable).
- Draft graphs only to owning admin; operational graph reads require active approved plan and hash.
- Guidance sessions/audits readable by session owner or ADMIN/RESPONDER; recalculation requires ADMIN/RESPONDER.
- Emergency activation/resolution/cancellation/incident updates require ADMIN or RESPONDER.
- Assistance requests creatable by any authenticated user for ACTIVE emergency. Responder queue/acknowledge/status/notes require ADMIN/RESPONDER; individual reads only own requests.
- CORS allowlist from `CORS_ALLOWED_ORIGINS`; credentials enabled so `*` rejected.
- Startup checks enforce 32-byte minimum JWT secret and block dev secret in prod.
- STOMP `CONNECT` carries JWT in `Authorization` header. Events published only after transaction commits; subscribers on `/topic/emergencies`.

---

## 7. API Surface

Key endpoints (full list in `docs/API.md` and README):

Auth:
- `POST /api/v1/auth/register` (public) — INDIVIDUAL only
- `POST /api/v1/auth/login` (public)
- `GET /api/v1/auth/me` (authenticated)

Buildings/floors/evacuation points:
- `POST/GET /api/v1/buildings`, `GET /api/v1/buildings/{id}`, `PUT /api/v1/buildings/{id}`
- `POST/GET /api/v1/buildings/{id}/floors`, `POST/GET /api/v1/buildings/{id}/evacuation-points`, `PUT/DELETE .../{pointId}`
- `POST/DELETE /api/v1/buildings/{id}/occupants/me`, `GET /api/v1/buildings/{id}/occupants` (ADMIN/RESPONDER)

Emergencies:
- `POST /api/v1/emergencies` (ADMIN/RESPONDER), `GET /api/v1/emergencies/active`, `GET /api/v1/emergencies`, `GET /api/v1/emergencies/{id}`, `GET /api/v1/emergencies/{id}/summary` (ADMIN/RESPONDER), `PATCH /api/v1/emergencies/{id}/resolve`, `PATCH .../cancel`, `POST .../updates`
- `POST /api/v1/emergencies/simulated-fire` (ADMIN)
- `GET /api/v1/emergencies/{id}/sensor-events`, `POST /api/v1/sensor-events` (ADMIN)

Assistance:
- `POST /api/v1/emergencies/{id}/assistance-requests` (authenticated)
- `GET /api/v1/assistance-requests/me` (authenticated), `GET /api/v1/assistance-requests/pending` (ADMIN/RESPONDER), `GET /api/v1/assistance-requests` (ADMIN/RESPONDER)
- `PATCH .../{id}/acknowledge`, `/status`, `/notes` (ADMIN/RESPONDER)

Floor plans:
- `POST /api/v1/admin/floor-plans` (ADMIN, multipart max 15 MiB)
- `GET /api/v1/floor-plans/{id}`, `/file`, `GET /api/v1/floors/{floorId}/floor-plans`
- `POST/DELETE .../nodes`, `POST/DELETE .../edges`, `POST .../verify`, `POST .../approve` (ADMIN)
- `GET /api/v1/floors/{floorId}/navigation-graph` (authenticated)

Procedures:
- `GET/POST/PUT /api/v1/admin/buildings/{buildingId}/procedures` (ADMIN)
- `POST /api/v1/admin/procedures/{id}/approve` (ADMIN)

Guidance:
- `GET /api/v1/guidance/sessions/{id}` (owner/ADMIN/RESPONDER)
- `GET /api/v1/emergencies/{id}/guidance-sessions`, `GET /api/v1/responder/guidance-sessions` (ADMIN/RESPONDER)
- `POST /api/v1/guidance/sessions/{id}/recalculate` (ADMIN/RESPONDER)
- `POST /api/v1/guidance/sessions/{id}/sos` (owner/ADMIN/RESPONDER)
- `GET /api/v1/guidance/sessions/{id}/audit` (owner/ADMIN/RESPONDER)

Hazards:
- `POST /api/v1/admin/hazards`, `POST /api/v1/admin/hazards/{id}/clear`, `GET /api/v1/admin/hazards` (ADMIN)

Accessible instructions:
- `POST /api/v1/accessible-instructions/buildings/{id}` (authenticated) — approved-source only
- `GET /api/v1/accessible-instructions/status` (authenticated) — no credentials exposed

WebSocket: handshake `/ws`, STOMP topic `/topic/emergencies` (JWT required on CONNECT). Event types: FLOOR_PLAN_APPROVED, SENSOR_EVENT_VALIDATED, GUIDANCE_SESSION_CREATED, GUIDANCE_ROUTE_UPDATED, GUIDANCE_ESCALATED, HAZARD_ACTIVATED, HAZARD_CLEARED, INCIDENT_ACTIVATED, INCIDENT_RESOLVED, ASSISTANCE_REQUEST_CREATED, ASSISTANCE_STATUS_CHANGED, ASSISTANCE_NOTES_ADDED.

---

## 8. Database & Configuration

Backend `.env` (gitignored, contains local DB creds):
- `DB_URL=jdbc:mysql://localhost:3307/salama_access?...`, `DB_USERNAME=salama-access`, `DB_PASSWORD=salama-access`
- `JPA_DDL_AUTO=update` (dev), `prod` uses `validate`
- `JWT_SECRET` (dev placeholder, must be ≥32 bytes), `JWT_EXPIRATION_MS=86400000`
- `CORS_ALLOWED_ORIGINS=http://localhost:5173`
- Bootstrap: `BOOTSTRAP_ADMIN_EMAIL/PASSWORD`, `BOOTSTRAP_RESPONDER_EMAIL/PASSWORD`
- Demo: `SALAMA_ACCESS_DEMO_ENABLED=true`, `SALAMA_ACCESS_DEMO_PASSWORD=Demo123!`, seeded emails (admin@zetech.demo, responder@zetech.demo, amina/brian/chloe@zetech.demo)
- `SALAMA_ACCESS_DEMO_GUIDANCE_ENABLED=true`, `SALAMA_ACCESS_GUIDANCE_ENABLED=true`, `SALAMA_ACCESS_SENSOR_MODE=SIMULATED`
- AI: `SALAMA_ACCESS_AI_ENABLED=false` (default, deterministic fallback), `SALAMA_ACCESS_AI_API_KEY=`, `SALAMA_ACCESS_AI_BASE_URL`, `SALAMA_ACCESS_AI_MODEL=gpt-4o-mini`, `SALAMA_ACCESS_AI_TIMEOUT_MS=3000`, `SALAMA_ACCESS_AI_MAX_OUTPUT_TOKENS=300`
- Storage: `SALAMA_ACCESS_FLOOR_PLAN_DIR=/tmp/salama-access/floor-plans`, `SALAMA_ACCESS_FLOOR_PLAN_MAX_BYTES=15728640` (15 MiB), `SALAMA_ACCESS_FLOOR_PLAN_PDF_RENDER_DPI=110`
- `SERVER_PORT=8080`

`application.yml` imports `.env` properties: `spring.config.import: optional:file:.env[.properties],optional:file:backend/.env[.properties]`.

Frontend `.env.development` / `.env.example`: `VITE_API_BASE_URL=/api`, `VITE_BACKEND_TARGET=http://localhost:8080`, `VITE_WS_URL` derived.

Test database: H2 in MySQL compatibility mode (`src/test/resources/application-test.yml`), so `mvn test` needs no MySQL server.

Demo seeded building: Zetech University – Main Building, floors 0/1/3 (no floor 2), 8 evacuation points, 3 registered third-floor occupants (Amina wheelchair/mobility, Brian visual alerts, Chloe audio instructions), approved third-floor plan + graph + FIRE procedure, MANUALLY_REPORTED locations, simulated hazard on a route edge. No incident active at startup.

Demo accounts: admin@zetech.demo / responder@zetech.demo / amina.otieno@zetech.demo / brian.kimani@zetech.demo / chloe.mwangi@zetech.demo, all password `Demo123!`.

---

## 9. WebSocket / Realtime

- STOMP over `/ws`, JWT on `CONNECT` header.
- Topic `/topic/emergencies` — authenticated on CONNECT, not filtered per subscriber (known limitation).
- After-commit event bridge: persisted changes published only after transaction commits via `RealtimeNotificationPublisher` + `RealtimeWebSocketBridge`.
- Frontend subscribes via `RealtimeContext`, event deduplication, accessible notification surface, polling fallback via `usePolling`.
- New event types include plan approval, sensor validation, guidance, hazards, incident lifecycle, assistance status/notes.

---

## 10. AI-Assisted Accessible Instructions

Endpoint: `POST /api/v1/accessible-instructions/buildings/{id}` (authenticated).
- Backend reads `Building.evacuationInformation` only. Clients cannot submit source text or API key.
- Optionally asks an OpenAI-compatible `/chat/completions` provider (`java.net.http.HttpClient`, no LLM SDK).
- Server-side safety gate validates suggestion preserves approved concepts, adds no routes/numbers/safety claims; otherwise deterministic fallback.
- `AiOutputValidator` enforces rules; `DeterministicInstructionTransformer` produces simplified text, numbered steps, audio-ready script, easy-read/visual/short-line alternatives.
- `AiStatusResponse` reports provider without credentials (`deterministic-fallback` when disabled).
- `SALAMA_ACCESS_AI_ENABLED=false` default → all local, deterministic.
- Key never in API response, frontend bundle, log, or error message.
- LLM is a communication aid only — never selects outcome, destination, route, or safety claim.

---

## 11. Deterministic Evacuation Guidance

- Approved-plan-only graphs (FloorPlan status APPROVED + graph hash).
- Safety filtering before Dijkstra routing (`EvacuationRoutingService` filters unsafe/inaccessible candidates).
- Side-effect-free decision engine (`EvacuationDecisionEngine`) — 5 outcomes based on approved plan + procedure + location provenance.
- Location provenance: MANUALLY_REPORTED in demo (OccupantLocation).
- Structured approved procedures (`EvacuationProcedure`) with assisted/refuge/shelter/prohibited actions.
- Numbered route steps (`GuidanceStep`), active route (`GuidanceRoute`), supersedable versions.
- Append-only audit trail (`GuidanceDecisionAudit`) — decision/recalculation/escalation records.
- Explicit location provenance, outcome, decision rule, safety notice on each session.
- Hazard injection triggers authorized recalculation or escalation — prior route superseded, not overwritten; clearing a hazard does not silently reroute.
- SOS escalation with explicit provenance.

---

## 12. Demo Workflow & Seeded Data (TechSavanna Hack 1.0)

Labelled SIMULATED / UNVERIFIED. No real sensors.

1. Sign in as admin@zetech.demo, open building detail, view approved third-floor plan + graph.
2. Activate simulated fire: `POST /api/v1/emergencies/simulated-fire` (buildingId, floorId, title, description, FIRE, CRITICAL). Response labelled SIMULATED, includes sensor event + one guidance session per affected occupant.
3. Activation auto-identifies affected-floor occupants, deduplicates individual assistance requests from accessibility profiles (wheelchair=IMMEDIATE, visual/audio=URGENT), generates 3 guidance sessions.
4. Occupant opens guidance link: outcome, decision rule, MANUALLY_REPORTED provenance, numbered text-first steps, warnings, safety notice, audio playback, SOS button.
5. Responder opens `/app/responder/guidance`: session outcomes, rules, provenance, route versions, audit trail + assistance queue.
6. Inject hazard on route edge (`POST /api/v1/admin/hazards`), call recalculation → new approved route or escalation with shelter procedure.
7. Resolve incident (`PATCH .../resolve`). Sessions complete; resolution summary reports digital workflow status only — not verified physical evacuation.

---

## 13. Testing Strategy & Results

Backend tests (`src/test/java/com/salama-access/backend/`):
- `Salama AccessApiIntegrationTest.java` — full REST integration
- `GuidanceIntegrationTest.java` — guidance flow integration
- `PlatformArchitectureTest.java` — architecture constraints
- `AuthServiceTest.java`, `AssistanceRequestServiceTest.java`, `AiInstructionSafetyTest.java`, `EvacuationDecisionEngineTest.java`, `FloorPlanApprovalServiceTest.java`, `GuidanceOrchestratorTest.java`, `EvacuationRoutingServiceTest.java`, `SensorEventServiceTest.java`

Coverage: registration, login, authorization boundaries, profile CRUD, building/floor/evacuation-point creation, emergency activation with auto occupant identification + deduplication, full assistance workflow with notes/timeline, authoritative summary, AI endpoint authorization + approved-source-only behaviour, validation/error handling. Unit tests: AuthService, AssistanceRequestService, AI safety rules, decision engine, safety-filtered routing, plan approval, sensor validation, guidance orchestrator.

**Verification results (current state, all executed):**
- `mvn test`: **53 tests, 0 failures, 0 errors, BUILD SUCCESS**
- `npm run build` (tsc --noEmit + vite build): **clean, no errors**
- `node acceptance.mjs` (live, against running demo stack): **65/65 checks passed**

All 3 roles (INDIVIDUAL/RESPONDER/ADMIN) tested with 403/401 denial and 200/201 allow.

Servers were running during verification (backend :8080, frontend :5174). Both are currently left running.

---

## 14. Deployment & Operations

Quick start:
1. Create MySQL database `salama_access`, user `salama-access`/`salama-access` on port 3307 (or use H2 test mode).
2. `cd backend && cp .env.example .env`, edit credentials, `set -a; source .env; set +a; mvn spring-boot:run` (API on :8080).
3. Optional bootstrap: set `BOOTSTRAP_ADMIN_*` / `BOOTSTRAP_RESPONDER_*` before first start.
4. `cd frontend && cp .env.example .env.development && npm install && npm run dev` (app on :5174 by default).
5. Health: `curl http://localhost:8080/api/health` → `{"status":"UP","service":"salama-access-backend"}`.
6. Swagger UI: `http://localhost:8080/swagger-ui.html`.

Cloudflare tunnel: expose Vite on :5174 only; backend stays private. Add tunnel origin to `CORS_ALLOWED_ORIGINS` if backend exposed directly.

H2 fallback (no MySQL): `SPRING_APPLICATION_JSON='{"spring":{"datasource":{"url":"jdbc:h2:mem:salama_access;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE","driver-class-name":"org.h2.Driver","username":"sa","password":""},"jpa":{"hibernate":{"ddl-auto":"create-drop"}}}}' mvn spring-boot:run -Dspring-boot.run.useTestClasspath=true`

Prod profile: `ddl-auto: validate`, refuses dev JWT secret, never seeds demo data.

Not yet done: database migrations (Flyway/Liquibase), deployment packaging, SMS/push, password reset, email verification.

---

## 15. Known Limitations & Not Yet Implemented

- No live MySQL credentials accessible in this environment; local run/tests use H2 (production config uses MySQL on :3307).
- STOMP topic is authenticated on CONNECT but not filtered per subscriber (no per-user/per-incident subscription authorization).
- Routes are deterministic over administrator-approved, labelled demo data — no physically verified routes, no physical walkthrough, no live sensor feed.
- No real sensor hardware or IoT intake; only simulated and human-reported sources accepted (`IOT_SENSOR` rejected).
- LLM never makes evacuation decisions; optional provider untested live in this environment (verified run used `deterministic-fallback`).
- No database migrations (Flyway/Liquibase), no deployment packaging.
- No SMS/push notifications, no external responder integrations.
- No password reset, email verification, or account management beyond registration.
- Frontend build has chunks >500 kB (warning only, not an error); consider code-splitting for production.
- Polling remains as fallback alongside WebSocket delivery.

---

## Verification Summary

All checks executed and passed against the current committed state:

| Check | Result |
|-------|--------|
| Backend `mvn test` | 53/53 pass, 0 failures |
| Frontend `npm run build` | Clean (tsc + vite) |
| Live `acceptance.mjs` | 65/65 pass |
| Role-based auth (403/401 vs 200/201) | Verified for all 3 roles |
| Servers running | Backend :8080, Frontend :5174 (left running) |

No project files were modified during this review. The repository is on `main` at commit `8423baf` with `MANUAL.txt` as the only untracked file (ready to commit).
