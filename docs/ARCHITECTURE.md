# Salama Access Architecture

Salama Access is an inclusive emergency response platform that connects three audiences:

- **Individuals** who need assistance and have accessibility requirements.
- **Building administrators** who maintain buildings, approved floor plans, evacuation graphs, and procedures.
- **Responders** who triage incidents, guidance sessions, and assistance requests.

This document covers the monorepo layout, domain model, database relationships, security model, real-time design, and the **Salama Access Intelligent Evacuation Guidance System**.

> **Document status:** the Salama Access Intelligent Evacuation Guidance System described below has been implemented in the backend and frontend. Section 16 records the verification snapshot for this increment: backend tests, the frontend build, and both live acceptance suites pass. All demo data remains **SIMULATED / UNVERIFIED**.

The critical design rule is that Salama Access supplements, and never replaces, official building evacuation procedures and qualified emergency personnel. The system is deterministic, conservative, and explicitly simulated in the hackathon build. It does not claim live sensor detection, does not let an LLM make safety decisions, and does not present unverified map data as safe.

---

## 1. Monorepo layout

```text
salama-access/
├── backend/                       Spring Boot 3 / Java 17 API
│   ├── pom.xml
│   ├── .env.example
│   └── src/
│       ├── main/
│       │   ├── java/com/salama-access/backend/
│       │   │   ├── Salama AccessApplication.java
│       │   │   ├── config/        Security, CORS, JPA auditing, WebSocket,
│       │   │   │                  storage, bootstrap, demo seeding
│       │   │   ├── controller/    REST controllers (DTO in / DTO out)
│       │   │   ├── dto/           Request and response records
│       │   │   ├── entity/        JPA entities
│       │   │   ├── enums/         Domain enumerations
│       │   │   ├── exception/     Centralized error handling
│       │   │   ├── repository/    Spring Data JPA repositories
│       │   │   ├── security/      JWT filter, user details, REST auth handlers
│       │   │   ├── service/       Transactional business services, including guidance orchestration
│       │   │   │   ├── evacuation/  Deterministic decision engine
│       │   │   │   ├── navigation/  Graph loader, Dijkstra routing service
│       │   │   │   ├── sensor/      Sensor adapter SPI and simulated adapter
│       │   │   │   └── storage/     Floor-plan file storage abstraction
│       │   │   └── websocket/     After-commit event bridge and STOMP publisher
│       │   └── resources/
│       │       ├── application.yml
│       │       └── application-prod.yml
│       └── test/
│           ├── java/com/salama-access/backend/
│           │   ├── PlatformArchitectureTest.java
│           │   ├── Salama AccessApiIntegrationTest.java
│           │   ├── service/
│           │   ├── service/evacuation/
│           │   ├── service/navigation/
│           │   └── service/navigation/
│           └── resources/application-test.yml
├── frontend/                      React + Vite + TypeScript SPA
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── .env.example
│   ├── acceptance.mjs          Live REST + STOMP verification (npm run verify:api)
│   ├── browser-acceptance.mjs  Live CDP browser verification (npm run verify:browser)
│   └── src/
│       ├── assets/
│       ├── components/
│       │   ├── domain/
│       │   │   ├── FloorPlanCanvas.tsx       Normalized plan/route renderer
│       │   │   ├── FloorPlanEditor.tsx       Marker, edge, approval editor
│       │   │   ├── GuidanceRouteSteps.tsx    Text-first step list
│       │   │   ├── HazardControlPanel.tsx    Simulated hazard injection
│       │   │   └── ...
│       │   └── ui/
│       ├── contexts/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       │   ├── BuildingDetailPage.tsx        Admin map/editor entry point
│       │   ├── GuidancePage.tsx              Individual emergency screen
│       │   ├── ResponderGuidancePage.tsx     Responder guidance queue
│       │   └── ...
│       ├── services/
│       │   ├── floorPlans.ts
│       │   ├── guidance.ts
│       │   ├── navigation.ts
│       │   └── sensorEvents.ts
│       ├── types/
│       ├── utils/
│       ├── App.tsx
│       ├── main.tsx
│       └── index.css
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── screenshots/
├── README.md
└── .gitignore
```

### Layering rules

1. Controllers accept and return DTOs. They never expose JPA entities. The one deliberate exception is authenticated file streaming, which returns raw bytes with a safe `Content-Type`.
2. Services own transactions, invariants, and entity-to-DTO mapping.
3. Repositories only perform persistence queries.
4. `GlobalExceptionHandler` converts domain and framework exceptions into one JSON error shape.
5. Cross-cutting concerns live in `config/` and `security/`.
6. Services emit in-transaction Spring application events (`RealtimeEventService`); `RealtimeWebSocketBridge` listens `AFTER_COMMIT` and calls `RealtimeNotificationPublisher`. Controllers and services never talk to the STOMP broker directly, and no event is sent for a rolled-back transaction.
7. AI formatting remains isolated in `service/AiInstructionService`, `DeterministicInstructionTransformer`, `AiOutputValidator`, and `LlmInstructionClient`. It is **not** part of evacuation decision-making.
8. Evacuation decisions are isolated in `service/evacuation/EvacuationDecisionEngine`. The engine receives an immutable decision input and returns a deterministic outcome. It has no LLM client, no repository, and no UI dependency.
9. Routing is isolated in `service/navigation/EvacuationRoutingService`. Safety filtering happens before graph search; a route is never found first and validated later.
10. Sensor intake is isolated behind `SensorEventAdapter`. The hackathon provides `SimulatedSensorEventAdapter`; a future IoT adapter implements the same contract with an explicit provenance label.

---

## 2. Runtime flowchart

```mermaid
flowchart TD
    U[Individual, admin, or responder] -->|JWT login| SPA[React SPA]
    SPA -->|Role-aware REST calls| API[Spring Boot REST API]
    API -->|Validate JWT and role| SEC[Spring Security filter chain]
    SEC --> SVC[Transactional domain services]
    SVC -->|JPA writes| DB[(MySQL 8 / H2 test + demo)]
    SVC -->|In-transaction event| EVT[RealtimeEventService]
    EVT -->|AFTER_COMMIT bridge| WS[STOMP /topic/emergencies]
    WS --> SPA
    SPA -->|Polling fallback| API

    subgraph MAP[Approved mapping workflow]
        UP[Admin uploads PDF / PNG / JPG] --> FS[Validated local file storage]
        FS --> FP[FloorPlan in DRAFT]
        FP --> ED[Editor places normalized markers and edges]
        ED --> VER[Admin verifies nodes, edges, hazards, procedures]
        VER --> APR[Approve plan version + graph hash]
        APR --> AFS[(Approved plan used by guidance)]
    end

    subgraph EVAC[Guidance workflow]
        SIM[Simulated fire / sensor event] --> VAL[Validate event and label SIMULATED]
        VAL --> INC[Activate incident with source]
        INC --> OCC[Identify affected occupants and location provenance]
        OCC --> DEC[Deterministic EvacuationDecisionEngine]
        DEC --> RT[Approved-graph-only Dijkstra route service]
        RT --> GS[GuidanceSession + steps + audit]
        GS --> UI[Accessible individual guidance screen]
        SIMH[Simulated hazard blocks segment] --> HAZ[HazardEvent]
        HAZ --> REC[Recalculate or escalate]
        REC --> GS
        GS --> AR[Assistance request when required]
        AR --> RES[Responder dashboard: acknowledge / update]
    end

    SPA -->|POST building ID only| AI[AccessibleInstructionsController]
    AI --> AIS[AiInstructionService]
    AIS -->|Read persisted approved note| DB
    AIS --> DET[DeterministicInstructionTransformer]
    AIS -->|Optional server-side call| LLM[OpenAI-compatible provider]
    LLM --> VALAI[AiOutputValidator safety gate]
    VALAI -->|Rejected or unavailable| DET
    VALAI -->|Preserves meaning, no new claims| OUT[Labelled simplified text, steps, audio, alternatives]
    DET --> OUT
    OUT --> UI

    classDef safety fill:#ecfdf5,stroke:#047857,color:#064e3b;
    class APR,AFS,VAL,DEC,RT,GS,VALAI,DET,OUT safety;
```

Two boundaries matter:

- The browser cannot choose safety text, routes, or plan approval state. It only sends structured data to authenticated endpoints and renders server-persisted results.
- The LLM can only rephrase persisted approved instruction text. It cannot be called by the decision engine or routing service.

---

## 3. Database ER diagram

```mermaid
erDiagram
    USERS ||--o| ACCESSIBILITY_PROFILES : "has one"
    ACCESSIBILITY_PROFILES ||--o{ ACCESSIBILITY_REQUIREMENTS : "declares"

    USERS ||--o{ BUILDINGS : "administers"
    BUILDINGS ||--o{ FLOORS : "contains"
    BUILDINGS ||--o{ EVACUATION_POINTS : "provides"
    FLOORS |o--o{ EVACUATION_POINTS : "locates"

    FLOORS ||--o{ FLOOR_PLANS : "has versions"
    USERS |o--o{ FLOOR_PLANS : "uploads / approves"
    FLOOR_PLANS ||--o{ NAVIGATION_NODES : "contains"
    FLOOR_PLANS ||--o{ NAVIGATION_EDGES : "contains"
    NAVIGATION_NODES |o--o{ NAVIGATION_EDGES : "from / to"
    NAVIGATION_NODES |o--o{ EVACUATION_POINTS : "linked to"

    BUILDINGS ||--o{ EVACUATION_PROCEDURES : "approves"
    USERS |o--o{ EVACUATION_PROCEDURES : "approves"

    BUILDINGS ||--o{ BUILDING_OCCUPANTS : "expects"
    USERS ||--o{ BUILDING_OCCUPANTS : "occupies"
    FLOORS |o--o{ BUILDING_OCCUPANTS : "locates"
    BUILDING_OCCUPANTS ||--o{ OCCUPANT_LOCATIONS : "reports"

    BUILDINGS ||--o{ EMERGENCY_INCIDENTS : "hosts"
    FLOORS |o--o{ EMERGENCY_INCIDENTS : "scopes"
    USERS |o--o{ EMERGENCY_INCIDENTS : "reports"
    EMERGENCY_INCIDENTS ||--o{ INCIDENT_UPDATES : "timeline"
    USERS ||--o{ INCIDENT_UPDATES : "authors"

    EMERGENCY_INCIDENTS ||--o{ SENSOR_EVENTS : "correlated to"
    BUILDINGS |o--o{ SENSOR_EVENTS : "scopes"
    FLOORS |o--o{ SENSOR_EVENTS : "scopes"

    EMERGENCY_INCIDENTS ||--o{ HAZARD_EVENTS : "raises"
    FLOORS |o--o{ HAZARD_EVENTS : "scopes"
    NAVIGATION_NODES |o--o{ HAZARD_EVENTS : "targets"
    NAVIGATION_EDGES |o--o{ HAZARD_EVENTS : "targets"

    EMERGENCY_INCIDENTS ||--o{ GUIDANCE_SESSIONS : "drives"
    USERS ||--o{ GUIDANCE_SESSIONS : "guides"
    FLOORS |o--o{ GUIDANCE_SESSIONS : "located on"
    FLOOR_PLANS |o--o{ GUIDANCE_SESSIONS : "uses approved version"
    NAVIGATION_NODES |o--o{ GUIDANCE_SESSIONS : "start / target"
    GUIDANCE_SESSIONS ||--o{ GUIDANCE_ROUTES : "route versions"
    GUIDANCE_ROUTES ||--o{ GUIDANCE_STEPS : "ordered steps"
    GUIDANCE_SESSIONS ||--o{ GUIDANCE_DECISION_AUDITS : "append-only audit"

    EMERGENCY_INCIDENTS ||--o{ ASSISTANCE_REQUESTS : "raises"
    USERS ||--o{ ASSISTANCE_REQUESTS : "requests"
    USERS |o--o{ ASSISTANCE_REQUESTS : "responds to"
    FLOORS |o--o{ ASSISTANCE_REQUESTS : "located on"
    EVACUATION_POINTS |o--o{ ASSISTANCE_REQUESTS : "targets"
    NAVIGATION_NODES |o--o{ ASSISTANCE_REQUESTS : "refuge / exit target"
    GUIDANCE_SESSIONS |o--o{ ASSISTANCE_REQUESTS : "triggers"
    ASSISTANCE_REQUESTS ||--o{ ASSISTANCE_REQUEST_REQUIREMENTS : "requires"

    USERS ||--o{ EMERGENCY_DRILLS : "organizes"
    BUILDINGS ||--o{ EMERGENCY_DRILLS : "schedules"

    USERS {
        bigint id PK
        varchar email UK
        varchar password_hash
        varchar first_name
        varchar last_name
        varchar phone
        varchar role
        boolean enabled
        timestamp created_at
        timestamp updated_at
    }

    ACCESSIBILITY_PROFILES {
        bigint id PK
        bigint user_id FK,UK
        varchar mobility_notes
        varchar communication_notes
        varchar preferred_language
        varchar emergency_contact_name
        varchar emergency_contact_phone
        boolean requires_designated_assistant
        timestamp created_at
        timestamp updated_at
    }

    ACCESSIBILITY_REQUIREMENTS {
        bigint profile_id FK
        varchar requirement
    }

    BUILDINGS {
        bigint id PK
        varchar name
        varchar address_line
        varchar city
        varchar region
        varchar postal_code
        varchar country
        decimal latitude
        decimal longitude
        varchar description
        varchar evacuation_information
        bigint administrator_id FK
        timestamp created_at
        timestamp updated_at
    }

    FLOORS {
        bigint id PK
        bigint building_id FK
        int floor_number
        varchar label
        int accessible_exit_count
        varchar notes
        varchar floor_plan_reference
        timestamp created_at
        timestamp updated_at
    }

    FLOOR_PLANS {
        bigint id PK
        bigint floor_id FK
        bigint uploaded_by_id FK
        bigint approved_by_id FK
        int version
        varchar label
        varchar file_type
        varchar content_type
        varchar storage_key
        varchar original_filename
        bigint file_size
        int coordinate_width
        int coordinate_height
        int pdf_page
        varchar content_sha256
        varchar status
        varchar verification_notes
        varchar approval_notes
        varchar approved_graph_sha256
        timestamp uploaded_at
        timestamp verified_at
        timestamp approved_at
        timestamp retired_at
        boolean active
        timestamp created_at
        timestamp updated_at
    }

    NAVIGATION_NODES {
        bigint id PK
        bigint floor_plan_id FK
        bigint evacuation_point_id FK
        varchar label
        varchar node_type
        decimal relative_x
        decimal relative_y
        boolean traversable
        boolean wheelchair_accessible
        boolean step_free
        boolean requires_assistance
        boolean ordinary_lift
        varchar verification_status
        varchar approval_status
        varchar hazard_status
        varchar description
        bigint verified_by_id FK
        bigint approved_by_id FK
        timestamp verified_at
        timestamp approved_at
        timestamp created_at
        timestamp updated_at
    }

    NAVIGATION_EDGES {
        bigint id PK
        bigint floor_plan_id FK
        bigint from_node_id FK
        bigint to_node_id FK
        decimal distance_meters
        varchar connection_type
        boolean bidirectional
        boolean wheelchair_accessible
        boolean step_free
        boolean requires_assistance
        boolean ordinary_lift
        varchar verification_status
        varchar approval_status
        varchar hazard_status
        varchar description
        bigint verified_by_id FK
        bigint approved_by_id FK
        timestamp verified_at
        timestamp approved_at
        timestamp created_at
        timestamp updated_at
    }

    EVACUATION_PROCEDURES {
        bigint id PK
        bigint building_id FK
        bigint approved_by_id FK
        varchar incident_type
        varchar status
        int version
        boolean evacuation_allowed
        text approved_instructions
        text accessible_route_policy
        text assisted_evacuation_procedure
        text refuge_procedure
        text shelter_procedure
        text prohibited_actions
        varchar source_reference
        varchar content_sha256
        timestamp approved_at
        timestamp created_at
        timestamp updated_at
    }

    EVACUATION_POINTS {
        bigint id PK
        bigint building_id FK
        bigint floor_id FK
        varchar name
        varchar point_type
        varchar description
        decimal latitude
        decimal longitude
        boolean wheelchair_accessible
        int capacity
        varchar instructions
        timestamp created_at
        timestamp updated_at
    }

    BUILDING_OCCUPANTS {
        bigint id PK
        bigint building_id FK
        bigint user_id FK
        bigint floor_id FK
        varchar unit_label
        decimal map_x
        decimal map_y
        timestamp created_at
        timestamp updated_at
    }

    OCCUPANT_LOCATIONS {
        bigint id PK
        bigint occupant_id FK
        bigint floor_id FK
        bigint node_id FK
        decimal relative_x
        decimal relative_y
        varchar provenance
        varchar source_detail
        boolean current
        bigint reported_by_id FK
        timestamp captured_at
        timestamp created_at
        timestamp updated_at
    }

    EMERGENCY_INCIDENTS {
        bigint id PK
        bigint building_id FK
        bigint floor_id FK
        bigint reported_by_id FK
        varchar title
        varchar description
        varchar incident_type
        varchar severity
        varchar status
        varchar activation_source
        timestamp started_at
        timestamp resolved_at
        timestamp cancelled_at
        bigint version
        timestamp created_at
        timestamp updated_at
    }

    INCIDENT_UPDATES {
        bigint id PK
        bigint incident_id FK
        bigint author_id FK
        varchar update_type
        varchar message
        timestamp created_at
        timestamp updated_at
    }

    SENSOR_EVENTS {
        bigint id PK
        bigint building_id FK
        bigint floor_id FK
        bigint incident_id FK
        bigint received_by_id FK
        bigint node_id FK
        varchar source
        varchar event_type
        varchar status
        varchar severity
        varchar validation_notes
        varchar payload_json
        boolean simulated
        timestamp event_time
        timestamp received_at
        timestamp created_at
        timestamp updated_at
    }

    HAZARD_EVENTS {
        bigint id PK
        bigint incident_id FK
        bigint floor_id FK
        bigint node_id FK
        bigint edge_id FK
        bigint reported_by_id FK
        varchar hazard_type
        varchar status
        varchar source
        boolean simulated
        varchar description
        timestamp reported_at
        timestamp cleared_at
        timestamp created_at
        timestamp updated_at
    }

    GUIDANCE_SESSIONS {
        bigint id PK
        bigint incident_id FK
        bigint user_id FK
        bigint floor_id FK
        bigint floor_plan_id FK
        bigint start_node_id FK
        bigint target_node_id FK
        bigint active_route_id FK
        bigint assistance_request_id FK
        varchar outcome
        varchar status
        varchar location_provenance
        text decision_reason
        varchar rule_id
        varchar plan_sha256
        varchar procedure_sha256
        text warnings
        timestamp last_calculated_at
        timestamp completed_at
        timestamp cancelled_at
        bigint version
        timestamp created_at
        timestamp updated_at
    }

    GUIDANCE_ROUTES {
        bigint id PK
        bigint session_id FK
        bigint floor_plan_id FK
        int route_version
        varchar status
        decimal total_distance_meters
        varchar destination_label
        varchar route_sha256
        text warnings
        timestamp calculated_at
        timestamp created_at
        timestamp updated_at
    }

    GUIDANCE_STEPS {
        bigint id PK
        bigint route_id FK
        bigint from_node_id FK
        bigint to_node_id FK
        bigint edge_id FK
        int step_number
        varchar instruction
        decimal distance_meters
        boolean accessible
        varchar warnings
        timestamp created_at
        timestamp updated_at
    }

    GUIDANCE_DECISION_AUDITS {
        bigint id PK
        bigint session_id FK
        bigint incident_id FK
        bigint user_id FK
        varchar outcome
        varchar rule_id
        varchar decision_reason
        varchar input_snapshot_json
        varchar route_sha256
        varchar plan_sha256
        varchar procedure_sha256
        varchar triggered_by
        timestamp decided_at
        timestamp created_at
        timestamp updated_at
    }

    ASSISTANCE_REQUESTS {
        bigint id PK
        bigint incident_id FK
        bigint requester_id FK
        bigint assigned_responder_id FK
        bigint floor_id FK
        bigint evacuation_point_id FK
        bigint guidance_session_id FK
        bigint target_node_id FK
        bigint procedure_id FK
        varchar status
        varchar priority
        varchar source
        varchar location_provenance
        varchar location_note
        varchar procedure_snapshot
        varchar notes
        boolean auto_generated
        timestamp acknowledged_at
        timestamp assistance_started_at
        timestamp confirmed_at
        timestamp resolved_at
        timestamp cancelled_at
        bigint version
        timestamp created_at
        timestamp updated_at
    }

    ASSISTANCE_REQUEST_REQUIREMENTS {
        bigint assistance_request_id FK
        varchar requirement
    }

    EMERGENCY_DRILLS {
        bigint id PK
        bigint building_id FK
        bigint organized_by_id FK
        varchar title
        varchar description
        varchar scenario_type
        varchar status
        timestamp scheduled_start
        timestamp scheduled_end
        timestamp completed_at
        int participant_target
        varchar notes
        timestamp created_at
        timestamp updated_at
    }
```

> `ACCESSIBILITY_REQUIREMENTS` and `ASSISTANCE_REQUEST_REQUIREMENTS` remain `@ElementCollection` value tables. They are shown as child tables because they become real database tables, but they do not have their own JPA entity or repository.

---

## 4. Entity relationships

### Existing domain (preserved)

- `User` ↔ `AccessibilityProfile` is one-to-one, optional on the user side. Requirements are snapshotted value rows.
- `User` (role `ADMIN`) → `Building` is one-to-many. `Building` → `Floor` is one-to-many and unique on `(building_id, floor_number)`.
- `Building` → `EvacuationPoint` is one-to-many. Points may be floor-specific or building/outdoor level.
- `Building` ↔ `User` is many-to-many through `BuildingOccupant`, unique on `(building_id, user_id)`. Legacy `map_x`/`map_y` stay for the illustrative diagram and are **not** navigation coordinates.
- `EmergencyIncident` lifecycles, optimistic locking, incident timeline, and the existing assistance-request workflow remain unchanged in behaviour.
- All tables inherit `id`, `created_at`, and `updated_at`. Timestamps are UTC `Instant`. IDs use `IDENTITY`. Enums persist as strings.

### Floor plans and coordinate space

- `Floor` → `FloorPlan` is one-to-many: every upload creates an immutable version. Exactly one version per floor may be `active`; approving a new version retires the old one.
- A plan stores its file bytes outside the database under a generated `storage_key`, plus `content_sha256`, MIME type, original filename, size, page number for PDFs, and a canonical `coordinate_width`/`coordinate_height`.
- All marker coordinates are `relative_x`/`relative_y` in the range `0.0–1.0` against that canonical viewBox. The browser multiplies them by the rendered container size. Screen pixels are never persisted.
- Images use their intrinsic dimensions for the viewBox. PDFs render a selected page into the same normalized viewBox; a PDF viewer/download remains available if in-browser rendering is unavailable.
- Approved plan versions are immutable; edit endpoints reject them. To change guidance data, an administrator uploads a new draft version, edits it, verifies it, and explicitly approves it. This keeps the approved graph hash meaningful for audit.

### Navigation graph

- `FloorPlan` → `NavigationNode` and `NavigationEdge` are one-to-many, with cascade from the plan version.
- `NavigationEdge.fromNode` and `.toNode` must belong to the same plan version. `bidirectional` controls traversal direction.
- Node types are `ROOM`, `CORRIDOR`, `JUNCTION`, `EMERGENCY_EXIT`, `ACCESSIBLE_EXIT`, `REFUGE_AREA`, `ASSEMBLY_POINT`, `STAIRCASE`, and `RESTRICTED_AREA`.
- Edge connection types are `CORRIDOR`, `DOORWAY`, `STAIRCASE`, `RAMP`, `REFUGE_CONNECTION`, and `LIFT`.
- Every node and edge carries:
  - `distanceMeters` on edges, required and positive.
  - accessibility flags: wheelchair accessible, step-free, requires assistance, ordinary-lift.
  - `verificationStatus`: `UNVERIFIED`, `VERIFIED`, `REJECTED`.
  - `approvalStatus`: `PENDING`, `APPROVED`, `REVOKED`.
  - `hazardStatus`: `CLEAR`, `UNKNOWN`, `KNOWN_HAZARD`, `BLOCKED`.
- Restricted-area nodes are non-traversable. Unknown hazard status is treated as unavailable during operational guidance.
- Approval computes `approved_graph_sha256` from the canonical serialization of all nodes and edges in the plan version plus the approved procedure hash. Any edit invalidates approval.

### Approved procedures

- `Building` → `EvacuationProcedure` is one-to-many by `incidentType` and version. One approved procedure per building/incident type may be active.
- Procedures carry the administrator-approved instructions, accessible-route policy, assisted-evacuation procedure, refuge procedure, shelter procedure, prohibited actions, source reference, and hash.
- `Building.evacuation_information` is retained as the human-readable approved source used by the existing AI formatting endpoint. The structured procedure is used by the decision engine.
- If no approved procedure exists for the incident type, the decision engine cannot infer one: the outcome is `HUMAN_RESPONSE_REQUIRED`.

### Locations and provenance

- `BuildingOccupant` → `OccupantLocation` is one-to-many. At most one row per occupant has `current = true`.
- Provenance is explicit: `LIVE`, `MANUALLY_REPORTED`, or `LAST_KNOWN`.
- Selection precedence for guidance is `LIVE` > `MANUALLY_REPORTED` > `LAST_KNOWN`; ties resolve to the newest `capturedAt`. In the hackathon demo no row claims `LIVE`, because no positioning hardware is integrated.
- A location may point to a navigation node and/or normalized coordinates. If neither maps to a traversable approved node, the system does not guess a start node.

### Sensors, hazards, and activation sources

- `EmergencyIncident.activationSource` records `MANUAL_ADMIN`, `SECURITY_REPORT`, `USER_REPORT`, `SIMULATED_FIRE_ALARM`, or `IOT_SENSOR`.
- Existing activation request DTOs remain untouched; new source-specific endpoints use new DTOs and default the legacy source to `MANUAL_ADMIN`.
- `SensorEvent` is an inbound, validated record with `source`, `eventType`, `status`, `simulated`, optional building/floor/node, and a JSON payload for extensibility.
- `SensorEventAdapter` defines validation and incident correlation. `SimulatedSensorEventAdapter` is the only implementation in this increment. IoT adapters must be explicitly configured and labelled; the API never describes a simulated event as real detection.
- `HazardEvent` targets a node or edge and is the only operational way to mark a mapped segment unavailable. Active hazard events override `hazardStatus` in routing. Clearing a hazard does not automatically re-guide users until an authorized recalculation occurs.

### Guidance sessions and audit

- `EmergencyIncident` → `GuidanceSession` is one-to-many; one session per `(incident_id, user_id)`.
- A session references the exact approved plan version and procedure hash used for its decision. It stores outcome, rule ID, reason, warnings, provenance, start/target node, and active route.
- `GuidanceSession` → `GuidanceRoute` is one-to-many for superseded route versions. `GuidanceRoute` → `GuidanceStep` preserves the ordered, human-readable directions at calculation time.
- Every decision, recalculation, escalation, and fallback writes an append-only `GuidanceDecisionAudit` row. Audit rows are never updated or deleted by application code.
- `AssistanceRequest` gains guidance linkage, target node, procedure snapshot, provenance, and source while preserving its existing status lifecycle and uniqueness constraint.

---

## 5. State machines

### Floor-plan approval

```mermaid
stateDiagram-v2
    [*] --> DRAFT: upload
    DRAFT --> PENDING_VERIFICATION: submit for verification
    PENDING_VERIFICATION --> APPROVED: admin verifies plan, nodes, edges, procedures
    PENDING_VERIFICATION --> REJECTED: verification failed
    REJECTED --> DRAFT: correct and resubmit
    APPROVED --> ARCHIVED: new version approved
    APPROVED --> DRAFT: edit creates new version
```

Approval is allowed only when:

1. The file passes type, signature, size, and hash validation.
2. Every reachable node and edge needed for guidance is verified and approved.
3. No required edge has `hazardStatus = UNKNOWN`, `KNOWN_HAZARD`, or `BLOCKED`.
4. At least one approved exit/accessibility destination exists for the building/incident procedures.
5. An approved `EvacuationProcedure` exists for each incident type enabled for guidance.
6. The admin explicitly records verification and approval notes.

### Sensor event validation

```mermaid
stateDiagram-v2
    [*] --> RECEIVED: adapter accepts event
    RECEIVED --> VALIDATED: source, payload, and location checks pass
    RECEIVED --> REJECTED: invalid or unlabelled source
    VALIDATED --> INCIDENT_CREATED: correlated incident activated
    VALIDATED --> DISCARDED: duplicate or stale event
```

The UI must show `SIMULATED` for every event created by the simulated adapter. `IOT_SENSOR` is accepted only by a configured hardware adapter in a future increment.

### Guidance session

```mermaid
stateDiagram-v2
    [*] --> ACTIVE: decision produced
    ACTIVE --> ROUTE_UPDATED: hazard recalculation succeeds
    ACTIVE --> ASSISTANCE_REQUESTED: assistance outcome
    ACTIVE --> REFUGE_ASSIGNED: refuge outcome
    ACTIVE --> ESCALATED: no safe option
    ROUTE_UPDATED --> ESCALATED: no alternative route
    ASSISTANCE_REQUESTED --> COMPLETED: responder confirms
    REFUGE_ASSIGNED --> COMPLETED: responder confirms
    ROUTE_UPDATED --> COMPLETED: user confirms / incident resolved
    ESCALATED --> COMPLETED: human resolution
    ACTIVE --> CANCELLED: incident cancelled
```

Existing assistance-request statuses (`PENDING`, `ACKNOWLEDGED`, `ASSISTANCE_IN_PROGRESS`, `ASSISTANCE_CONFIRMED`, `CANCELLED`) are unchanged.

---

## 6. Navigation and routing design

### Graph loading

`NavigationGraphService` loads only the `APPROVED` plan version referenced by a guidance session or procedure. Admin editing endpoints may read draft versions; operational endpoints may not.

The graph is represented in memory as an immutable adjacency list:

```text
NodeId -> [ Edge(from, to, distanceMeters, capabilityFlags, hazardStatus, approvalStatus, connectionType) ]
```

Deterministic ordering is by edge ID, then node ID. This keeps identical inputs and tie costs producing identical routes and audit hashes.

### Safety filter before search

Before Dijkstra runs, the service removes:

- nodes that are non-traversable, unverified, unapproved, revoked, or hazard-affected;
- edges that are unverified, unapproved, revoked, blocked, hazard-affected, or `hazardStatus = UNKNOWN`;
- edges whose accessibility flags do not satisfy the person's requirements;
- `LIFT` edges for every fire-related incident and for wheelchair/mobility requirements;
- `STAIRCASE` edges when the person has a wheelchair or mobility requirement unless the edge is explicitly verified as step-free and the approved procedure permits it;
- any node or edge not belonging to the same approved plan version.

This ordering is non-negotiable: unsafe candidates are removed first; cost minimization only chooses among eligible candidates.

### Search

Dijkstra's algorithm is used because the demo graphs are small and deterministic behaviour is more important than micro-optimization. Cost is `distanceMeters`, with no hidden safety weighting. A* may be added later as an optimization behind the same interface, but must produce the same eligible route policy.

Candidate destinations are selected by approved procedure and outcome:

- independent evacuation: approved `ACCESSIBLE_EXIT` or `EMERGENCY_EXIT` connected to an approved assembly point where required;
- assisted evacuation: approved accessible exit or refuge area;
- refuge: approved `REFUGE_AREA`;
- shelter: no route is calculated; the approved shelter text is returned.

If no eligible route exists, routing returns an explicit `NoEligibleRoute` result with reasons. It never falls back to unverified or unknown graph data.

---

## 7. Evacuation decision engine

`EvacuationDecisionEngine` is deterministic and side-effect free. It receives:

- incident type, severity, and activation source;
- building and floor;
- occupant requirements and designated-assistant flag;
- location provenance and resolved start node;
- active hazards;
- approved procedure;
- eligible route summary from the routing service.

It returns one outcome, a rule ID, a human-readable reason, warnings, and whether a route is required.

### Rule precedence

| Rule | Outcome | Condition |
| --- | --- | --- |
| `R00_INSUFFICIENT_DATA` | `HUMAN_RESPONSE_REQUIRED` | No approved plan/procedure, no trustworthy location, or unresolved start node |
| `R10_PROHIBITED_ACTION` | `FOLLOW_SHELTER_PROCEDURE` or `HUMAN_RESPONSE_REQUIRED` | Approved procedure says evacuation is unsafe/shelter in place; no approved shelter text means human response |
| `R30_REFUGE_PROCEDURE` | `MOVE_TO_DESIGNATED_REFUGE` | Physical assistance is required, the approved procedure directs the person to refuge while awaiting assistance, and an approved refuge route is eligible |
| `R20_ASSISTANCE_REQUIRED` | `EVACUATE_WITH_ASSISTANCE` | Physical assistance is required and an eligible route exists but no eligible refuge route applies |
| `R40_ACCESSIBLE_ROUTE` | `EVACUATE_INDEPENDENTLY` | No physical-assistance requirement and an approved, accessible, hazard-free route exists |
| `R50_NO_SAFE_ROUTE` | `FOLLOW_SHELTER_PROCEDURE` or `HUMAN_RESPONSE_REQUIRED` | No eligible route (including for an assistance-required occupant); approved shelter procedure wins, otherwise escalate |
| `R90_DEFAULT_UNCERTAIN` | `HUMAN_RESPONSE_REQUIRED` | Anything not explicitly covered by an approved rule |

### Decision safety rules

1. The engine never calls an LLM, a prompt builder, or an external safety service.
2. Unknown hazards and unverified edges are uncertainty, not permission.
3. The engine may not invent instructions, destinations, or distances not present in the approved plan/procedure.
4. Ordinary lifts are never used during fires. Lifts are excluded from all operational routes in this increment.
5. Inappropriate staircases are excluded through edge accessibility flags and procedure policy.
6. A mapping route being present is not proof of physical safety; every guidance screen includes the standard supplement-to-official-procedures notice.
7. Every result is written to `GUIDANCE_DECISION_AUDITS` with a snapshot of the inputs and hashes.

### Dynamic recalculation

When a hazard event activates:

1. The target node/edge is added to the routing context as unavailable; persisted approved graph data is not rewritten.
2. The active route is superseded, never silently overwritten.
3. The decision engine and routing service run again with the same deterministic inputs plus the new hazard.
4. On success, a new route version is persisted, realtime notification is emitted, and the individual screen announces the change through a live region.
5. On failure, the session moves to `ESCALATED` and stays there even when an assistance request is created or updated; the approved refuge/shelter procedure is shown when applicable, and responders are notified. No assisted evacuation is claimed when no safe route exists.
6. The old route remains in history for audit and cannot be selected for new guidance.

---

## 8. Safety invariants

These invariants are enforced in services, not only in the UI:

1. **Approved plans only.** Operational guidance requires an `APPROVED` plan version and a matching `approved_graph_sha256`.
2. **Uploaded plans are untrusted.** File validation, admin verification, and explicit approval are required; no OCR or AI inference is used to infer safety.
3. **Unknown is unsafe.** `hazardStatus = UNKNOWN` and unverified graph data are excluded.
4. **Filter before optimize.** Routing eligibility is decided before Dijkstra.
5. **No LLM safety decisions.** AI formatting is a separate, labelled, validated feature with no access to the decision engine.
6. **No lift use in fires.** Ordinary lifts are excluded; future evacuation lifts require a separate certified-data feature.
7. **No inappropriate stairs.** Wheelchair/mobility requirements and procedure policy exclude unsuitable stair edges.
8. **Provenance is visible.** Every guidance screen shows `LIVE`, `MANUALLY_REPORTED`, or `LAST_KNOWN`; the demo never claims `LIVE`.
9. **Manual SOS always remains.** Guidance never removes the existing SOS/escalation path.
10. **Audit everything.** Decisions, route changes, and escalations are append-only.
11. **Digital confirmation is not physical proof.** Responder confirmation records a workflow state, not verified evacuation.
12. **Simulation is labelled.** Simulated alarms, hazards, and sensors are visibly marked and never described as real hardware detection.

---

## 9. Security model

- **Stateless JWT authentication.** `JwtAuthenticationFilter` reads `Authorization: Bearer <token>` and loads the user through `Salama AccessUserDetailsService`.
- **Password hashing.** `BCryptPasswordEncoder` only.
- **Roles as authorities.** `ROLE_ADMIN`, `ROLE_RESPONDER`, `ROLE_INDIVIDUAL`.
- **Deny by default.** Only health, register, login, Swagger, WebSocket handshake, and `/error` are public.
- **Role rules.**
  - Floor-plan upload, editing, approval, procedure approval, simulated sensor injection, and hazard injection require `ADMIN` and ownership of the building.
  - Draft graph reads require `ADMIN`; operational graph and guidance reads require an authorized participant in the incident.
  - Guidance session writes are system/orchestrator or `ADMIN`/`RESPONDER` for recalculation.
  - Assistance request triage remains `ADMIN`/`RESPONDER`; individuals may only read their own requests.
- **Self-registration remains unprivileged.** It always creates `INDIVIDUAL`. Privileged accounts are bootstrap/demo-provisioned.
- **File security.**
  - Multipart size and content type are capped.
  - Extension, MIME header, and magic bytes must agree (`%PDF`, PNG signature, JPEG `FFD8`).
  - Storage keys are generated UUIDs; original filenames are metadata only and never used as paths.
  - Files are streamed only through authenticated endpoints; no static public directory is exposed.
- **Secret hygiene.** JWT secret length is enforced; provider keys are server-only.
- **STOMP authentication.** CONNECT carries the JWT. Global-topic subscription authorization remains a known limitation; polling remains authoritative.
- **Approved-source boundary.** The AI endpoint still accepts only a building ID and reads persisted approved text. New guidance endpoints never accept free-form safety instructions from clients.

---

## 10. Real-time design

The existing STOMP broker and after-commit bridge are retained.

| Method | Destination | Use |
| --- | --- | --- |
| `publishGlobal(payload)` | `/topic/emergencies` | Global feed consumed by the SPA |
| `publishToIncident(id, payload)` | `/topic/incidents/{id}` | Incident timeline, guidance, hazard events |
| `publishToBuilding(id, payload)` | `/topic/buildings/{id}/incidents` | Building-wide feed |
| `publishToUser(username, payload)` | `/queue/notifications` | Personal guidance and assistance updates |

New event types:

- `FLOOR_PLAN_APPROVED`
- `SENSOR_EVENT_VALIDATED`
- `GUIDANCE_SESSION_CREATED`
- `GUIDANCE_ROUTE_UPDATED`
- `GUIDANCE_ESCALATED`
- `HAZARD_ACTIVATED`
- `HAZARD_CLEARED`

Guidance and hazard events are emitted through `RealtimeEventService` and published after commit. They do **not** add extra `INCIDENT_UPDATES` rows during activation, so the existing timeline/event-count tests remain valid. The authoritative UI state always comes from persisted REST summaries; WebSocket payloads are notifications only.

---

## 11. API surface

### Mapping and approval (admin)

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/admin/floor-plans` | Multipart upload of PDF/PNG/JPG |
| `GET` | `/api/v1/floor-plans/{id}` | Plan metadata |
| `GET` | `/api/v1/floor-plans/{id}/file` | Authenticated file stream |
| `GET` | `/api/v1/floors/{floorId}/floor-plans` | Plan versions for a floor |
| `POST` | `/api/v1/admin/floor-plans/{id}/nodes` | Create/update marker or graph node |
| `PUT` | `/api/v1/admin/nodes/{id}` | Update node properties |
| `DELETE` | `/api/v1/admin/nodes/{id}` | Remove node from draft plan |
| `POST` | `/api/v1/admin/floor-plans/{id}/edges` | Connect nodes |
| `PUT` | `/api/v1/admin/edges/{id}` | Update edge distance, accessibility, verification, hazard, approval |
| `DELETE` | `/api/v1/admin/edges/{id}` | Remove edge from draft plan |
| `POST` | `/api/v1/admin/floor-plans/{id}/verify` | Record verification checklist |
| `POST` | `/api/v1/admin/floor-plans/{id}/approve` | Approve plan version and graph hash |
| `GET` | `/api/v1/floors/{floorId}/navigation-graph` | Draft for admin; approved graph for operational users |
| `GET` / `POST` / `PUT` | `/api/v1/admin/buildings/{buildingId}/procedures` | Structured approved procedures |

### Sensors and hazards

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/emergencies/simulated-fire` | Simulated fire alarm activation, labelled `SIMULATED` |
| `POST` | `/api/v1/sensor-events` | Generic simulated sensor/user/security event intake |
| `GET` | `/api/v1/emergencies/{id}/sensor-events` | Correlated event list |
| `POST` | `/api/v1/admin/hazards` | Inject simulated hazard on node/edge |
| `POST` | `/api/v1/admin/hazards/{id}/clear` | Clear hazard; does not auto-reroute |

### Guidance

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/guidance/sessions/{id}` | Own session for individual; any for admin/responder |
| `GET` | `/api/v1/emergencies/{id}/guidance-sessions` | All sessions for an incident |
| `GET` | `/api/v1/responder/guidance-sessions` | Responder queue |
| `POST` | `/api/v1/guidance/sessions/{id}/recalculate` | Authorized recalculation after hazard/update |
| `POST` | `/api/v1/guidance/sessions/{id}/sos` | Manual escalation with provenance |
| `GET` | `/api/v1/guidance/sessions/{id}/audit` | Append-only decision history |

API conventions remain JSON for all non-file endpoints, ISO-8601 UTC timestamps, plural resource names, and the shared error shape. Multipart upload is the only content-type exception. New DTOs are named and additive; existing positional request records are not modified.

---

## 12. Frontend design

### New routes

| Route | Audience | Purpose |
| --- | --- | --- |
| `/admin/buildings/:buildingId/floor-plans/:planId/editor` | Admin | Marker placement, graph editing, approval |
| `/emergencies/:incidentId/guidance/:sessionId` | Individual | Extremely simple emergency guidance screen |
| `/responder/guidance` | Responder/Admin | Guidance sessions and assistance requests |

Existing routes and role guards remain intact; new routes reuse `ProtectedRoute` and `AppLayout`.

### Components and behaviour

- `FloorPlanCanvas` renders PDF/image plans with a normalized SVG overlay. Marker and route coordinates are multiplied by the container size at render time; no screen pixel values are stored.
- `FloorPlanEditor` provides a marker palette for all required marker types, click-to-place and drag-to-move, connect mode for edges, node/edge property panels, verification checklists, and approval action.
- `GuidancePage` is text-first and accessibility-first:
  - emergency type and status;
  - floor and reported location with provenance badge;
  - one recommended action in large high-contrast text;
  - floor-plan route overlay;
  - numbered `GuidanceRouteSteps`;
  - designated exit/refuge;
  - warnings and procedure notice;
  - audio playback via speech synthesis;
  - always-visible SOS button;
  - live-region announcements for route changes.
- `HazardControlPanel` is admin-only and labels every injection `SIMULATED`.
- `ResponderGuidancePage` shows session outcome, decision rule, route version, location provenance, requirements, refuge/procedure snapshot, and links to the existing assistance-request workflow.
- AI-assisted instructions remain a separate optional panel and are never presented as the decision source.

The existing accessibility settings (text scale, high contrast, reduced motion, large targets) apply to all new screens. Guidance screens must remain usable at 200% zoom and with keyboard-only navigation.

---

## 13. Demo seed architecture

`DemoDataInitializer` remains idempotent, disabled in `test` and `prod`, and labelled `SIMULATED / UNVERIFIED`. The extended seed adds:

1. Zetech University – Main Building with floors `0`, `1`, and `3` only.
2. One approved PNG/JPG floor plan for floor 3 with normalized viewBox and seeded nodes/edges:
   - rooms, corridors, junctions;
   - emergency and accessible exits;
   - refuge area and assembly point;
   - staircase and restricted-area markers;
   - approved accessible route and an alternative route.
3. An approved `FIRE` procedure with assisted-evacuation, refuge, shelter, and prohibited-action text.
4. Three third-floor occupants with `MANUALLY_REPORTED` normalized locations derived from the legacy coordinates `(240,180)`, `(430,260)`, and `(560,420)` in the `800×590` illustrative space:
   - Amina: `WHEELCHAIR_ASSISTANCE`, `MOBILITY_ASSISTANCE`, `DESIGNATED_ASSISTANCE`;
   - Brian: `VISUAL_ALERTS`;
   - Chloe: `AUDIO_INSTRUCTIONS`.
5. Five demo accounts: `admin@zetech.demo`, `responder@zetech.demo`, `amina.otieno@zetech.demo`, `brian.kimani@zetech.demo`, `chloe.mwangi@zetech.demo`, password `Demo123!`.
6. A simulated fire activation and simulated hazard on a route edge for the live demo script.

The demonstration sequence is:

1. Admin uploads a plan.
2. Admin places markers and connects the graph.
3. Admin verifies and approves the plan and procedure.
4. Occupants are identified with explicit provenance.
5. Simulated fire activates with source `SIMULATED_FIRE_ALARM`.
6. Decision engine evaluates each occupant deterministically.
7. Brian/Chloe receive independent accessible-route guidance when eligible.
8. Amina receives assisted/refuge guidance and an assistance request.
9. A simulated hazard blocks a route edge.
10. The system recalculates an approved alternative or escalates.
11. Dashboards display guidance sessions, audit decisions, hazards, and assistance requests.

Every screen in the demo includes the notice that this is a simulation supplementing official procedures.

---

## 14. Testing strategy

### Backend unit tests

- `EvacuationDecisionEngineTest`: all five outcomes, rule precedence, no-LLM assertion, unknown-data escalation.
- `EvacuationRoutingServiceTest`: Dijkstra correctness, deterministic tie-break, hazard/blocked/unverified/inaccessible filtering, no lift in fire, no inappropriate stairs.
- `FloorPlanApprovalServiceTest`: rejects missing verification, unknown hazards, unapproved edges, hash mismatch; approves valid version and archives previous.
- `SensorEventServiceTest`: simulated labelling, validation rules, duplicate suppression, incident correlation.
- `GuidanceOrchestratorTest`: session creation, audit rows, assistance generation, hazard recalculation, escalation when no route.
- Existing `AssistanceRequestServiceTest` constructor and behaviour remain unchanged.

### Backend integration tests

- Multipart upload validates PDF/PNG/JPG and rejects mismatched magic bytes or oversized files.
- Graph CRUD and approval endpoints enforce role/ownership and operational approved-only reads.
- Simulated fire → guidance sessions → hazard block → recalculation/escalation persists the expected audit trail.
- Existing activation/workflow tests still pass without changed timeline/event counts.

### Frontend and acceptance

- `npm run build` must pass TypeScript and Vite checks.
- `npm run verify:api` gains checks for upload, approval, graph reads, simulated activation, guidance, hazard recalculation, and responder update.
- `npm run verify:browser` gains checks for upload/editor/approval, guidance screen accessibility, provenance badge, audio control, SOS, hazard-triggered route change, and responder dashboard. Reduced-motion and live-region checks remain.

No test may assert that a simulated event is real detection or that an LLM produced a safety decision.

---

## 15. Configuration additions

| Variable | Default | Purpose |
| --- | --- | --- |
| `SALAMA_ACCESS_FLOOR_PLAN_DIR` | `/tmp/salama-access/floor-plans` | Local storage root for uploaded plans |
| `SALAMA_ACCESS_FLOOR_PLAN_MAX_BYTES` | `15728640` | Maximum upload size (15 MiB) |
| `SALAMA_ACCESS_FLOOR_PLAN_PDF_RENDER_DPI` | `110` | Hint for PDF canvas rendering |
| `SALAMA_ACCESS_GUIDANCE_ENABLED` | `true` outside `test` | Enable guidance orchestration on activation |
| `SALAMA_ACCESS_SENSOR_MODE` | `SIMULATED` | Only simulated intake in this increment |
| `SALAMA_ACCESS_DEMO_GUIDANCE_ENABLED` | `true` | Seed the extended demo graph/hazard scenario |

Existing variables (`DB_*`, `JWT_*`, `CORS_ALLOWED_ORIGINS`, bootstrap accounts, `SALAMA_ACCESS_DEMO_*`, `SALAMA_ACCESS_AI_*`, `VITE_*`) are unchanged.

The `prod` profile still uses `ddl-auto: validate` and never seeds demo data. Because no migration tool is present, schema changes must be migrated before shared deployment. Local/demo verification continues on H2 in MySQL compatibility mode because MySQL credentials are unavailable in this environment.

---

## 16. Implementation change map and verification snapshot

This is the file-level map of the implementation as landed, followed by the verification snapshot for this increment:

### Backend additions

- Entities: `FloorPlan`, `NavigationNode`, `NavigationEdge`, `EvacuationProcedure`, `SensorEvent`, `HazardEvent`, `OccupantLocation`, `GuidanceSession`, `GuidanceRoute`, `GuidanceStep`, `GuidanceDecisionAudit`.
- Enums: `FloorPlanStatus`, `FloorPlanFileType`, `NavigationNodeType`, `ConnectionType`, `VerificationStatus`, `ApprovalStatus`, `HazardStatus`, `HazardType`, `ActivationSource`, `SensorSource`, `SensorEventStatus`, `LocationProvenance`, `GuidanceOutcome`, `GuidanceSessionStatus`, `ProcedureStatus`, `AssistanceRequestSource`.
- Repositories for all new root entities; queries indexed by floor, plan, incident, user, and active status.
- Services: `FloorPlanStorageService`, `FloorPlanService`, `NavigationGraphService`, `EvacuationRoutingService`, `EvacuationProcedureService`, `SensorEventService`, `HazardEventService`, `EvacuationDecisionEngine`, `GuidanceOrchestrator`, `GuidanceAuditService`, `GuidanceAssistanceService`.
- Controllers: `FloorPlanController`, `NavigationController`, `ProcedureController`, `SensorEventController`, `GuidanceController`.
- Additive fields to `EmergencyIncident`, `AssistanceRequest`, and demo seeder; no positional DTO or existing service constructor changes.

### Frontend additions

- Services/types for floor plans, navigation graph, procedures, sensors/hazards, and guidance.
- Components: `FloorPlanCanvas`, `FloorPlanEditor`, `GuidanceRouteSteps`, `HazardControlPanel`, `ApprovedFloorPlanPanel`.
- Pages/routes: `GuidancePage`, `ResponderGuidancePage`, and the floor-plan editor route (with `planId = new` for uploads).
- Services: `floorPlans.ts`, `navigation.ts`, `procedures.ts`, `sensorEvents.ts`, `hazards.ts`, `guidance.ts`.
- Extended: `BuildingDetailPage`, `IndividualDashboard`, `ResponderDashboard`, `EmergencyDetailPage`, `App.tsx`, and acceptance scripts.

### Documentation

- `docs/API.md`: all new endpoints, DTO fields, enums, multipart rules, and guidance response shape.
- `README.md`: feature overview, safety notice, demo walkthrough, and account list.
- `backend/.env.example` and `frontend/.env.example`: new variables.
- `docs/IMPLEMENTATION_PLAN.md`: updated sequencing and acceptance checklist.

### Verification snapshot (this increment)

- Backend: `cd backend && mvn test` — **53 tests, 0 failures, 0 errors**. The `test` profile sets `salama-access.guidance.enabled=false` so existing activation timeline/WebSocket event counts are preserved.
- Frontend: `cd frontend && npm run build` — **passed** (TypeScript check plus Vite bundle).
- Acceptance scripts: `node --check acceptance.mjs` and `node --check browser-acceptance.mjs` — **passed**.
- Live `npm run verify:api` — **65/65 checks passed** (REST + STOMP).
- Live `npm run verify:browser` — **50/50 checks passed** (CDP browser workflow).
- Demo seed on a local/default start: one approved floor-3 plan with a navigation graph, one approved `FIRE` procedure, three `MANUALLY_REPORTED` occupant locations, and one simulated hazard on a route edge. **No incident is activated at startup**; an administrator activates a labelled simulated fire through the API or UI, after which resident guidance screens are reachable from the dashboards.
- Every seeded sensor event, hazard, plan, location, and route is **SIMULATED / UNVERIFIED**. No real sensors are integrated, and no LLM makes a safety decision.

---

## 17. Deliberate non-goals

- No real sensor hardware detection. Only simulated sensor/fire/hazard events are implemented and labelled.
- No LLM-generated evacuation routes, outcomes, or instructions. AI remains a separate formatting feature.
- No claim that a mapped route is guaranteed safe or that digital confirmation proves physical evacuation.
- No automatic use of ordinary lifts during fires.
- No automatic rerouting through unverified or unknown graph data.
- No per-subscriber STOMP authorization; polling remains authoritative.
- No live MySQL verification in this environment (H2 in MySQL compatibility mode is used locally and in tests).
- No database migration tool yet; add Flyway or Liquibase before shared deployment.
- No password reset, email verification, refresh tokens, token revocation, SMS, push, or external responder integrations.
- No pagination on collection endpoints yet.

These are sequenced in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md). The platform is decision support for qualified responders and official procedures, not an autonomous emergency authority.
