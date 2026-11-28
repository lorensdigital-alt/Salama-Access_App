import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldAlert,
  Siren,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { IncidentStatusBadge, IncidentTypeBadge } from "../components/domain/Badges";
import { FloorPlanCanvas } from "../components/domain/FloorPlanCanvas";
import { GuidanceRouteSteps } from "../components/domain/GuidanceRouteSteps";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ErrorState, PageLoader } from "../components/ui/Feedback";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { usePolling } from "../hooks/usePolling";
import { getApiErrorMessage } from "../services/api";
import { buildingService, emergencyService } from "../services/salama-access";
import { floorPlanService, type FloorPlanFile } from "../services/floorPlans";
import { guidanceService } from "../services/guidance";
import { navigationService } from "../services/navigation";
import type {
  BuildingDetailResponse,
  EmergencyIncidentResponse,
  GuidanceSessionResponse,
  NavigationGraphResponse,
} from "../types/domain";
import {
  FLOOR_PLAN_STATUS_META,
  GUIDANCE_OUTCOME_META,
  GUIDANCE_SESSION_STATUS_META,
  LOCATION_PROVENANCE_LABELS,
  NAVIGATION_NODE_META,
} from "../utils/domain";
import { formatDateTime, formatEnumLabel, splitWarnings } from "../utils/format";

const RECALCULATION_REASON = "SIMULATED recalculation requested from guidance screen";

/**
 * Text-first, accessibility-first guidance. The numbered steps are the
 * authoritative instruction; the map is only a visual supplement.
 */
export function GuidancePage() {
  const { incidentId: incidentParam, sessionId: sessionParam } = useParams<{
    incidentId: string;
    sessionId: string;
  }>();
  const incidentId = Number(incidentParam);
  const sessionId = Number(sessionParam);
  const { user } = useAuth();
  const { notify } = useToast();
  const [session, setSession] = useState<GuidanceSessionResponse | null>(null);
  const [incident, setIncident] = useState<EmergencyIncidentResponse | null>(null);
  const [building, setBuilding] = useState<BuildingDetailResponse | null>(null);
  const [graph, setGraph] = useState<NavigationGraphResponse | null>(null);
  const [file, setFile] = useState<FloorPlanFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const isPrivileged = user?.role === "ADMIN" || user?.role === "RESPONDER";
  const speechSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const loadSession = useCallback(
    async (withLoading = true) => {
      if (!Number.isFinite(incidentId) || !Number.isFinite(sessionId)) {
        setError("That guidance link is not valid.");
        setLoading(false);
        return;
      }
      if (withLoading) {
        setLoading(true);
      }
      setError(null);
      try {
        const [sessionData, incidentData] = await Promise.all([
          guidanceService.session(sessionId),
          emergencyService.detail(incidentId),
        ]);
        setSession(sessionData);
        setIncident(incidentData.incident);
      } catch (loadError) {
        setError(getApiErrorMessage(loadError));
      } finally {
        if (withLoading) {
          setLoading(false);
        }
      }
    },
    [incidentId, sessionId],
  );

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  usePolling(() => loadSession(false), 8_000, !loading);

  useEffect(() => {
    if (!incident?.buildingId || !Number.isFinite(incident.buildingId)) {
      setBuilding(null);
      return;
    }
    let cancelled = false;
    buildingService
      .detail(incident.buildingId)
      .then((data) => {
        if (!cancelled) setBuilding(data);
      })
      .catch(() => {
        if (!cancelled) setBuilding(null);
      });
    return () => {
      cancelled = true;
    };
  }, [incident?.buildingId]);

  useEffect(() => {
    if (!session?.floorId) {
      setGraph(null);
      return;
    }
    let cancelled = false;
    navigationService
      .graph(session.floorId)
      .then((data) => {
        if (!cancelled) setGraph(data);
      })
      .catch(() => {
        if (!cancelled) setGraph(null);
      });
    return () => {
      cancelled = true;
    };
  }, [session?.floorId, session?.activeRouteId]);

  const planId = session?.activeRoute?.floorPlanId ?? session?.floorPlanId ?? null;
  useEffect(() => {
    if (!planId || !Number.isFinite(planId)) {
      setFile(null);
      return;
    }
    let cancelled = false;
    let fileRef: FloorPlanFile | null = null;
    floorPlanService
      .file(planId)
      .then((handle) => {
        if (cancelled) {
          handle.revoke();
          return;
        }
        fileRef = handle;
        setFile(handle);
      })
      .catch(() => {
        if (!cancelled) setFile(null);
      });
    return () => {
      cancelled = true;
      fileRef?.revoke();
    };
  }, [planId]);

  useEffect(() => {
    if (!session) {
      return;
    }
    const meta = GUIDANCE_OUTCOME_META[session.outcome];
    setAnnouncement(
      `Guidance updated. ${meta.action}. ${session.activeRoute ? `Route version ${session.activeRoute.routeVersion}.` : "No verified route is available."}`,
    );
  }, [session?.activeRouteId, session?.outcome, session?.activeRoute?.routeVersion]);

  useEffect(() => {
    return () => {
      if (speechSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechSupported]);

  const floorLabel = useMemo(() => {
    if (!session?.floorId) {
      return "Floor not reported";
    }
    return (
      building?.floors.find((floor) => floor.id === session.floorId)?.label ?? `Floor #${session.floorId}`
    );
  }, [building, session?.floorId]);

  const targetNode = graph?.nodes.find((node) => node.id === session?.targetNodeId) ?? null;
  const route = session?.activeRoute ?? null;
  const outcomeMeta = session ? GUIDANCE_OUTCOME_META[session.outcome] : null;
  const sessionMeta = session ? GUIDANCE_SESSION_STATUS_META[session.status] : null;
  const planStatusMeta = graph ? FLOOR_PLAN_STATUS_META[graph.floorPlan.status] : null;
  const operationalMap = Boolean(graph?.approvedPlan && graph.floorPlan.status === "APPROVED");
  const warnings = [
    ...splitWarnings(session?.warnings),
    ...splitWarnings(route?.warnings),
  ];
  const spokenText = useMemo(() => {
    if (!session || !outcomeMeta) {
      return "";
    }
    const parts = [
      outcomeMeta.action,
      `${incident ? `${formatEnumLabel(incident.incidentType)} emergency` : "Emergency"} on ${floorLabel}.`,
      `Location source: ${LOCATION_PROVENANCE_LABELS[session.locationProvenance]}.`,
    ];
    if (route?.destinationLabel) {
      parts.push(`Destination: ${route.destinationLabel}.`);
    }
    for (const step of route?.steps ?? []) {
      parts.push(`Step ${step.stepNumber}: ${step.instruction}.`);
    }
    for (const warning of warnings) {
      parts.push(`Warning: ${warning}.`);
    }
    parts.push(session.safetyNotice);
    parts.push("Salama Access supplements official procedures and is not an autonomous safety authority.");
    return parts.join(" ");
  }, [session, outcomeMeta, incident, floorLabel, route, warnings.join("|")]);

  function toggleSpeech() {
    if (!speechSupported || !spokenText) {
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      utteranceRef.current = null;
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = navigator.language || "en";
    utterance.rate = 0.95;
    utterance.onend = () => {
      utteranceRef.current = null;
      setSpeaking(false);
    };
    utterance.onerror = () => {
      utteranceRef.current = null;
      setSpeaking(false);
    };
    utteranceRef.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  async function onRecalculate() {
    if (!session || !isPrivileged) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await guidanceService.recalculate(session.id, { reason: RECALCULATION_REASON });
      setSession(updated);
      notify("success", "Guidance recalculated", `Route version ${updated.activeRoute?.routeVersion ?? "unchanged"} is now shown.`);
    } catch (actionError) {
      setError(getApiErrorMessage(actionError));
    } finally {
      setBusy(false);
    }
  }

  async function onSos() {
    if (!session) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await guidanceService.sos(session.id, { provenance: session.locationProvenance });
      setSession(updated);
      setAnnouncement("SOS recorded. A responder has been alerted. Continue to follow official instructions.");
      notify("success", "SOS recorded", "A responder has been alerted through the guidance session.");
    } catch (actionError) {
      setError(getApiErrorMessage(actionError));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <PageLoader label="Opening your guidance" />;
  }

  if (!session) {
    return <ErrorState message={error ?? "This guidance session was not found."} onRetry={() => void loadSession()} />;
  }

  return (
    <div className="space-y-6 pb-32" data-testid="guidance-page">
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="guidance-live-region">
        {announcement}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={incident ? `/app/emergencies/${incident.id}` : "/app/individual"}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {speechSupported ? (
            <Button
              variant="secondary"
              onClick={toggleSpeech}
              icon={speaking ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
              data-testid="guidance-audio-toggle"
            >
              {speaking ? "Stop audio" : "Read guidance aloud"}
            </Button>
          ) : null}
          {isPrivileged ? (
            <Button
              variant="outline"
              loading={busy}
              onClick={() => void onRecalculate()}
              icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              data-testid="guidance-recalculate"
            >
              Recalculate guidance
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900" role="alert">
          {error}
        </div>
      ) : null}

      <section
        className={`rounded-3xl border-2 p-5 text-white shadow-xl sm:p-8 ${
          outcomeMeta?.tone === "danger"
            ? "border-red-400 bg-red-700"
            : outcomeMeta?.tone === "warning"
              ? "border-amber-400 bg-amber-700"
              : "border-teal-300 bg-[#0b1f3a]"
        }`}
        aria-labelledby="guidance-action-title"
        data-testid="guidance-action"
      >
        <div className="flex flex-wrap items-center gap-2 text-white">
          <Badge tone="neutral">SIMULATED GUIDANCE</Badge>
          {sessionMeta ? <Badge tone={sessionMeta.tone}>{sessionMeta.label}</Badge> : null}
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-white/80">Session #{session.id}</span>
        </div>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-white/80">Recommended action</p>
        <h1 id="guidance-action-title" className="mt-2 text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
          {outcomeMeta?.action ?? "Wait for responder instructions"}
        </h1>
        <p className="mt-4 max-w-3xl text-lg font-semibold leading-8 text-white/95 sm:text-xl">
          {outcomeMeta?.description}
        </p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-white/90">
          {incident ? <IncidentTypeBadge type={incident.incidentType} /> : null}
          {incident ? <IncidentStatusBadge status={incident.status} /> : null}
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            {floorLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Navigation className="h-4 w-4" aria-hidden="true" />
            Location source: {LOCATION_PROVENANCE_LABELS[session.locationProvenance]}
          </span>
        </div>
        {session.decisionReason ? (
          <p className="mt-4 rounded-xl border border-white/25 bg-white/10 p-3 text-sm leading-6 text-white/95">
            Decision basis: {session.decisionReason}
            {session.ruleId ? ` (rule ${session.ruleId})` : ""}
          </p>
        ) : null}
      </section>

      {warnings.length > 0 ? (
        <section className="rounded-2xl border-2 border-red-300 bg-red-50 p-5" aria-labelledby="guidance-warnings-title" role="alert">
          <h2 id="guidance-warnings-title" className="flex items-center gap-2 text-lg font-black text-red-950">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            Warnings
          </h2>
          <ul className="mt-3 space-y-2">
            {warnings.map((warning, index) => (
              <li key={`${index}-${warning}`} className="text-base font-bold leading-7 text-red-900">
                {warning}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="guidance-steps-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="guidance-steps-title" className="text-xl font-black text-slate-950">
                Follow these steps
              </h2>
              <p className="mt-1 text-sm font-semibold text-slate-600">
                The numbered text is authoritative. The map is a visual supplement only.
              </p>
            </div>
            {route?.routeVersion ? <Badge tone="info">Route v{route.routeVersion}</Badge> : null}
          </div>
          <div className="mt-4">
            <GuidanceRouteSteps route={route} />
          </div>
          <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-4">
            <p className="text-xs font-black uppercase tracking-wide text-teal-900">Designated destination</p>
            <p className="mt-1 text-lg font-bold leading-7 text-teal-950" data-testid="guidance-destination">
              {route?.destinationLabel ?? "No verified destination is available"}
            </p>
            {targetNode ? (
              <p className="mt-1 text-sm font-semibold text-teal-900">
                {NAVIGATION_NODE_META[targetNode.nodeType].label}
                {targetNode.wheelchairAccessible ? " · step-free" : ""}
              </p>
            ) : null}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="guidance-map-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="guidance-map-title" className="text-xl font-black text-slate-950">
                Map supplement
              </h2>
              <p className="mt-1 text-sm text-slate-600">{floorLabel} · approved graph overlay</p>
            </div>
            {graph ? (
              <Badge tone={operationalMap ? "success" : "warning"}>
                {operationalMap ? "Approved plan overlay" : `Draft plan — not operational`}
              </Badge>
            ) : null}
          </div>
          <div className="mt-4" data-testid="guidance-map">
            {graph ? (
              <FloorPlanCanvas
                plan={graph.floorPlan}
                graph={graph}
                route={route}
                fileUrl={file?.url ?? null}
                contentType={file?.contentType ?? null}
              />
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                No navigation graph is available for this floor. Follow the text steps, official signage, and responder
                instructions instead.
              </div>
            )}
          </div>
          {graph ? (
            <p className="mt-3 text-xs text-slate-500">
              Plan {graph.floorPlan.version} · {planStatusMeta?.label ?? formatEnumLabel(graph.floorPlan.status)} ·{" "}
              {formatDateTime(graph.floorPlan.approvedAt ?? graph.floorPlan.updatedAt)}
            </p>
          ) : null}
        </section>
      </div>

      <section className="rounded-2xl border border-teal-200 bg-teal-50 p-5 sm:p-6" aria-labelledby="guidance-notice-title" data-testid="guidance-safety-notice">
        <h2 id="guidance-notice-title" className="flex items-center gap-2 text-lg font-black text-teal-950">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          Procedure and safety notice
        </h2>
        <p className="mt-2 text-base font-semibold leading-7 text-teal-950">{session.safetyNotice}</p>
        {graph?.safetyNotice && graph.safetyNotice !== session.safetyNotice ? (
          <p className="mt-3 rounded-xl border border-teal-200 bg-white/70 p-3 text-sm leading-6 text-teal-900">
            {graph.safetyNotice}
          </p>
        ) : null}
        <p className="mt-4 flex items-start gap-2 border-t border-teal-200 pt-4 text-sm font-bold leading-7 text-teal-950">
          <CheckCircle2 className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
          Salama Access supplements official emergency procedures and is not an autonomous safety authority. Follow staff and
          responder instructions. In immediate life-threatening danger, call your local emergency number.
        </p>
        <p className="mt-3 text-xs text-teal-900">
          Plan hash {session.planSha256 ? session.planSha256.slice(0, 16) : "unavailable"} · Procedure hash{" "}
          {session.procedureSha256 ? session.procedureSha256.slice(0, 16) : "unavailable"} · Last calculated{" "}
          {formatDateTime(session.lastCalculatedAt)}
        </p>
      </section>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 lg:left-64" data-testid="guidance-sos-bar">
        <div className="pointer-events-auto mx-auto max-w-7xl px-4 pb-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2 rounded-2xl border-2 border-red-300 bg-white/95 p-3 shadow-2xl backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-bold leading-6 text-slate-800">
              {session.status === "ESCALATED"
                ? "Escalated: a responder must decide. Stay where you are unless directed."
                : "Need a responder? Send an SOS from this session."}
            </p>
            <Button
              variant="danger"
              size="lg"
              loading={busy}
              onClick={() => void onSos()}
              className="min-h-16 w-full text-xl font-black sm:w-auto sm:px-10"
              icon={<Siren className="h-6 w-6" aria-hidden="true" />}
              data-testid="guidance-sos"
            >
              SOS — request assistance
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
