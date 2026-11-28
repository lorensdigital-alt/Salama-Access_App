# Deploy Readiness — Verified Results

This document records only results that were verified by running the code in the
development environment. Anything not run here is listed separately under
"Not verified in this environment" and must not be treated as confirmed.

## Verified results

### Backend tests (exact)
Command: `cd backend && mvn clean test`
- Tests run: **53**, Failures: **0**, Errors: **0**, Skipped: **0**. BUILD SUCCESS.
- `@Test` method count (word-boundary grep): **53**. No mismatch with Maven's reported count.
- H2 in MySQL compatibility mode; no running MySQL required. Test profile `application-test.yml`.

### Frontend build
Command: `cd frontend && npm install && npm run build`
- TypeScript (`tsc --noEmit`): **pass**.
- Vite build: **pass** (built in ~8s). Output: `dist/`.
- Warning: one chunk (`index-*.js`, ~642 kB) exceeds 500 kB. Pre-existing; not a blocker.

### Local stack
- MySQL 8.4.13 on port 3307 (standalone instance).
- Backend on :8080 with dev profile and demo data enabled.
- `GET /api/health` → `{"status":"UP","service":"salama-access-backend"}` (no auth required). Verified.
- Sign-in verified for `admin@zetech.demo`, `responder@zetech.demo`, `amina.otieno@zetech.demo`
  (all password `Demo123!`) → returns JWT + role. Verified.

### Empty-database start (dev profile)
- Created an empty MySQL database and started the backend with
  `SPRING_PROFILES_ACTIVE=dev` and `JPA_DDL_AUTO=update` on port 8090.
- All tables were created and the labelled demo accounts were seeded.
- Sign-in verified for `admin@zetech.demo` (ADMIN), `responder@zetech.demo` (RESPONDER),
  and `amina.otieno@zetech.demo` (INDIVIDUAL). Verified.

### Live acceptance
- `node acceptance.mjs`: **65/65 checks passed**.
- `node browser-acceptance.mjs` (Chrome CDP): **50/50 checks passed**.

### PORT mapping verification
- Command: `PORT=9090` (with `SERVER_PORT` unset) → app listened on :9090, `GET /api/health` returned OK. Verified.

## Bugs fixed

| File | Symptom | Fix | Test |
|------|---------|-----|------|
| `backend/.../controller/EmergencyController.java` | Responders could activate emergencies | `@PreAuthorize("hasRole('ADMIN')")` on activate | `SalamaAccessApiIntegrationTest` uses adminToken |
| `backend/.../websocket/RealtimeEvent.java` | No per-user targeting for assistance notifications | Added `targetUserId` field + `forUser(...)` factory | `AssistanceRequestService` calls + frontend filter |
| `backend/.../service/AssistanceRequestService.java` | All assistance events broadcast to everyone | `publishRequestEvent` passes requester id as target | Browser acceptance 50/50 |
| `frontend/src/contexts/RealtimeContext.tsx` | Occupants saw other users' assistance notifications | Filter by role/targetUserId | Browser acceptance 50/50 |
| `backend/.../dto/response/AssistanceRequestResponse.java` | UI could not show who took a request | Added `assignedResponderName` | Frontend type updated |
| `frontend/src/types/domain.ts` | Type mismatch after above | Added `assignedResponderName` | tsc passes |
| `backend/src/main/resources/application.yml` | Railway `PORT` env var ignored | `server.port: ${PORT:${SERVER_PORT:8080}}` | PORT=9090 verified |
| `MANUAL.txt` | Stated 49 tests (actual 53) | Updated to 53 | — |
| `frontend/browser-acceptance.mjs` | Used responder token for activation (now 403) | Use admin token for activation | 50/50 pass |
| `frontend/browser-acceptance.mjs` | Invalid JS identifier from rename | Renamed to `__salamaAccessCaptured` | 50/50 pass |

## Bugs found but not fixed

- Audit trail (`GuidanceDecisionAudit`) is append-only by application code only; not enforced by DB triggers/constraints. Not fixed (requires approval).
- STOMP topic `/topic/emergencies` is authenticated on CONNECT but not filtered per subscriber. Not fixed (architectural; documented in README "Known limitations").
- Frontend bundle chunk >500 kB. Not fixed (warning only).
- No DB migrations (Flyway/Liquibase). Documented; not added.

## Deployment changes made

- `application.yml`: `server.port` reads `PORT` first (Railway), then `SERVER_PORT`, then 8080.
- Added `DEPLOY.md` with Railway + Netlify/Vercel guide, env var tables, smoke test checklist, troubleshooting table.
- Confirmed `.gitignore` covers `backend/.env`, `frontend/.env`, `frontend/.env.local`, `frontend/.env.*.local`, `frontend/dist`, `backend/target`.
- Confirmed `frontend/.env.development` is tracked but contains only localhost dev defaults (no secrets).

## Environment variables

### Railway (backend)
`PORT` (auto), `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JPA_DDL_AUTO`, `JWT_SECRET` (≥32 bytes),
`JWT_EXPIRATION_MS`, `CORS_ALLOWED_ORIGINS`, `SPRING_PROFILES_ACTIVE`, `SAFEPATH_DEMO_ENABLED`,
`SAFEPATH_DEMO_PASSWORD`, `SAFEPATH_GUIDANCE_ENABLED`, `SAFEPATH_SENSOR_MODE`, `SAFEPATH_AI_ENABLED`,
`SAFEPATH_AI_API_KEY` (optional), `SAFEPATH_FLOOR_PLAN_DIR`, `SAFEPATH_FLOOR_PLAN_MAX_BYTES`,
`BOOTSTRAP_ADMIN_*` / `BOOTSTRAP_RESPONDER_*` (optional). Full table in `DEPLOY.md`.

### Frontend (Netlify/Vercel)
`VITE_API_BASE_URL` (e.g. `https://<backend>/api`), `VITE_WS_URL` (e.g. `wss://<backend>/ws`).
`VITE_BACKEND_TARGET` dev-only.

## Not verified in this environment

These items were **not** run here and are not confirmed:

- Railway build of `backend/Dockerfile` (Java 25) — Docker is not available in this environment, so the image build and health check were not run locally; no Railway account available.
- Production profile (`prod`) against a real MySQL 8.4 empty database.
- Live external LLM call — the verified run used the deterministic fallback (AI disabled by default);
  the safety/fallback contract is covered by `AiInstructionSafetyTest`.

## Branch and commits

- Branch: `deploy-readiness` (pushed to `origin`).
- Pull request URL: https://github.com/lorensdigital-alt/Salama-Access_App/pull/new/deploy-readiness
- Commit list is in the pull request and in `git log`.