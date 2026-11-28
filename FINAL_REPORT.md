# Salama Access — Deploy Readiness Final Report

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
- Warning: one chunk (`index-*.js`, ~642 kB) exceeds 500 kB. Pre-existing; not a blocker. Consider code-splitting later.

### Local stack
- MySQL 8.4.13 on port 3307 (standalone, data dir `/tmp/kilo/mysql-data`).
- Backend on :8080 with dev profile and `SAFEPATH_DEMO_ENABLED=true`.
- `GET /api/health` → `{"status":"UP","service":"salama-access-backend"}` (no auth required). Verified.
- Sign-in verified for `admin@zetech.demo`, `responder@zetech.demo`, `amina.otieno@zetech.demo` (all password `Demo123!`) → returns JWT + role. Verified.

### Live acceptance
- `node acceptance.mjs` (Node 24): **65/65 checks passed**.
- `node browser-acceptance.mjs` (Chrome CDP): **50/50 checks passed**.

### PORT mapping verification
- Command: `PORT=9090` (with `SERVER_PORT` unset) → app listened on :9090, `GET /api/health` returned OK. Verified.

## Bugs fixed

| File | Symptom | Fix | Test |
|------|---------|-----|------|
| `backend/.../controller/EmergencyController.java` | Responders could activate emergencies (role blur) | `@PreAuthorize("hasRole('ADMIN')")` on activate | `SalamaAccessApiIntegrationTest` updated to use adminToken |
| `backend/.../websocket/RealtimeEvent.java` | No per-user targeting for assistance notifications | Added `targetUserId` field + `forUser(...)` factory | `AssistanceRequestService` calls + frontend filter |
| `backend/.../service/AssistanceRequestService.java` | All assistance events broadcast to everyone | `publishRequestEvent` now passes requester id as target | Browser acceptance still 50/50 |
| `frontend/src/contexts/RealtimeContext.tsx` | Occupants saw other users' assistance notifications | Filter by role/targetUserId; incident-level events broadcast to all | Browser acceptance 50/50 |
| `backend/.../dto/response/AssistanceRequestResponse.java` | UI couldn't show who took a request | Added `assignedResponderName` field | Frontend type updated |
| `frontend/src/types/domain.ts` | Type mismatch after above | Added `assignedResponderName` | tsc passes |
| `backend/src/main/resources/application.yml` | Railway `PORT` env var ignored | `server.port: ${PORT:${SERVER_PORT:8080}}` | PORT=9090 verified |
| `MANUAL.txt` | Stated 49 tests (actual 53) | Updated to 53 | — |
| `frontend/browser-acceptance.mjs` | Used responder token for activation (now 403) | Use admin token for activation step | 50/50 pass |
| `frontend/browser-acceptance.mjs` | Invalid JS identifier `__salama-accessCaptured` from rename | Renamed to `__salamaAccessCaptured` | 50/50 pass |

## Bugs found but not fixed

- Audit trail (`GuidanceDecisionAudit`) is append-only by application code only; not enforced by DB triggers/constraints. Not fixed (no triggers added per instructions; requires approval).
- STOMP topic `/topic/emergencies` is authenticated on CONNECT but not filtered per subscriber (no per-user/per-incident subscription authorization). Not fixed (architectural; documented).
- Frontend bundle chunk >500 kB. Not fixed (warning only; code-splitting is a feature, out of scope).
- No DB migrations (Flyway/Liquibase). Documented; not added.

## Deployment changes made

- `application.yml`: `server.port` now reads `PORT` first (Railway), then `SERVER_PORT`, then 8080.
- Added `DEPLOY.md` with full Railway + Netlify/Vercel guide, env var tables, smoke test checklist, troubleshooting table.
- Confirmed `.gitignore` covers `backend/.env`, `frontend/.env`, `frontend/.env.local`, `frontend/.env.*.local`, `frontend/dist`, `backend/target`.
- Confirmed `frontend/.env.development` is tracked but contains only localhost dev defaults (no secrets).

## Environment variables

### Railway (backend)
`PORT` (auto), `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JPA_DDL_AUTO`, `JWT_SECRET` (≥32 bytes), `JWT_EXPIRATION_MS`, `CORS_ALLOWED_ORIGINS`, `SPRING_PROFILES_ACTIVE`, `SAFEPATH_DEMO_ENABLED`, `SAFEPATH_DEMO_PASSWORD`, `SAFEPATH_GUIDANCE_ENABLED`, `SAFEPATH_SENSOR_MODE`, `SAFEPATH_AI_ENABLED`, `SAFEPATH_AI_API_KEY` (optional), `SAFEPATH_FLOOR_PLAN_DIR`, `SAFEPATH_FLOOR_PLAN_MAX_BYTES`, `BOOTSTRAP_ADMIN_*` / `BOOTSTRAP_RESPONDER_*` (optional). Full table in `DEPLOY.md`.

### Frontend (Netlify/Vercel)
`VITE_API_BASE_URL` (e.g. `https://<backend>/api`), `VITE_WS_URL` (e.g. `wss://<backend>/ws`). `VITE_BACKEND_TARGET` dev-only.

## Unverified

- Railway build with Java 25 (nixpacks detection) — not tested (no Railway account in this environment). Dockerfile not added (no Docker available locally to test). Documented fallback in `DEPLOY.md`.
- Production profile (`prod`) against a real MySQL 8.4 empty database — not tested (would require `JPA_DDL_AUTO=update` first). Documented.
- Live external LLM call — verified run used `deterministic-fallback` (AI disabled by default). Safety/fallback contract covered by `AiInstructionSafetyTest`.
- MySQL 8.4 reserved-word issues beyond `accessible` (renamed to `is_accessible`) and `EvacuationProcedure` varchar→`@Lob` — not re-tested against a fresh 8.4 instance in this run, but prior fix verified.

## Branch and commits

- Branch: `deploy-readiness` (pushed to `origin`). PR must be opened manually (no `gh` CLI available): https://github.com/lorensdigital-alt/Salama-Access_App/pull/new/deploy-readiness
- Commits:
  1. `da77177` chore: rename package safepath->salamaaccess; fix role clarity, realtime filtering, PORT support
  2. `5f2d411` chore: rename frontend safepath->salamaaccess; update realtime filtering and types
  3. `0d97402` docs: update test counts, add DEPLOY.md deployment guide
  4. (this commit) add final report
FINAL_REPORT.md