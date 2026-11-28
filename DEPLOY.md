# Deploying Salama Access

> **Demo deployment, not production.** Salama Access is an inclusive emergency-response
> *prototype*. Every alarm, sensor event, hazard, floor plan, occupant location, and route
> is **SIMULATED / UNVERIFIED**. There are no real sensors, no live detection, and no
> connection to real emergency services. Do not use this deployment for real emergencies.

## Prerequisites

- A GitHub account with this repository forked or pushed.
- A Railway account (https://railway.app) for the backend + MySQL.
- A Netlify or Vercel account for the frontend.
- Node 20+ and Java 25 locally if you want to run the stack.

## 1. Railway — MySQL

1. Create a new Railway project.
2. Add a **MySQL** service (Railway's MySQL plugin, MySQL 8.x).
3. Note the connection values Railway exposes as variables:
   - `MYSQLHOST`, `MYSQLPORT`, `MYSQLDATABASE`, `MYSQLUSER`, `MYSQLPASSWORD`
   (Railway also provides `DATABASE_URL` / `MYSQL_URL` in some templates; the names above are the standard ones.)

## 2. Railway — backend service

1. In the same project, **New → GitHub Repo**, select this repository.
2. Set **Root Directory** to `backend`.
3. Railway builds from `backend/Dockerfile` (a multi-stage build that pins Java 25 via `eclipse-temurin:25-jdk` / `eclipse-temurin:25-jre`). Because a Dockerfile is present, **no build command or start command override is needed** — leave those blank and let Railway use the Dockerfile. The Dockerfile runs `mvn -B -DskipTests package` and starts `java -jar salama-access-backend-0.1.0-SNAPSHOT.jar`. The app reads `PORT` from the environment (do not hard-code it).
4. Set the following environment variables on the backend service. Use Railway's **variable references** (e.g. `${{MySQL.MYSQLHOST}}`) where shown:

| Variable | Example / value | Notes |
|----------|-----------------|-------|
| `PORT` | (Railway sets this automatically) | Do not override. Spring Boot reads `PORT`. |
| `DB_URL` | `jdbc:mysql://${{MySQL.MYSQLHOST}}:${{MySQL.MYSQLPORT}}/${{MySQL.MYSQLDATABASE}}?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&characterEncoding=utf8` | `allowPublicKeyRetrieval=true` is required for Railway MySQL password auth. |
| `DB_USERNAME` | `${{MySQL.MYSQLUSER}}` | |
| `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` | Secret. |
| `JPA_DDL_AUTO` | `update` | Used with `SPRING_PROFILES_ACTIVE=dev` on the first deploy to create the schema and seed demo data. After the schema exists, set `SPRING_PROFILES_ACTIVE=prod` (which forces `validate`) and remove this variable. |
| `JWT_SECRET` | (generate 32+ bytes, e.g. `openssl rand -base64 48`) | Must be at least 32 bytes. The app refuses to start in `prod` with the dev secret. |
| `JWT_EXPIRATION_MS` | `86400000` | 24 hours. |
| `CORS_ALLOWED_ORIGINS` | `https://<your-frontend>.netlify.app` (or Vercel URL) | Set after the frontend URL is known; see step 4. |
| `SPRING_PROFILES_ACTIVE` | `dev` | **First deploy on an empty database.** Activates the dev profile: schema is created (`JPA_DDL_AUTO=update`) and the labelled TechSavanna demo data is seeded. Switch to `prod` only after the schema exists. |
| `SAFEPATH_DEMO_ENABLED` | `true` | Seeds the labelled TechSavanna demo scenario. Disabled automatically in `test`/`prod` profiles; in `dev` it seeds. |
| `SAFEPATH_DEMO_PASSWORD` | `Demo123!` | Demo account password. Change for any non-demo use. |
| `SAFEPATH_GUIDANCE_ENABLED` | `true` | |
| `SAFEPATH_SENSOR_MODE` | `SIMULATED` | Only simulated/human-reported sources are accepted. |
| `SAFEPATH_AI_ENABLED` | `false` | Deterministic fallback. Set `true` only with `SAFEPATH_AI_API_KEY`. |
| `SAFEPATH_AI_API_KEY` | (optional, secret) | Never exposed to the browser. |
| `SAFEPATH_FLOOR_PLAN_DIR` | `/tmp/salama-access/floor-plans` | Ephemeral on Railway; uploads do not persist across redeploys. |
| `SAFEPATH_FLOOR_PLAN_MAX_BYTES` | `15728640` | 15 MiB. |
| `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` | (optional) | Creates an extra admin on first start. |
| `BOOTSTRAP_RESPONDER_EMAIL` / `BOOTSTRAP_RESPONDER_PASSWORD` | (optional) | Creates an extra responder on first start. |

5. Deploy. Check the deploy logs for `Started SalamaAccessApplication`.

> **Railway MySQL variable names (verified against https://docs.railway.com/databases/mysql):** `MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQLDATABASE`, `MYSQL_URL` (and `MYSQL_PUBLIC_URL` when public access is enabled). These are the names Railway exposes on the MySQL service. `DATABASE_URL` is also provided by some Railway templates but the six names above are the documented, stable ones used in this guide.

> **Profile instruction (one clear rule):** For a first deploy against an empty MySQL database, set `SPRING_PROFILES_ACTIVE=dev` and `JPA_DDL_AUTO=update`. The dev profile creates the schema and seeds the labelled TechSavanna demo data (admin@zetech.demo etc.). Once the schema exists and you are ready for a stricter runtime, switch to `SPRING_PROFILES_ACTIVE=prod` (which sets `ddl-auto: validate` and refuses the development JWT secret) and remove `JPA_DDL_AUTO`. Do not run `prod` against an empty database — it will fail at startup. The production behaviour (`validate`, dev-secret blocked) is intentional and is not changed by this guide.

> **JWT secret:** minimum 32 bytes. The app refuses to start in `prod` with the development secret (`dev-only-...`).

## 3. Frontend — Netlify or Vercel

1. Create a new site from the GitHub repository.
2. Set **Root Directory** (base directory) to `frontend`.
3. Build command: `npm run build`.
4. Output/publish directory: `dist`.
5. Set environment variables:

| Variable | Example value | Notes |
|----------|---------------|-------|
| `VITE_API_BASE_URL` | `https://<backend>.up.railway.app/api` | Full backend URL + `/api`. No trailing slash. |
| `VITE_WS_URL` | `wss://<backend>.up.railway.app/ws` | Must use `wss://` in production. |
| `VITE_BACKEND_TARGET` | (not needed in production) | Only used by the Vite dev proxy. |

6. Deploy. Note the frontend URL. A `frontend/public/_redirects` file (`/* /index.html 200`) is included so single-page routes work on refresh.

## 4. Set CORS after the frontend URL is known

1. Copy the deployed frontend URL (e.g. `https://salama-access.netlify.app`).
2. In Railway, set `CORS_ALLOWED_ORIGINS` to that URL on the backend service.
3. Redeploy the backend. CORS and the `/ws` allowed origins both read this variable.

## 5. Smoke test checklist

- [ ] `GET https://<backend>/api/health` returns `{"status":"UP","service":"salama-access-backend"}` without authentication.
- [ ] Sign in as `admin@zetech.demo` / `Demo123!` (ADMIN).
- [ ] Sign in as `responder@zetech.demo` / `Demo123!` (RESPONDER).
- [ ] Sign in as `amina.otieno@zetech.demo` / `Demo123!` (INDIVIDUAL).
- [ ] Demo walkthrough:
  1. Admin activates a simulated fire on the third floor.
  2. Responder queue shows the generated assistance requests.
  3. Amina's guidance screen shows outcome, decision rule, provenance, numbered steps, SOS.
  4. Inject a simulated hazard on a route edge; recalculation produces a new route or escalation.
  5. Resolve the incident; resolution summary shows counts and the physical-evacuation caveat.
- [ ] WebSocket: the realtime status indicator shows connected (or polling fallback) and events appear.

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `JWT_SECRET must be at least 32 bytes` | Secret too short | Generate a 32+ byte secret (`openssl rand -base64 48`). |
| `Refusing to start the prod profile with the development JWT secret` | Dev secret in prod | Set a real `JWT_SECRET`. |
| `Table '...' doesn't exist` / schema validation failed | `ddl-auto: validate` on empty DB | Set `JPA_DDL_AUTO=update` for first deploy, then switch to `validate`. |
| `Communications link failure` / cannot connect to MySQL | Wrong DB_URL or MySQL not ready | Check `DB_URL` host/port; use Railway variable references; ensure MySQL service is running. |
| `Public Key Retrieval is not allowed` | Missing `allowPublicKeyRetrieval=true` | Add `allowPublicKeyRetrieval=true` to `DB_URL`. |
| CORS errors in browser console | `CORS_ALLOWED_ORIGINS` mismatch | Set it to the exact frontend origin (scheme + host, no path) and redeploy. |
| WebSocket fails to connect in production | `VITE_WS_URL` wrong or `wss://` missing | Set `VITE_WS_URL=wss://<backend>/ws` and rebuild the frontend. |
| Frontend calls `/api` and gets 404 in production | `VITE_API_BASE_URL` not set | Set `VITE_API_BASE_URL=https://<backend>/api` and rebuild. |
| Port binding errors on Railway | `PORT` not read | Ensure `server.port` uses `${PORT:...}` (already configured). Do not set `SERVER_PORT` on Railway. |
| Demo accounts missing | `SAFEPATH_DEMO_ENABLED=false` or `prod` profile | Enable demo in `dev` profile, or set `SAFEPATH_DEMO_ENABLED=true`. |
| Uploads lost after redeploy | Ephemeral filesystem | Expected on Railway; use external storage for production. |

## 7. What is simulated

- All fire alarms, sensor events, and hazard reports are **SIMULATED / UNVERIFIED**.
- Occupant locations are **MANUALLY_REPORTED** or **LAST_KNOWN**, never live tracking.
- Routes are computed over an administrator-approved, labelled demo graph; no physical walkthrough or verification.
- The AI assistant is a **communication aid only**; it never selects an outcome, route, or safety claim.
- No real emergency services, hospitals, or ambulances are contacted.
- No offline capability; the app requires network access.
- No certification or compliance claim is made.
DEPLOY.md