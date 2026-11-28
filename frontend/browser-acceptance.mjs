const CDP_URL = "http://127.0.0.1:9222";
const APP_URL = "http://localhost:5173";
const results = [];

function check(name, condition, detail = "") {
  const passed = Boolean(condition);
  results.push({ name, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function connect() {
  const targets = await fetch(`${CDP_URL}/json/list`).then((response) => response.json());
  const page = targets.find((target) => target.type === "page");
  if (!page) throw new Error("No Chrome page target");
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  const pending = new Map();
  let nextId = 1;
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  };
  function send(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  return { socket, send };
}

async function evaluate(send, expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    const description = result.exceptionDetails.exception?.description || result.exceptionDetails.text;
    throw new Error(description);
  }
  return result.result.value;
}

async function waitFor(send, expression, timeout = 12000, label = expression) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await evaluate(send, expression);
    if (value) return value;
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function navigate(send, path) {
  await send("Page.navigate", { url: `${APP_URL}${path}` });
  await waitFor(send, `document.readyState === "complete"`, 12000, `page load ${path}`);
}

let activeSocket;

async function main() {
  const { socket, send } = await connect();
  activeSocket = socket;
  await send("Runtime.enable");
  await send("Page.enable");

  // Force a fresh history entry so a prior protected-route redirect cannot supply a stale
  // `location.state.from` and send the test back to a deleted incident after login.
  await evaluate(send, `localStorage.removeItem("salama-access.token"); true`);
  await navigate(send, `/login?acceptance=${Date.now()}`);
  const loginLoaded = await evaluate(send, `document.body.innerText.includes("Sign in to Salama Access")`);
  check("login page renders", loginLoaded);

  await evaluate(
    send,
    `(() => {
      const set = (id, value) => {
        const element = document.getElementById(id);
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        setter.call(element, value);
        element.dispatchEvent(new Event("input", { bubbles: true }));
      };
      set("login-email", "responder@zetech.demo");
      set("login-password", "Demo123!");
      document.querySelector("form").requestSubmit();
      return true;
    })()`,
  );
  await waitFor(send, `location.pathname === "/app/responder"`, 12000, "responder dashboard route");
  check("responder login lands on command center", true);

  const dashboardReady = await waitFor(
    send,
    `document.body.innerText.includes("Active incidents") && document.body.innerText.includes("Response queue")`,
    12000,
    "responder dashboard",
  );
  check("command center renders active incidents and response queue", Boolean(dashboardReady));
  check(
    "WebSocket or polling fallback status is shown",
    await evaluate(send, `document.body.innerText.includes("WebSocket + 8s refresh") || document.body.innerText.includes("Polling 8s fallback")`),
  );

  await evaluate(send, `document.querySelector('[data-testid="accessibility-settings-button"]').click()`);
  await waitFor(send, `document.body.innerText.includes("Accessibility and display")`, 8000, "accessibility dialog");
  check(
    "accessibility settings open from a labelled control",
    await evaluate(
      send,
      `document.querySelector('[data-testid="accessibility-settings-button"]')?.getAttribute("aria-label") === "Open accessibility and display settings"`,
    ),
  );
  await evaluate(
    send,
    `(() => {
      const select = document.getElementById("accessibility-text-scale");
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set;
      setter.call(select, "150");
      select.dispatchEvent(new Event("change", { bubbles: true }));
      document.getElementById("accessibility-high-contrast").click();
      document.getElementById("accessibility-large-targets").click();
      document.getElementById("accessibility-reduce-motion").click();
      return true;
    })()`,
  );
  await waitFor(
    send,
    `document.documentElement.dataset.textScale === "150" && document.documentElement.dataset.highContrast === "true" && document.documentElement.dataset.largeTargets === "true" && document.documentElement.dataset.reduceMotion === "true"`,
    8000,
    "applied accessibility settings",
  );
  check("text resizing, high contrast, larger targets, and reduced motion apply", true);
  check(
    "accessibility settings persist on the device",
    await evaluate(send, `JSON.parse(localStorage.getItem("salama-access.accessibility.settings")).textScale === 150`),
  );
  await evaluate(
    send,
    `(() => { const d = document.querySelector('[role="dialog"]'); [...d.querySelectorAll("button")].find((b) => b.innerText.trim() === "Reset").click(); return true; })()`,
  );
  await waitFor(
    send,
    `document.documentElement.dataset.textScale === "100" && document.documentElement.dataset.highContrast === "false" && document.documentElement.dataset.reduceMotion === "false"`,
    8000,
    "accessibility reset",
  );
  check("accessibility settings can be reset", true);
  await evaluate(
    send,
    `(() => { const d = document.querySelector('[role="dialog"]'); [...d.querySelectorAll("button")].find((b) => b.innerText.trim() === "Done").click(); return true; })()`,
  );
  await waitFor(send, `document.querySelectorAll('[role="dialog"]').length === 0`, 8000, "accessibility dialog close");

  const activation = await evaluate(
    send,
    `(async () => {
      const adminLogin = await fetch("http://localhost:8080/api/v1/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@zetech.demo", password: "Demo123!" }) }).then((r) => r.json());
      const token = adminLogin.token;
      const headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
      const buildings = await fetch("http://localhost:8080/api/v1/buildings", { headers }).then((r) => r.json());
      const building = buildings.find((b) => b.name.includes("Zetech University"));
      const detail = await fetch("http://localhost:8080/api/v1/buildings/" + building.id, { headers }).then((r) => r.json());
      const floor = detail.floors.find((f) => f.floorNumber === 3);
      const response = await fetch("http://localhost:8080/api/v1/emergencies", {
        method: "POST",
        headers,
        body: JSON.stringify({
          buildingId: building.id,
          floorId: floor.id,
          title: "Browser flow — SIMULATED fire",
          description: "SIMULATED browser acceptance scenario.",
          incidentType: "FIRE",
          severity: "CRITICAL",
        }),
      });
      if (!response.ok) return { error: await response.text() };
      const incident = await response.json();
      const responderToken = localStorage.getItem("salama-access.token");
      const responderHeaders = { Authorization: "Bearer " + responderToken, "Content-Type": "application/json" };
      const summary = await fetch("http://localhost:8080/api/v1/emergencies/" + incident.id + "/summary", { headers: responderHeaders }).then((r) => r.json());
      const wheelchair = summary.requests.find((r) => r.requirements.includes("WHEELCHAIR_ASSISTANCE"));
      return {
        incidentId: incident.id,
        title: incident.title,
        buildingId: building.id,
        floorId: floor.id,
        generated: summary.requestsGenerated,
        requestId: wheelchair.id,
      };
    })()`,
  );
  check("browser-driven activation succeeds", Number.isFinite(activation.incidentId), JSON.stringify(activation));
  if (!Number.isFinite(activation.incidentId)) {
    socket.close();
    return;
  }

  await waitFor(
    send,
    `[...document.querySelectorAll("article")].some((a) => a.innerText.includes(${JSON.stringify(activation.title)}))`,
    12000,
    "active incident card",
  );
  check("new active incident appears in command center", true);
  await waitFor(
    send,
    `document.body.innerText.toLowerCase().includes("general emergency notification issued on activation")`,
    12000,
    "general notification text",
  );
  check(
    "command center shows authoritative occupant/assistance counts",
    await evaluate(
      send,
      `(() => {
        const article = [...document.querySelectorAll("article")].find((a) => a.innerText.includes(${JSON.stringify(activation.title)}));
        const text = article ? article.innerText.toLowerCase() : "";
        return text.includes("3") && text.includes("registered on floor") && text.includes("require assistance") && text.includes("outstanding");
      })()`,
    ),
  );
  check(
    "general notification and individual requests are distinguished",
    await evaluate(send, `document.body.innerText.toLowerCase().includes("general emergency notification issued on activation")`),
  );

  await waitFor(
    send,
    `[...document.querySelectorAll("article")].some((a) => a.innerText.includes("Request #" + ${activation.requestId}))`,
    12000,
    "request queue row",
  );
  const opened = await evaluate(
    send,
    `(() => {
      const article = [...document.querySelectorAll("article")].find((a) => a.innerText.includes("Request #" + ${activation.requestId}));
      const button = article && [...article.querySelectorAll("button")].find((b) => b.innerText.trim() === "Open");
      if (!button) return false;
      button.click();
      return true;
    })()`,
  );
  check("responder opens request from queue", opened);
  const modalText = await waitFor(
    send,
    `(() => { const dialog = document.querySelector('[role="dialog"]'); return dialog && dialog.innerText.includes("Auto-identified from registration"); })()`,
    8000,
    "request modal",
  );
  check("request modal shows auto-identification and requirements", Boolean(modalText));
  check(
    "request modal shows specific accessibility needs",
    await evaluate(
      send,
      `(() => { const text = document.querySelector('[role="dialog"]').innerText.toLowerCase(); return text.includes("wheelchair assistance") && (text.includes("mobility assistance") || text.includes("designated assistant")); })()`,
    ),
  );

  const note = "Browser flow: person located at simulated room 3.14.";
  await evaluate(
    send,
    `(() => {
      const textarea = document.getElementById("responder-request-notes");
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
      setter.call(textarea, ${JSON.stringify(note)});
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    })()`,
  );
  await evaluate(send, `(() => { const d = document.querySelector('[role="dialog"]'); [...d.querySelectorAll("button")].find((b) => b.innerText.trim() === "Save note").click(); return true; })()`);
  await waitFor(send, `document.getElementById("responder-request-notes")?.value === ${JSON.stringify(note)}`, 8000, "saved note");
  check("responder records note from modal", true);

  await waitFor(send, `(() => { const d = document.querySelector('[role="dialog"]'); const b = d && [...d.querySelectorAll("button")].find((button) => button.innerText.trim() === "Acknowledge"); return Boolean(b) && !b.disabled; })()`, 8000, "enabled Acknowledge button");
  await evaluate(send, `(() => { const d = document.querySelector('[role="dialog"]'); [...d.querySelectorAll("button")].find((b) => b.innerText.trim() === "Acknowledge").click(); return true; })()`);
  await waitFor(send, `(() => document.querySelector('[role="dialog"]')?.innerText.includes("Acknowledged"))()`, 8000, "acknowledged status");
  check("responder acknowledges from modal", true);
  await waitFor(send, `(() => { const d = document.querySelector('[role="dialog"]'); const b = d && [...d.querySelectorAll("button")].find((button) => button.innerText.trim() === "Start assistance"); return Boolean(b) && !b.disabled; })()`, 8000, "enabled Start assistance button");
  await evaluate(send, `(() => { const d = document.querySelector('[role="dialog"]'); [...d.querySelectorAll("button")].find((b) => b.innerText.trim() === "Start assistance").click(); return true; })()`);
  await waitFor(send, `(() => document.querySelector('[role="dialog"]')?.innerText.includes("In progress"))()`, 8000, "in-progress status");
  check("responder starts assistance from modal", true);
  await waitFor(send, `(() => { const d = document.querySelector('[role="dialog"]'); const b = d && [...d.querySelectorAll("button")].find((button) => button.innerText.trim() === "Confirm safe"); return Boolean(b) && !b.disabled; })()`, 8000, "enabled Confirm safe button");
  await evaluate(send, `(() => { const d = document.querySelector('[role="dialog"]'); [...d.querySelectorAll("button")].find((b) => b.innerText.trim() === "Confirm safe").click(); return true; })()`);
  await waitFor(send, `document.querySelectorAll('[role="dialog"]').length === 2`, 8000, "confirm dialog");
  await evaluate(send, `(() => { const dialogs = [...document.querySelectorAll('[role="dialog"]')]; const d = dialogs[dialogs.length - 1]; [...d.querySelectorAll("button")].find((b) => b.innerText.trim() === "Confirm safe").click(); return true; })()`);
  await waitFor(send, `(() => document.querySelector('[role="dialog"]')?.innerText.includes("Confirmed"))()`, 8000, "confirmed status");
  check("responder confirms assistance from modal", true);
  check(
    "responder dashboard exposes a guidance queue entry point",
    await evaluate(
      send,
      `(() => { const link = document.querySelector('[data-testid="responder-guidance-link"]'); return Boolean(link) && link.getAttribute("href") === "/app/responder/guidance"; })()`,
    ),
  );

  await navigate(send, "/app/responder/guidance");
  await waitFor(send, `Boolean(document.querySelector('[data-testid="responder-guidance-page"]'))`, 12000, "responder guidance queue");
  const guidanceQueueText = await waitFor(
    send,
    `(() => { const text = document.body.innerText.toLowerCase(); return text.includes("decision rule") && text.includes("location provenance") && text.includes("manually reported"); })()`,
    12000,
    "guidance queue session details",
  );
  check("guidance queue exposes outcome, rule, and provenance", Boolean(guidanceQueueText));
  check(
    "simulated guidance caveat and admin-only hazard notice are visible",
    await evaluate(
      send,
      `document.body.innerText.includes("SIMULATED guidance support") && document.body.innerText.includes("SIMULATED hazard controls are available to administrators only")`,
    ),
  );

  const guidanceSession = await evaluate(
    send,
    `(async () => {
      const token = localStorage.getItem("salama-access.token");
      const headers = { Authorization: "Bearer " + token };
      const response = await fetch("http://localhost:8080/api/v1/emergencies/${activation.incidentId}/guidance-sessions", { headers });
      if (!response.ok) return null;
      const sessions = await response.json();
      return Array.isArray(sessions) && sessions.length ? sessions[0] : null;
    })()`,
  );
  check(
    "guidance sessions are available for the activated incident",
    Number.isFinite(guidanceSession?.id),
    `session ${guidanceSession?.id ?? "none"}`,
  );

  if (guidanceSession?.id) {
    const sessionId = guidanceSession.id;
    await navigate(send, `/emergencies/${activation.incidentId}/guidance/${sessionId}`);
    await waitFor(send, `Boolean(document.querySelector('[data-testid="guidance-page"]'))`, 12000, "guidance screen");
    check(
      "guidance screen renders with an exact top-level route",
      await evaluate(send, `location.pathname === "/emergencies/${activation.incidentId}/guidance/${sessionId}"`),
    );
    check(
      "guidance screen puts the main action first in large text",
      await evaluate(
        send,
        `(() => {
          const section = document.querySelector('[data-testid="guidance-action"]');
          const heading = section && section.querySelector("h1");
          return Boolean(heading) && parseFloat(getComputedStyle(heading).fontSize) >= 24;
        })()`,
      ),
    );
    check(
      "guidance screen shows floor, provenance, and authoritative text steps",
      await evaluate(
        send,
        `(() => {
          const text = document.body.innerText;
          return text.includes("Floor") && text.includes("Location source:")
            && text.includes("Follow these steps")
            && Boolean(document.querySelector('[data-testid="guidance-route-steps"] ol'));
        })()`,
      ),
    );
    check(
      "guidance screen provides map, safety notice, warnings when present, and live regions",
      await evaluate(
        send,
        `(() => {
          const text = document.body.innerText;
          const map = document.querySelector('[data-testid="guidance-map"]');
          const safety = document.querySelector('[data-testid="guidance-safety-notice"]');
          const warnings = ${JSON.stringify(String(guidanceSession.warnings ?? ""))};
          return Boolean(map) && Boolean(safety) && text.includes("Procedure and safety notice")
            && (text.includes("Warnings") || warnings.length === 0)
            && document.querySelectorAll('[aria-live]').length >= 2;
        })()`,
      ),
    );
    check(
      "guidance screen exposes optional speech and always-visible SOS controls",
      await evaluate(
        send,
        `(() => {
          const audio = document.querySelector('[data-testid="guidance-audio-toggle"]');
          const sos = document.querySelector('[data-testid="guidance-sos"]');
          const bar = document.querySelector('[data-testid="guidance-sos-bar"]');
          return ("speechSynthesis" in window ? Boolean(audio) : true)
            && Boolean(sos) && sos.innerText.includes("SOS")
            && Boolean(bar) && getComputedStyle(bar).position === "fixed";
        })()`,
      ),
    );

    await evaluate(
      send,
      `(() => {
        window.__salamaAccessCaptured = [];
        const capture = (url, body) => {
          const value = String(url ?? "");
          if (value.includes("/sos") || value.includes("/recalculate")) {
            window.__salamaAccessCaptured.push({ url: value, body: body ? String(body) : null });
          }
        };
        window.__salamaAccessFetch = window.fetch;
        window.fetch = (input, init) => {
          const url = typeof input === "string" ? input : (input && input.url) || "";
          capture(url, init && init.body);
          return window.__salamaAccessFetch(input, init);
        };
        const originalOpen = XMLHttpRequest.prototype.open;
        const originalSend = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.open = function (method, url, ...rest) {
          this.__salamaAccessUrl = String(url ?? "");
          return originalOpen.call(this, method, url, ...rest);
        };
        XMLHttpRequest.prototype.send = function (body) {
          capture(this.__salamaAccessUrl, body);
          return originalSend.call(this, body);
        };
        return true;
      })()`,
    );
    await evaluate(send, `document.querySelector('[data-testid="guidance-sos"]').click()`);
    await waitFor(
      send,
      `window.__salamaAccessCaptured?.some((entry) => entry.url.includes("/sos"))`,
      8000,
      "guidance SOS request",
    );
    check(
      "SOS request body contains only session provenance",
      await evaluate(
        send,
        `(() => {
          const entry = window.__salamaAccessCaptured.find((item) => item.url.includes("/sos"));
          const payload = entry?.body ? JSON.parse(entry.body) : null;
          return Boolean(payload) && Object.keys(payload).length === 1
            && payload.provenance === ${JSON.stringify(guidanceSession.locationProvenance)};
        })()`,
      ),
    );
    await waitFor(
      send,
      `document.querySelector('[data-testid="guidance-live-region"]')?.textContent.includes("SOS recorded")`,
      8000,
      "SOS live announcement",
    );
    check("guidance SOS is announced in a live region", true);
    await evaluate(send, `(() => { window.fetch = window.__salamaAccessFetch; delete window.__salamaAccessFetch; return true; })()`);

    const routeBefore = await evaluate(
      send,
      `(async () => {
        const token = localStorage.getItem("salama-access.token");
        const response = await fetch("http://localhost:8080/api/v1/guidance/sessions/${sessionId}", { headers: { Authorization: "Bearer " + token } });
        if (!response.ok) return null;
        const session = await response.json();
        return { version: session.activeRoute?.routeVersion ?? 0, sha: session.activeRoute?.routeSha256 ?? null };
      })()`,
    );
    const hazard = await evaluate(
      send,
      `(async () => {
        const login = await fetch("http://localhost:8080/api/v1/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "admin@zetech.demo", password: "Demo123!" }),
        });
        if (!login.ok) return { error: await login.text() };
        const adminToken = (await login.json()).token;
        const responderToken = localStorage.getItem("salama-access.token");
        const graphHeaders = { Authorization: "Bearer " + responderToken };
        const graphResponse = await fetch("http://localhost:8080/api/v1/floors/${guidanceSession.floorId}/navigation-graph", { headers: graphHeaders });
        const graph = graphResponse.ok ? await graphResponse.json() : null;
        const activeRouteEdgeId = ${JSON.stringify(guidanceSession.activeRoute?.steps?.find((step) => step.edgeId)?.edgeId ?? null)};
        const edge = graph?.edges?.find((item) => item.id === activeRouteEdgeId)
          ?? graph?.edges?.find((item) => item.approvalStatus === "APPROVED") ?? graph?.edges?.[0];
        const target = edge ? { edgeId: edge.id } : graph?.nodes?.[0] ? { nodeId: graph.nodes[0].id } : null;
        if (!target) return { error: "No approved navigation target available" };
        const response = await fetch("http://localhost:8080/api/v1/admin/hazards", {
          method: "POST",
          headers: { Authorization: "Bearer " + adminToken, "Content-Type": "application/json" },
          body: JSON.stringify({
            incidentId: ${guidanceSession.incidentId},
            floorId: ${guidanceSession.floorId},
            ...target,
            hazardType: "BLOCKAGE",
            description: "SIMULATED hazard injection from browser acceptance",
          }),
        });
        if (!response.ok) return { error: await response.text() };
        const data = await response.json();
        return { id: data.id, simulationLabel: data.simulationLabel, simulated: data.simulated };
      })()`,
    );
    check(
      "admin-token hazard injection is explicitly labelled SIMULATED",
      Number.isFinite(hazard?.id) && hazard.simulated === true && String(hazard.simulationLabel).toUpperCase().includes("SIMULATED"),
      JSON.stringify(hazard?.error ?? ""),
    );

    await navigate(send, "/app/responder/guidance");
    await waitFor(send, `Boolean(document.querySelector('[data-testid="responder-guidance-page"]'))`, 12000, "responder guidance queue");
    await evaluate(
      send,
      `(() => {
        window.__salamaAccessCaptured = [];
        const capture = (url, body) => {
          const value = String(url ?? "");
          if (value.includes("/recalculate")) {
            window.__salamaAccessCaptured.push({ url: value, body: body ? String(body) : null });
          }
        };
        window.__salamaAccessFetch = window.fetch;
        window.fetch = (input, init) => {
          const url = typeof input === "string" ? input : (input && input.url) || "";
          capture(url, init && init.body);
          return window.__salamaAccessFetch(input, init);
        };
        const originalOpen = XMLHttpRequest.prototype.open;
        const originalSend = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.open = function (method, url, ...rest) {
          this.__salamaAccessUrl = String(url ?? "");
          return originalOpen.call(this, method, url, ...rest);
        };
        XMLHttpRequest.prototype.send = function (body) {
          capture(this.__salamaAccessUrl, body);
          return originalSend.call(this, body);
        };
        return true;
      })()`,
    );
    const recalcClicked = await evaluate(
      send,
      `(() => { const button = document.querySelector('[data-testid="guidance-recalculate-${sessionId}"]'); if (!button) return false; button.click(); return true; })()`,
    );
    check("responder recalculation control is available after hazard injection", recalcClicked);
    await waitFor(
      send,
      `window.__salamaAccessCaptured?.some((entry) => entry.url.includes("/recalculate"))`,
      8000,
      "guidance recalculation request",
    );
    check(
      "recalculation uses the fixed non-safety reason text",
      await evaluate(
        send,
        `(() => {
          const entry = window.__salamaAccessCaptured.find((item) => item.url.includes("/recalculate"));
          const payload = entry?.body ? JSON.parse(entry.body) : null;
          return payload?.reason === "SIMULATED recalculation requested from responder queue";
        })()`,
      ),
    );
    const routeAfter = await waitFor(
      send,
      `(async () => {
        const token = localStorage.getItem("salama-access.token");
        const response = await fetch("http://localhost:8080/api/v1/guidance/sessions/${sessionId}", { headers: { Authorization: "Bearer " + token } });
        if (!response.ok) return null;
        const session = await response.json();
        const version = session.activeRoute?.routeVersion ?? 0;
        const sha = session.activeRoute?.routeSha256 ?? null;
        const rerouted = version > ${routeBefore?.version ?? 0}
          || (sha && sha !== ${JSON.stringify(routeBefore?.sha ?? null)});
        return rerouted || session.status === "ESCALATED"
          ? { version, sha, status: session.status, outcome: session.outcome, rule: session.ruleId, rerouted }
          : null;
      })()`,
      12000,
      "recalculated route or escalation",
    );
    check("hazard-driven recalculation produces a new route artifact or escalation", Boolean(routeAfter), JSON.stringify(routeAfter ?? null));
    await evaluate(send, `(() => { window.fetch = window.__salamaAccessFetch; delete window.__salamaAccessFetch; return true; })()`);
  }

  await evaluate(
    send,
    `(() => { const button = [...document.querySelectorAll("button")].find((item) => item.innerText.trim() === "Sign out"); if (!button) return false; button.click(); return true; })()`,
  );
  await waitFor(send, `location.pathname === "/" || location.pathname === "/login"`, 12000, "public page after sign out");
  await navigate(send, `/login?admin=${Date.now()}`);
  await evaluate(
    send,
    `(() => {
      const set = (id, value) => {
        const element = document.getElementById(id);
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        setter.call(element, value);
        element.dispatchEvent(new Event("input", { bubbles: true }));
      };
      set("login-email", "admin@zetech.demo");
      set("login-password", "Demo123!");
      document.querySelector("form").requestSubmit();
      return true;
    })()`,
  );
  await waitFor(send, `location.pathname === "/app/admin"`, 12000, "admin dashboard route");
  check("administrator can sign in for floor-plan editing", true);

  await navigate(send, `/app/admin/buildings/${activation.buildingId}/floor-plans/new/editor`);
  await waitFor(send, `Boolean(document.getElementById("upload-file"))`, 12000, "floor-plan upload editor");
  check(
    "upload entry supports PDF/PNG/JPG with normalized coordinate dimensions",
    await evaluate(
      send,
      `(() => {
        const file = document.getElementById("upload-file");
        return Boolean(file) && file.getAttribute("accept").includes("application/pdf")
          && Boolean(document.getElementById("upload-width"))
          && Boolean(document.getElementById("upload-height"))
          && document.body.innerText.includes("Upload PDF / PNG / JPG");
      })()`,
    ),
  );

  const draftPlan = await evaluate(
    send,
    `(async () => {
      const token = localStorage.getItem("salama-access.token");
      const response = await fetch("http://localhost:8080/api/v1/floors/${activation.floorId}/floor-plans", { headers: { Authorization: "Bearer " + token } });
      const plans = response.ok ? await response.json() : [];
      return plans.find((plan) => plan.status === "DRAFT" || plan.status === "PENDING_VERIFICATION") ?? null;
    })()`,
  );
  let draftEditorReady = !draftPlan?.id;
  if (draftPlan?.id) {
    await navigate(send, `/app/admin/buildings/${activation.buildingId}/floor-plans/${draftPlan.id}/editor`);
    draftEditorReady = Boolean(
      await waitFor(send, `Boolean(document.getElementById("marker-type"))`, 12000, "draft floor-plan editor"),
    );
  }
  check(
    "draft editor exposes normalized canvas, marker palette, verification and approval gates",
    draftEditorReady &&
      (await evaluate(
        send,
        `(() => {
          const text = document.body.innerText;
          const svg = document.querySelector('svg[viewBox^="0 0 "]');
          const viewBox = svg?.getAttribute("viewBox").split(" ").map(Number) ?? [];
          return Boolean(svg) && viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0
            && Boolean(document.getElementById("marker-type"))
            && text.includes("Verification and approval checklist")
            && text.includes("Record verification") && text.includes("Approve plan version")
            && text.includes("Unverified plans are SIMULATED drafts")
            && !text.includes("Operational floor plan");
        })()`,
      )),
    draftPlan?.id ? `plan ${draftPlan.id}` : "no draft plan available; upload entry verified",
  );

  await evaluate(
    send,
    `(() => { const button = [...document.querySelectorAll("button")].find((item) => item.innerText.trim() === "Sign out"); if (!button) return false; button.click(); return true; })()`,
  );
  await waitFor(send, `location.pathname === "/" || location.pathname === "/login"`, 12000, "public page after admin sign out");
  await navigate(send, `/login?responder=${Date.now()}`);
  await evaluate(
    send,
    `(() => {
      const set = (id, value) => {
        const element = document.getElementById(id);
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        setter.call(element, value);
        element.dispatchEvent(new Event("input", { bubbles: true }));
      };
      set("login-email", "responder@zetech.demo");
      set("login-password", "Demo123!");
      document.querySelector("form").requestSubmit();
      return true;
    })()`,
  );
  await waitFor(send, `location.pathname === "/app/responder"`, 12000, "responder dashboard after re-login");

  await navigate(send, `/app/emergencies/${activation.incidentId}`);
  const detailReady = await waitFor(send, `document.body.innerText.includes("Incident timeline")`, 12000, "incident detail");
  check("incident detail page renders", Boolean(detailReady));
  check(
    "incident detail exposes the accessible instruction generator",
    await evaluate(send, `Boolean(document.querySelector('[data-testid="ai-instructions-generate"]'))`),
  );
  await evaluate(send, `document.querySelector('[data-testid="ai-instructions-generate"]').click()`);
  await waitFor(send, `Boolean(document.querySelector('[data-testid="ai-instructions-result"]'))`, 12000, "AI result");
  check(
    "AI formats render with approved label, steps, and fallback status",
    await evaluate(
      send,
      `(() => {
        const text = document.querySelector('[data-testid="accessible-instructions"]').innerText.toLowerCase();
        return text.includes("approved source only") && text.includes("ai-assisted format")
          && text.includes("deterministic fallback") && text.includes("clear steps")
          && text.includes("alternative communication formats");
      })()`,
    ),
  );
  check(
    "generated formats preserve the refuge-area meaning",
    await evaluate(
      send,
      `(() => {
        const simplified = document.querySelector('[data-testid="ai-simplified"]').innerText;
        const steps = document.querySelector('[data-testid="ai-steps"]').innerText;
        return simplified.includes("Go to the marked waiting area") && simplified.includes("Stay there")
          && steps.includes("Go to the marked waiting area");
      })()`,
    ),
  );
  check(
    "audio-ready instruction control is available",
    await evaluate(send, `Boolean(document.querySelector('[data-testid="ai-read-aloud"]'))`),
  );
  check(
    "affected-floor visualization is labelled simulated",
    await evaluate(send, `document.body.innerText.includes("Affected floor visualization") && document.body.innerText.includes("SIMULATED · NOT FOR NAVIGATION")`),
  );
  check(
    "floor plan exposes accessible occupants list",
    await evaluate(send, `document.querySelector('svg[role="img"]')?.getAttribute("aria-label")?.includes("registered occupant")`),
  );
  check(
    "notification split is visible",
    await evaluate(
      send,
      `(() => { const text = document.body.innerText.toLowerCase(); return text.includes("general emergency notification") && text.includes("individual assistance requests"); })()`,
    ),
  );
  check(
    "timeline contains note and workflow changes",
    await evaluate(
      send,
      `(() => { const text = document.body.innerText; return text.includes("Browser flow: person located") && text.includes("changed to ACKNOWLEDGED") && text.includes("changed to ASSISTANCE CONFIRMED"); })()`,
    ),
  );

  await evaluate(send, `(() => { [...document.querySelectorAll("button")].find((b) => b.innerText.trim() === "Resolve").click(); return true; })()`);
  await waitFor(send, `document.querySelectorAll('[role="dialog"]').length === 1`, 8000, "resolve confirm dialog");
  await evaluate(send, `(() => { const d = document.querySelector('[role="dialog"]'); [...d.querySelectorAll("button")].find((b) => b.innerText.trim() === "Resolve emergency").click(); return true; })()`);
  await waitFor(send, `document.body.innerText.includes("Resolution summary")`, 10000, "resolution summary");
  check("responder resolves incident from detail page", true);
  check(
    "resolution summary includes counts and physical-evacuation caveat",
    await evaluate(
      send,
      `(() => { const text = document.body.innerText.toLowerCase(); return text.includes("digital status only. it does not prove that anyone physically evacuated.") && text.includes("requests generated") && text.includes("completed") && text.includes("outstanding"); })()`,
    ),
  );

  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await navigate(send, `/app/emergencies/${activation.incidentId}`);
  await waitFor(send, `document.body.innerText.includes("Resolution summary")`, 12000, "mobile detail page");
  const widths = await evaluate(send, `({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })`);
  check(
    "mobile viewport has no horizontal overflow",
    widths.scrollWidth <= widths.innerWidth + 1,
    `${widths.scrollWidth} <= ${widths.innerWidth}`,
  );
  check(
    "skip link and ARIA live regions remain available",
    await evaluate(
      send,
      `Boolean(document.querySelector('a[href="#main-content"]')) && document.querySelectorAll('[aria-live]').length >= 2`,
    ),
  );

  await send("Emulation.clearDeviceMetricsOverride");
  socket.close();

  const failed = results.filter((entry) => !entry.passed);
  console.log(`\nBrowser acceptance: ${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.error("Failed checks:", failed.map((entry) => entry.name).join("; "));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  activeSocket?.close();
  process.exitCode = 1;
});
