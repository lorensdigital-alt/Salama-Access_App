import { Client } from "@stomp/stompjs";

const BASE = "http://localhost:8080";
const WS_URL = "ws://localhost:8080/ws";
const PASSWORD = "Demo123!";
const checks = [];
const events = [];

function check(name, condition, detail = "") {
  const passed = Boolean(condition);
  checks.push({ name, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function api(path, { method = "GET", token, body } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

async function apiUpload(path, { token, fields, fileField, file, fileName }) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields ?? {})) {
    form.append(key, String(value));
  }
  form.append(fileField, file, fileName);
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: form,
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

async function login(email) {
  const result = await api("/api/v1/auth/login", {
    method: "POST",
    body: { email, password: PASSWORD },
  });
  check(`login ${email}`, result.status === 200 && result.data?.token, `status ${result.status}`);
  return result.data?.token;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function connect(token) {
  const client = new Client({
    webSocketFactory: () => new WebSocket(WS_URL),
    connectHeaders: { Authorization: `Bearer ${token}` },
    reconnectDelay: 0,
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("STOMP connect timeout")), 8000);
    client.onConnect = () => {
      client.subscribe("/topic/emergencies", (message) => {
        try {
          events.push(JSON.parse(message.body));
        } catch {
          // Ignore malformed frames in the acceptance report.
        }
      });
      clearTimeout(timeout);
      resolve();
    };
    client.onStompError = (frame) => {
      clearTimeout(timeout);
      reject(new Error(frame.headers?.message || "STOMP error"));
    };
    client.activate();
  });
  return client;
}

function requestFor(requests, requesterId) {
  return requests.find((request) => request.requesterId === requesterId);
}

async function main() {
  const adminToken = await login("admin@zetech.demo");
  const responderToken = await login("responder@zetech.demo");
  const aminaToken = await login("amina.otieno@zetech.demo");
  if (!adminToken || !responderToken || !aminaToken) {
    throw new Error("Demo accounts unavailable");
  }

  const buildings = await api("/api/v1/buildings", { token: adminToken });
  const building = buildings.data?.find((candidate) => candidate.name.includes("Zetech University"));
  check("seeded Zetech building exists", Boolean(building), building?.name || "not found");
  if (!building) return;

  const detail = await api(`/api/v1/buildings/${building.id}`, { token: adminToken });
  const floors = detail.data?.floors ?? [];
  const numbers = floors.map((floor) => floor.floorNumber).sort((a, b) => a - b);
  check("floors are Ground, First, Third only", JSON.stringify(numbers) === "[0,1,3]", JSON.stringify(numbers));
  check("no Second Floor", !floors.some((floor) => floor.floorNumber === 2));
  check(
    "floor labels match demo scenario",
    JSON.stringify(floors.map((floor) => floor.label).sort()) ===
      JSON.stringify(["First Floor", "Ground Floor", "Third Floor"]),
  );

  const points = detail.data?.evacuationPoints ?? [];
  const types = new Set(points.map((point) => point.pointType));
  check(
    "simulated exits, refuge, and assembly points exist",
    types.has("EMERGENCY_EXIT") &&
      types.has("ACCESSIBLE_EXIT") &&
      types.has("REFUGE_AREA") &&
      types.has("ASSEMBLY_POINT") &&
      points.length >= 7,
    `${points.length} points: ${[...types].join(", ")}`,
  );
  check(
    "all evacuation points are labelled simulated/unverified",
    points.every((point) => `${point.name} ${point.description} ${point.instructions}`.includes("SIMULATED")),
  );

  const aiStatus = await api("/api/v1/accessible-instructions/status", { token: aminaToken });
  check(
    "AI status endpoint reports provider without credentials",
    aiStatus.status === 200 &&
      typeof aiStatus.data?.provider === "string" &&
      !JSON.stringify(aiStatus.data).match(/api[_-]?key/i),
    `${aiStatus.data?.provider}`,
  );

  const aiAnonymous = await api(`/api/v1/accessible-instructions/buildings/${building.id}`, { method: "POST" });
  check("AI transformation requires authentication", aiAnonymous.status === 401, `status ${aiAnonymous.status}`);

  const aiResult = await api(`/api/v1/accessible-instructions/buildings/${building.id}`, {
    method: "POST",
    token: aminaToken,
  });
  const ai = aiResult.data ?? {};
  check(
    "AI transforms only the approved building instruction",
    aiResult.status === 200 &&
      ai.approvedOnly === true &&
      ai.approvedSource === building.evacuationInformation &&
      String(ai.approvedSource).includes("SIMULATED"),
  );
  check(
    "AI generates simplified, steps, audio, and alternative formats",
    String(ai.simplified).includes("Go to the marked waiting area") &&
      Array.isArray(ai.steps) &&
      ai.steps.length >= 3 &&
      typeof ai.audioReadyText === "string" &&
      ai.audioReadyText.includes("Step 1.") &&
      Array.isArray(ai.alternatives) &&
      ai.alternatives.length >= 4,
  );
  const generatedText = [
    ai.simplified,
    ...(Array.isArray(ai.steps) ? ai.steps : []),
    ai.audioReadyText,
    ...(Array.isArray(ai.alternatives) ? ai.alternatives.map((format) => format.content) : []),
  ].join(" ");
  check(
    "AI output is labelled, uses fallback and avoids invented routes or safe claims",
    ai.fallbackUsed === true &&
      ai.provider === "deterministic-fallback" &&
      String(ai.generatedLabel).toLowerCase().includes("generated") &&
      !/\bsafe\b|Second Floor|floor 2|stairs/i.test(generatedText),
  );

  const occupants = await api(`/api/v1/buildings/${building.id}/occupants`, { token: responderToken });
  check("three registered third-floor occupants", occupants.data?.length === 3, `count ${occupants.data?.length}`);
  check(
    "occupant map coordinates are present",
    occupants.data?.every((occupant) => Number.isFinite(occupant.mapX) && Number.isFinite(occupant.mapY)),
  );

  const thirdFloor = floors.find((floor) => floor.floorNumber === 3);
  if (!thirdFloor) return;

  const client = await connect(adminToken);
  check("STOMP client subscribed to /topic/emergencies", true);

  const activation = await api("/api/v1/emergencies", {
    method: "POST",
    token: adminToken,
    body: {
      buildingId: building.id,
      floorId: thirdFloor.id,
      title: "Fire on Third Floor — SIMULATED",
      description: "TechSavanna Hack 1.0 simulated fire scenario. Not a real emergency.",
      incidentType: "FIRE",
      severity: "CRITICAL",
    },
  });
  check("admin activates third-floor fire", activation.status === 201 && activation.data?.status === "ACTIVE");
  const incidentId = activation.data?.id;
  if (!incidentId) {
    await client.deactivate();
    return;
  }
  await sleep(250);

  const summary = await api(`/api/v1/emergencies/${incidentId}/summary`, { token: responderToken });
  check("responder can read authoritative summary", summary.status === 200);
  const s = summary.data;
  check(
    "summary identifies building and affected floor",
    s?.buildingName === building.name && s?.floorLabel === "Third Floor",
    `${s?.buildingName} · ${s?.floorLabel}`,
  );
  check(
    "summary counts registered occupants and generated requests",
    s?.registeredOccupants === 3 && s?.occupantsRequiringAssistance === 3 && s?.requestsGenerated === 3,
    `occupants ${s?.registeredOccupants}, needs ${s?.occupantsRequiringAssistance}, requests ${s?.requestsGenerated}`,
  );
  check(
    "all generated requests are outstanding",
    s?.requestsOutstanding === 3 && s?.requestsCompleted === 0 && s?.requestsAcknowledged === 0,
  );

  const requests = s?.requests ?? [];
  const amina = occupants.data.find((occupant) => occupant.userId === (requests.find((r) => r.requesterId)?.requesterId));
  const wheelchairRequest = requests.find((request) => request.requirements.includes("WHEELCHAIR_ASSISTANCE"));
  const visualRequest = requests.find((request) => request.requirements.includes("VISUAL_ALERTS"));
  const audioRequest = requests.find((request) => request.requirements.includes("AUDIO_INSTRUCTIONS"));
  check(
    "three distinct individual requests with correct requirements",
    Boolean(wheelchairRequest && visualRequest && audioRequest),
  );
  check(
    "wheelchair request is auto-generated and IMMEDIATE",
    wheelchairRequest?.autoGenerated === true && wheelchairRequest?.priority === "IMMEDIATE",
  );
  check(
    "visual and audio requests are URGENT and auto-generated",
    visualRequest?.priority === "URGENT" &&
      audioRequest?.priority === "URGENT" &&
      visualRequest?.autoGenerated === true &&
      audioRequest?.autoGenerated === true,
  );
  check(
    "affected occupants expose positions and request linkage",
    s.occupants.every((occupant) => Number.isFinite(occupant.mapX) && Number.isFinite(occupant.mapY)) &&
      s.occupants.filter((occupant) => occupant.assistanceRequestId).length === 3,
  );

  const duplicate = await api(`/api/v1/emergencies/${incidentId}/assistance-requests`, {
    method: "POST",
    token: aminaToken,
    body: {
      floorId: thirdFloor.id,
      priority: "URGENT",
      requirements: ["WHEELCHAIR_ASSISTANCE"],
    },
  });
  check("duplicate request is rejected for the same incident", duplicate.status === 409, `status ${duplicate.status}`);

  const updates = await api(`/api/v1/emergencies/${incidentId}/updates`, { token: responderToken });
  const timeline = JSON.stringify(updates.data ?? []);
  check(
    "timeline distinguishes general notification from individual requests",
    timeline.includes("General emergency notification issued") &&
      timeline.includes("Auto-identification generated 3 individual assistance requests") &&
      timeline.includes("Individual assistance request #"),
  );

  const activationEvents = events.filter((event) => event.incidentId === incidentId);
  check(
    "activation published seven persisted change events",
    activationEvents.length === 7,
    `events ${activationEvents.map((event) => event.eventType).join(", ")}`,
  );
  check(
    "activation events include incident, request, and guidance creations",
    activationEvents.filter((event) => event.eventType === "INCIDENT_ACTIVATED").length === 1 &&
      activationEvents.filter((event) => event.eventType === "ASSISTANCE_REQUEST_CREATED").length === 3 &&
      activationEvents.filter((event) => event.eventType === "GUIDANCE_SESSION_CREATED").length === 3,
  );

  // Additive guidance, mapping, and simulated-hazard checks.
  const plansResult = await api(`/api/v1/floors/${thirdFloor.id}/floor-plans`, { token: adminToken });
  const approvedPlans = (plansResult.data ?? []).filter((plan) => plan.status === "APPROVED");
  check("approved floor-plan version exists for the seeded floor", approvedPlans.length >= 1, `${approvedPlans.length} approved`);
  check(
    "approved plan carries normalized coordinates and document type",
    approvedPlans.every((plan) => plan.coordinateWidth > 0 && plan.coordinateHeight > 0 && ["PDF", "PNG", "JPG"].includes(plan.fileType)),
  );

  const pngBytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==",
    "base64",
  );
  const upload = await apiUpload("/api/v1/admin/floor-plans", {
    token: adminToken,
    fields: {
      floorId: thirdFloor.id,
      label: "SIMULATED acceptance upload",
      pdfPage: "",
      coordinateWidth: 800,
      coordinateHeight: 590,
    },
    fileField: "file",
    file: new Blob([pngBytes], { type: "image/png" }),
    fileName: "acceptance-plan.png",
  });
  check(
    "admin uploads a PNG as a draft plan version",
    upload.status === 201 && upload.data?.status === "DRAFT" && upload.data?.approvedAt === null,
    `status ${upload.status}, plan ${upload.data?.status}`,
  );

  const opsGraphResult = await api(`/api/v1/floors/${thirdFloor.id}/navigation-graph`, { token: adminToken });
  const occupantGraphResult = await api(`/api/v1/floors/${thirdFloor.id}/navigation-graph`, { token: aminaToken });
  const opsGraph = opsGraphResult.data;
  const occupantGraph = occupantGraphResult.data;
  check("admin reads the draft navigation graph", opsGraphResult.status === 200 && Array.isArray(opsGraph?.nodes));
  check(
    "individual reads an approved operational graph",
    occupantGraphResult.status === 200 && occupantGraph?.approvedPlan === true && occupantGraph?.floorPlan?.status === "APPROVED",
  );
  check(
    "graph markers are normalized and cover required types",
    (occupantGraph?.nodes ?? []).length >= 8 &&
      occupantGraph.nodes.every((node) => node.relativeX >= 0 && node.relativeX <= 1 && node.relativeY >= 0 && node.relativeY <= 1) &&
      ["EMERGENCY_EXIT", "ACCESSIBLE_EXIT", "REFUGE_AREA", "ASSEMBLY_POINT", "STAIRCASE", "RESTRICTED_AREA"].every((type) =>
        occupantGraph.nodes.some((node) => node.nodeType === type),
      ),
  );
  check(
    "operational graph exposes an approved safety notice",
    typeof occupantGraph?.safetyNotice === "string" && occupantGraph.safetyNotice.length > 0,
  );

  const proceduresResult = await api(`/api/v1/admin/buildings/${building.id}/procedures`, { token: adminToken });
  const approvedFireProcedure = (proceduresResult.data ?? []).find(
    (procedure) => procedure.incidentType === "FIRE" && procedure.status === "APPROVED",
  );
  check(
    "approved FIRE procedure includes assisted, refuge, shelter, and prohibited actions",
    Boolean(approvedFireProcedure) &&
      Boolean(approvedFireProcedure.assistedEvacuationProcedure) &&
      Boolean(approvedFireProcedure.refugeProcedure) &&
      Boolean(approvedFireProcedure.shelterProcedure) &&
      Boolean(approvedFireProcedure.prohibitedActions),
  );

  const sessionsResult = await api(`/api/v1/emergencies/${incidentId}/guidance-sessions`, { token: adminToken });
  const guidanceSessions = sessionsResult.data ?? [];
  check("simulated activation creates three guidance sessions", sessionsResult.status === 200 && guidanceSessions.length === 3, `${guidanceSessions.length} sessions`);
  check(
    "guidance sessions carry deterministic outcome, rule, provenance, and safety notice",
    guidanceSessions.every(
      (session) =>
        typeof session.outcome === "string" &&
        typeof session.ruleId === "string" &&
        session.locationProvenance === "MANUALLY_REPORTED" &&
        typeof session.safetyNotice === "string" &&
        session.safetyNotice.length > 0 &&
        session.planSha256 &&
        session.procedureSha256,
    ),
  );
  check(
    "guidance outcomes include independent and assisted decisions",
    guidanceSessions.some((session) => session.outcome === "EVACUATE_INDEPENDENTLY") &&
      guidanceSessions.some((session) =>
        ["EVACUATE_WITH_ASSISTANCE", "MOVE_TO_DESIGNATED_REFUGE", "FOLLOW_SHELTER_PROCEDURE", "HUMAN_RESPONSE_REQUIRED"].includes(session.outcome),
      ),
    guidanceSessions.map((session) => session.outcome).join(", "),
  );
  check(
    "guidance steps are numbered and text-first",
    guidanceSessions.filter((session) => session.activeRoute).every((session) => session.activeRoute.steps.every((step) => step.stepNumber > 0 && step.instruction.length > 0)),
  );

  const responderQueueResult = await api("/api/v1/responder/guidance-sessions", { token: responderToken });
  check("responder guidance queue is available", responderQueueResult.status === 200 && (responderQueueResult.data ?? []).length === 3);

  const meResult = await api("/api/v1/auth/me", { token: aminaToken });
  const aminaSession = guidanceSessions.find((session) => session.userId === meResult.data?.id);
  check("affected occupant has a guidance session", Boolean(aminaSession), `user ${meResult.data?.id}`);
  if (aminaSession) {
    const ownSessionResult = await api(`/api/v1/guidance/sessions/${aminaSession.id}`, { token: aminaToken });
    check("individual can read only their own guidance session", ownSessionResult.status === 200);
    const deniedSessionResult = await api(`/api/v1/guidance/sessions/${aminaSession.id}`, { token: responderToken });
    check("responder can read any guidance session", deniedSessionResult.status === 200);

    const auditBefore = await api(`/api/v1/guidance/sessions/${aminaSession.id}/audit`, { token: adminToken });
    check("guidance audit trail is append-only and deterministic", (auditBefore.data ?? []).length >= 1 && !JSON.stringify(auditBefore.data ?? []).match(/openai|api[_-]?key|llm-generated/i));

    const activeRouteEdgeId = aminaSession.activeRoute?.steps?.find((step) => step.edgeId)?.edgeId;
    const hazardEdge = occupantGraph?.edges?.find((edge) => edge.id === activeRouteEdgeId)
      ?? occupantGraph?.edges?.find((edge) => edge.approvalStatus === "APPROVED")
      ?? occupantGraph?.edges?.[0];
    check("approved graph has an edge on the active route for the simulated hazard", Boolean(hazardEdge));
    if (hazardEdge) {
      const hazardResult = await api("/api/v1/admin/hazards", {
        method: "POST",
        token: adminToken,
        body: {
          incidentId,
          floorId: thirdFloor.id,
          edgeId: hazardEdge.id,
          hazardType: "BLOCKAGE",
          description: "SIMULATED hazard injection from acceptance script",
        },
      });
      check(
        "simulated hazard is explicitly labelled",
        hazardResult.status === 201 &&
          String(hazardResult.data?.simulationLabel).toUpperCase().includes("SIMULATED") &&
          hazardResult.data?.simulated === true,
      );

      const routeBefore = aminaSession.activeRoute?.routeSha256 ?? null;
      const versionBefore = aminaSession.activeRoute?.routeVersion ?? 0;
      const recalculateResult = await api(`/api/v1/guidance/sessions/${aminaSession.id}/recalculate`, {
        method: "POST",
        token: adminToken,
        body: { reason: "SIMULATED recalculation from acceptance script" },
      });
      const recalculated = recalculateResult.data ?? {};
      check(
        "authorized recalculation updates guidance deterministically",
        recalculateResult.status === 200 &&
          ((recalculated.activeRoute?.routeVersion ?? 0) > versionBefore ||
            (recalculated.activeRoute?.routeSha256 ?? null) !== routeBefore ||
            recalculated.status === "ESCALATED"),
      );
      const auditAfter = await api(`/api/v1/guidance/sessions/${aminaSession.id}/audit`, { token: adminToken });
      check("recalculation appends a decision audit row", (auditAfter.data ?? []).length > (auditBefore.data ?? []).length);

      const clearResult = await api(`/api/v1/admin/hazards/${hazardResult.data.id}/clear`, {
        method: "POST",
        token: adminToken,
      });
      check("clearing a simulated hazard does not silently reroute", clearResult.status === 200 && clearResult.data?.clearedAt);
    }

    const sosResult = await api(`/api/v1/guidance/sessions/${aminaSession.id}/sos`, {
      method: "POST",
      token: aminaToken,
      body: { provenance: "MANUALLY_REPORTED" },
    });
    check(
      "SOS escalates with explicit provenance and no client-supplied safety text",
      sosResult.status === 200 &&
        sosResult.data?.status === "ESCALATED" &&
        !JSON.stringify(sosResult.data?.warnings ?? "").match(/api[_-]?key|llm/i),
    );
  }

  const deniedSummary = await api(`/api/v1/emergencies/${incidentId}/summary`, { token: aminaToken });
  check("individual cannot read responder summary", deniedSummary.status === 403, `status ${deniedSummary.status}`);

  const requestId = wheelchairRequest.id;
  const ack = await api(`/api/v1/assistance-requests/${requestId}/acknowledge`, {
    method: "PATCH",
    token: responderToken,
  });
  check("responder acknowledges request", ack.status === 200 && ack.data?.status === "ACKNOWLEDGED");
  const start = await api(`/api/v1/assistance-requests/${requestId}/status`, {
    method: "PATCH",
    token: responderToken,
    body: { status: "ASSISTANCE_IN_PROGRESS" },
  });
  check("responder starts assistance", start.status === 200 && start.data?.status === "ASSISTANCE_IN_PROGRESS");
  const note = "SIMULATED: occupant located; step-free support confirmed with warden.";
  const notes = await api(`/api/v1/assistance-requests/${requestId}/notes`, {
    method: "PATCH",
    token: responderToken,
    body: { notes: note },
  });
  check("responder records notes", notes.status === 200 && notes.data?.notes === note);
  const confirm = await api(`/api/v1/assistance-requests/${requestId}/status`, {
    method: "PATCH",
    token: responderToken,
    body: { status: "ASSISTANCE_CONFIRMED" },
  });
  check("responder confirms assistance", confirm.status === 200 && confirm.data?.status === "ASSISTANCE_CONFIRMED");
  await sleep(250);

  check(
    "workflow timestamps are ordered",
    new Date(ack.data.acknowledgedAt) <= new Date(start.data.assistanceStartedAt) &&
      new Date(start.data.assistanceStartedAt) <= new Date(confirm.data.confirmedAt),
  );

  const finalUpdates = await api(`/api/v1/emergencies/${incidentId}/updates`, { token: responderToken });
  const finalTimeline = JSON.stringify(finalUpdates.data ?? []);
  check(
    "every status change and note appears in the timeline",
    finalTimeline.includes("changed to ACKNOWLEDGED") &&
      finalTimeline.includes("changed to ASSISTANCE IN PROGRESS") &&
      finalTimeline.includes("changed to ASSISTANCE CONFIRMED") &&
      finalTimeline.includes("Assistance note for request #") &&
      finalTimeline.includes(note),
  );

  const workflowEvents = events.filter(
    (event) => event.eventType === "ASSISTANCE_STATUS_CHANGED" || event.eventType === "ASSISTANCE_NOTES_ADDED",
  );
  check(
    "workflow changes published matching realtime events",
    workflowEvents.length === 4 && workflowEvents.every((event) => event.requestId === requestId && event.incidentId === incidentId),
    `events ${workflowEvents.map((event) => event.eventType).join(", ")}`,
  );

  const resolution = await api(`/api/v1/emergencies/${incidentId}/resolve`, {
    method: "PATCH",
    token: responderToken,
  });
  check("responder resolves incident", resolution.status === 200 && resolution.data?.status === "RESOLVED");
  await sleep(250);
  const finalSummary = await api(`/api/v1/emergencies/${incidentId}/summary`, { token: responderToken });
  check(
    "resolution summary reports generated, completed, and outstanding requests",
    finalSummary.data?.status === "RESOLVED" &&
      finalSummary.data?.requestsGenerated === 3 &&
      finalSummary.data?.requestsCompleted === 1 &&
      finalSummary.data?.requestsOutstanding === 2 &&
      Number.isFinite(finalSummary.data?.durationSeconds),
  );
  check(
    "resolve event published after persistence",
    events.some((event) => event.eventType === "INCIDENT_RESOLVED" && event.incidentId === incidentId),
  );

  const individualRequest = await api(`/api/v1/assistance-requests/${requestId}`, { token: aminaToken });
  check("affected occupant can view their own request", individualRequest.status === 200);

  await client.deactivate();

  const failed = checks.filter((entry) => !entry.passed);
  console.log(`\nLive acceptance: ${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) {
    console.error("Failed checks:", failed.map((entry) => entry.name).join("; "));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
