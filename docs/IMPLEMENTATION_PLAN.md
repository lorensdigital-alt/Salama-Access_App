# Salama Access Implementation Plan

This plan keeps the hackathon scope honest. Each phase ends with a demoable outcome and a verification step. Do not start a phase until the previous exit criteria pass.

---

## Phase 0 — Architecture and build verification (complete)

**Goal:** Establish the monorepo, domain model, security scaffold, and build pipeline.

Delivered:

- Spring Boot 3.5 backend on Java 17 with Web, JPA, Security, Validation, WebSocket, MySQL, and JWT dependencies.
- All nine domain entities, their enums, relationships, constraints, timestamps, indexes, and repositories.
- DTO records for every domain entity; entities are not exposed by controllers.
- Stateless JWT security scaffold with role authorities, BCrypt, CORS allowlist, and startup secret checks.
- Centralized exception handling with one JSON error shape.
- STOMP broker and `RealtimeNotificationPublisher` scaffold.
- React + Vite + TypeScript + Tailwind frontend with routing, Axios client, auth context, health check, Leaflet map shell, and Recharts chart shell.
- Architecture documentation, ER diagram, and setup README.

Exit criteria:

- `mvn test` passes.
- `npm run build` passes.
- `/api/health` is public; protected routes reject missing or invalid tokens.
- The domain graph persists on H2 in tests.

---

## Phase 1 — Authentication and accessibility profiles (complete)

**Goal:** A user can register, sign in, and maintain an accessibility profile.

**Status:** complete. Privileged accounts are provisioned by bootstrap/demo configuration rather than by an admin API, and profile endpoints live under `/api/v1/accessibility-profiles`.

Backend:

- `POST /api/v1/auth/register` (individual self-registration; admin/responder accounts created by an admin).
- `POST /api/v1/auth/login` returning a JWT and `UserResponse`.
- `GET /api/v1/users/me` and `PATCH /api/v1/users/me`.
- `GET` and `PUT /api/v1/users/me/accessibility-profile`.
- `AuthService`, `UserService`, `AccessibilityProfileService`.
- Request DTOs with Bean Validation; map errors through `GlobalExceptionHandler`.
- Ownership checks with `@PreAuthorize` or service-level guards.

Frontend:

- Sign-in and registration pages.
- Auth context that stores the token, decodes the role, and redirects by role.
- Axios response interceptor that clears the session on `401`.
- Accessibility profile form with requirement checkboxes and clear labels.
- Route guards for authenticated areas.

Exit criteria:

- A new individual can register, sign in, reload the page, and still be authenticated.
- An individual cannot read or edit another user's profile.
- Invalid credentials return `401`; duplicate email returns `409`.

---

## Phase 2 — Buildings, floors, and evacuation points (complete)

**Goal:** Admins can model a building and its accessible evacuation assets.

**Status:** complete, without pagination/city filtering. The approved floor-plan graph was added in Phase 9.

Backend:

- Admin CRUD for `/api/v1/buildings`.
- Nested CRUD for `/api/v1/buildings/{id}/floors`.
- Nested CRUD for `/api/v1/buildings/{id}/evacuation-points`.
- Read-only discovery endpoints for individuals and responders.
- Pagination and city/name filtering.
- Ownership rule: an admin may only modify buildings they administer unless they are a platform admin.

Frontend:

- Admin building list, create/edit form, and floor editor.
- Evacuation point editor with type, capacity, and wheelchair-accessibility fields.
- Map page that loads real buildings and evacuation points from the API.
- Empty, loading, and error states.

Exit criteria:

- An admin can create a building with floors and evacuation points in one flow.
- Duplicate floor numbers are rejected with `409`.
- Individuals can view buildings and points but cannot modify them.

---

## Phase 3 — Incident lifecycle and timeline (complete)

**Goal:** Report an incident, track its status, and publish a timeline.

**Status:** complete under `/api/v1/emergencies` (not the original `/api/v1/incidents` draft path), with `ACTIVE`/`RESOLVED`/`CANCELLED` as the implemented statuses. Optimistic locking is retained.

Backend:

- `POST /api/v1/incidents` (individual, admin, responder).
- `GET /api/v1/incidents` with status/building/severity filters and pagination.
- `GET /api/v1/incidents/{id}` including timeline.
- `PATCH /api/v1/incidents/{id}/status` (admin/responder).
- `POST /api/v1/incidents/{id}/updates` (admin/responder).
- Status transition rules (`REPORTED → ACTIVE → CONTAINED → RESOLVED`, cancellation rules).
- Optimistic-lock handling that maps `ObjectOptimisticLockingFailureException` to `409`.

Frontend:

- Incident report form.
- Incident list with severity/status badges.
- Incident detail page with timeline and status controls for responders.
- Role-aware action visibility.

Exit criteria:

- An individual can report an incident and see it in the list.
- A responder can move it through valid statuses and add updates.
- Invalid transitions return `409` with a clear message.
- Two concurrent responder updates cannot silently overwrite each other.

---

## Phase 4 — Assistance request workflow (complete)

**Goal:** A person can request help and a responder can claim and resolve it.

**Status:** complete: acknowledgement assigns the responder, and guidance/escalation sources were added in Phase 9. There is no separate `/assign` endpoint; advanced filters and workload queries remain deferred.

Backend:

- `POST /api/v1/incidents/{id}/assistance-requests`.
- `GET /api/v1/assistance-requests` with status, priority, building, and assignment filters.
- `PATCH /api/v1/assistance-requests/{id}/claim` (responder).
- `PATCH /api/v1/assistance-requests/{id}/status`.
- `PATCH /api/v1/assistance-requests/{id}/assign`.
- Snapshot accessibility requirements at creation time.
- Priority guidance based on requirements and incident severity.
- Responder workload queries.

Frontend:

- "Request assistance" flow with location note, floor, evacuation point, and requirements.
- Responder triage board grouped by priority and status.
- Claim and status controls with optimistic UI rollback on failure.
- Individual view of their own requests and status history.

Exit criteria:

- An individual can raise a request tied to an incident.
- A responder can claim it; it disappears from the unassigned queue.
- Only the assigned responder or an admin can resolve it.
- Requirements are preserved even if the requester later edits their profile.

---

## Phase 5 — Real-time notifications (complete; per-subscriber authorization deferred)

**Goal:** Status changes reach the right clients without polling.

**Status (TechSavanna demo):** commit-safe event publishing, JWT on STOMP `CONNECT`, a shared frontend subscription to `/topic/emergencies`, accessible live-region notifications, and polling fallback are implemented and re-verified in both live acceptance suites. Per-subscriber subscription authorization and personal-queue delivery remain deferred.

Backend:

- STOMP `ChannelInterceptor` that authenticates `CONNECT` frames and authorizes subscriptions.
- Publish incident updates to `/topic/incidents/{id}` and `/topic/buildings/{id}/incidents`.
- Publish personal assistance changes to `/queue/notifications`.
- Keep publication after transaction commit (`@TransactionalEventListener` or `TransactionSynchronization`).

Frontend:

- STOMP client with reconnect/backoff and a single shared connection.
- Subscription hooks for incident detail, building feed, and personal notifications.
- Accessible live-region announcements for new alerts.
- Fallback polling when the socket is unavailable.

Exit criteria:

- Two browser sessions see a status change within two seconds.
- An unauthenticated STOMP `CONNECT` is rejected.
- A user cannot subscribe to another user's personal queue.
- Losing the socket triggers reconnect without duplicate subscriptions.

---

## Phase 6 — Drills and analytics (deferred)

**Goal:** Admins can schedule drills, and dashboards show operational load.

**Status:** deferred. The `EmergencyDrill` entity and real dashboard charts exist, but drill CRUD, aggregate endpoints, date-range filters, and drill UI are not implemented.

Backend:

- Drill CRUD and status transitions.
- Participant target and completion tracking.
- Aggregate endpoints: incidents by severity/status, requests by priority/status, average resolution time, drill participation.
- Date-range filters.

Frontend:

- Drill calendar/list and detail view.
- Recharts dashboards fed by aggregate endpoints.
- Accessible chart summaries (text equivalents and table views).

Exit criteria:

- An admin can schedule, start, and complete a drill.
- Dashboard numbers match filtered API totals.
- Charts have non-visual equivalents.

---

## Phase 7 — Accessibility hardening and quality (partially complete)

**Goal:** Make the inclusive promise real, not decorative.

**Status:** partially complete. Keyboard/focus/screen-reader/live-region support, high contrast, reduced motion, text scaling, plain-language output, audio and alternative formats, API contract/integration tests, and demo seed data are in place. Frontend component tests and a formal security review remain deferred.

- Keyboard-only navigation and visible focus states.
- Screen-reader labels, landmarks, and live regions.
- High-contrast and reduced-motion support.
- Plain-language and simplified-instruction modes.
- Audio instruction playback and visual/vibration alert preferences.
- API contract tests and repository integration tests.
- Frontend component tests for critical forms.
- Security review: authorization matrix, rate limiting, token expiry, and secret handling.
- Seed data script for demos.

Exit criteria:

- Critical flows pass a manual screen-reader walkthrough.
- Authorization matrix is covered by automated tests.
- No critical or high findings in the security review.

---

## Phase 8 — Deployment and demo polish (partially complete)

**Goal:** A reliable demo environment and a clear story.

**Status:** partially complete. Demo seed data, README screenshots, and a documented demo script are in place. Docker/compose, migrations, CI, and a live MySQL run remain deferred.

- Dockerfiles for backend and frontend; `docker-compose` with MySQL.
- Flyway or Liquibase baseline migration.
- Environment-specific configuration and health checks.
- CI pipeline: backend tests, frontend type-check/build, dependency audit.
- Demo seed data: one building, three roles, one active incident, several assistance requests.
- README screenshots and a three-minute demo script.
- Known-limitations section and next-step roadmap.

Exit criteria:

- `docker compose up` yields a working stack.
- CI is green on the default branch.
- The demo runs end-to-end without manual database edits.

---

## Phase 9 — Salama Access Intelligent Evacuation Guidance System (complete)

**Goal:** Give occupants text-first, deterministic guidance from an administrator-approved floor plan and procedure, with explicit provenance, hazard-driven recalculation, and an auditable decision trail.

**Status:** implemented in backend and frontend. All seeded plans, graphs, procedures, locations, hazards, activations, and routes remain **SIMULATED / UNVERIFIED**. No real sensors are integrated, and no LLM makes a safety decision.

Delivered — backend:

- `FloorPlan`, `NavigationNode`, `NavigationEdge`, `EvacuationProcedure`, `SensorEvent`, `HazardEvent`, `OccupantLocation`, `GuidanceSession`, `GuidanceRoute`, `GuidanceStep`, and `GuidanceDecisionAudit` entities with repositories and additive fields on incidents/requests.
- Validated multipart PDF/PNG/JPG upload (max 15 MiB), generated-key local storage, authenticated file streaming, verification checklist, and explicit plan approval with graph/procedure hash; approved versions are immutable.
- Draft graph editing (node/edge create, update, delete) for owning administrators; approved-only operational graph reads with a safety notice.
- Structured procedure CRUD/approval; simulated fire and labelled simulated/human sensor intake; simulated hazard injection/clear.
- Side-effect-free `EvacuationDecisionEngine`, safety-filter-before-search `EvacuationRoutingService`, `GuidanceOrchestrator`, and append-only audit service.
- Guidance session reads, recalculation, SOS escalation, responder queue, and new after-commit realtime event types. Guidance is disabled in the `test` profile to preserve existing event counts.

Delivered — frontend:

- `FloorPlanCanvas`, `FloorPlanEditor`, `ApprovedFloorPlanPanel`, `GuidanceRouteSteps`, `HazardControlPanel`, `GuidancePage`, and `ResponderGuidancePage`.
- Typed services `floorPlans.ts`, `navigation.ts`, `procedures.ts`, `sensorEvents.ts`, `hazards.ts`, and `guidance.ts`.
- Routes: `/app/admin/buildings/:buildingId/floor-plans/:planId/editor` (`new` uploads), `/app/emergencies/:incidentId/guidance/:sessionId`, and `/app/responder/guidance`, with top-level aliases.
- Extended acceptance scripts for upload/approval, graph reads, simulated activation, guidance steps/provenance/SOS, hazard recalculation, and responder dashboard checks.

Exit criteria:

- `mvn test` passes with the guidance feature disabled in the test profile; existing timeline/event-count tests remain valid.
- `npm run build` passes TypeScript and Vite checks.
- Both acceptance scripts parse and pass live: `verify:api` 65/65 and `verify:browser` 50/50.
- No test asserts real sensor detection or an LLM-produced safety decision.

Verification commands and recorded results:

```bash
cd salama-access/backend && mvn test
# 53 tests, 0 failures, 0 errors (last executed)

cd salama-access/frontend && npm run build
# passed (TypeScript check plus Vite bundle)

cd salama-access/frontend && node --check acceptance.mjs && node --check browser-acceptance.mjs
# passed

# With the demo stack and headless Chrome running:
cd salama-access/frontend && npm run verify:api
# Live acceptance: 65/65 checks passed

cd salama-access/frontend && npm run verify:browser
# Browser acceptance: 50/50 checks passed
```

---

## Cross-cutting rules for every phase

1. Add DTOs before controllers; never serialize entities.
2. Put invariants and authorization in services, not controllers.
3. Add a repository query only when a service needs it.
4. Extend `GlobalExceptionHandler` for every new domain exception.
5. Add an index when a new query filters or sorts on a column.
6. Write the failing test first for authorization and state transitions.
7. Update `docs/ARCHITECTURE.md` when the schema or security model changes.
8. Keep the frontend honest: loading, empty, error, and unauthorized states are part of the feature.
