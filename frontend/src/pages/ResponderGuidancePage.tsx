import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Siren,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AssistanceStatusBadge,
  IncidentStatusBadge,
  IncidentTypeBadge,
  PriorityBadge,
  RequirementTags,
} from "../components/domain/Badges";
import { GuidanceRouteSteps } from "../components/domain/GuidanceRouteSteps";
import { HazardControlPanel } from "../components/domain/HazardControlPanel";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState, PageLoader } from "../components/ui/Feedback";
import { PageHeader } from "../components/ui/Page";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { usePolling } from "../hooks/usePolling";
import { getApiErrorMessage } from "../services/api";
import { guidanceService } from "../services/guidance";
import { assistanceService, emergencyService } from "../services/salama-access";
import type {
  AssistanceRequestResponse,
  AssistanceStatus,
  EmergencyIncidentResponse,
  GuidanceSessionResponse,
} from "../types/domain";
import {
  ASSISTANCE_STATUS_META,
  GUIDANCE_OUTCOME_META,
  GUIDANCE_SESSION_STATUS_META,
  LOCATION_PROVENANCE_LABELS,
} from "../utils/domain";
import { formatDateTime, formatRelativeTime, splitWarnings } from "../utils/format";

const RECALCULATION_REASON = "SIMULATED recalculation requested from responder queue";

interface RequestAction {
  request: AssistanceRequestResponse;
  status: AssistanceStatus;
}

export function ResponderGuidancePage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [sessions, setSessions] = useState<GuidanceSessionResponse[]>([]);
  const [requests, setRequests] = useState<AssistanceRequestResponse[]>([]);
  const [incidents, setIncidents] = useState<EmergencyIncidentResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<number | null>(null);
  const [busyRequestId, setBusyRequestId] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<RequestAction | null>(null);

  const isAdmin = user?.role === "ADMIN";
  const requestMap = new Map(requests.map((request) => [request.id, request]));
  const incidentMap = new Map(incidents.map((incident) => [incident.id, incident]));

  const load = useCallback(
    async (withLoading = true) => {
      if (withLoading) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);
      try {
        const [sessionData, requestData, incidentData] = await Promise.all([
          guidanceService.responderQueue(),
          assistanceService.all(),
          emergencyService.history(),
        ]);
        setSessions(sessionData);
        setRequests(requestData);
        setIncidents(incidentData);
      } catch (loadError) {
        setError(getApiErrorMessage(loadError));
      } finally {
        if (withLoading) {
          setLoading(false);
        } else {
          setRefreshing(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  usePolling(() => load(false), 8_000, !loading);

  async function recalculate(session: GuidanceSessionResponse) {
    setBusySessionId(session.id);
    setError(null);
    try {
      const updated = await guidanceService.recalculate(session.id, { reason: RECALCULATION_REASON });
      setSessions((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      notify("success", "Guidance recalculated", `Session #${session.id} now shows route v${updated.activeRoute?.routeVersion ?? "—"}.`);
    } catch (actionError) {
      setError(getApiErrorMessage(actionError));
    } finally {
      setBusySessionId(null);
    }
  }

  async function applyRequestAction(request: AssistanceRequestResponse, status: AssistanceStatus) {
    setBusyRequestId(request.id);
    setError(null);
    try {
      if (status === "ACKNOWLEDGED") {
        await assistanceService.acknowledge(request.id);
      } else {
        await assistanceService.updateStatus(request.id, status);
      }
      notify("success", "Assistance updated", `Request #${request.id} is now ${ASSISTANCE_STATUS_META[status].label.toLowerCase()}.`);
      setConfirmAction(null);
      await load(false);
    } catch (actionError) {
      setError(getApiErrorMessage(actionError));
    } finally {
      setBusyRequestId(null);
    }
  }

  if (loading) {
    return <PageLoader label="Opening the guidance queue" />;
  }

  return (
    <div className="space-y-6" data-testid="responder-guidance-page">
      <PageHeader
        eyebrow="Guidance operations"
        title="Guidance queue"
        description="Deterministic evacuation decisions, their provenance, and the linked assistance workflow. Refreshes every 8 seconds."
        actions={
          <>
            <Badge tone={refreshing ? "info" : "neutral"}>{refreshing ? "Refreshing…" : `${sessions.length} sessions`}</Badge>
            <Button variant="secondary" onClick={() => void load(false)} icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
              Refresh
            </Button>
            <Link
              to="/app/responder"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#123f8f] px-4 py-2 text-sm font-bold text-white hover:bg-[#0d3274]"
            >
              Command center
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </>
        }
      />

      <section className="rounded-2xl border border-teal-200 bg-teal-50 p-4" role="status">
        <p className="flex items-start gap-2 text-sm font-bold leading-6 text-teal-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          SIMULATED guidance support. Salama Access supplements official procedures and is not an autonomous safety authority.
          Text instructions are authoritative; maps are visual supplements.
        </p>
      </section>

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {sessions.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No guidance sessions yet"
          description="Sessions appear here after a simulated activation creates evacuation decisions. Assistance requests remain in the existing command center workflow."
          action={
            <Link
              to="/app/responder"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#123f8f] px-4 py-2 text-sm font-bold text-white"
            >
              Open command center
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const outcomeMeta = GUIDANCE_OUTCOME_META[session.outcome];
            const statusMeta = GUIDANCE_SESSION_STATUS_META[session.status];
            const incident = incidentMap.get(session.incidentId) ?? null;
            const request = session.assistanceRequestId
              ? requestMap.get(session.assistanceRequestId) ?? null
              : null;
            const warnings = [...splitWarnings(session.warnings), ...splitWarnings(session.activeRoute?.warnings)];
            return (
              <article
                key={session.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                data-testid={`guidance-session-${session.id}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-black text-slate-950">Session #{session.id}</span>
                      <Badge tone={outcomeMeta.tone}>{outcomeMeta.label}</Badge>
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      {incident ? <IncidentStatusBadge status={incident.status} /> : null}
                    </div>
                    <p className="mt-2 text-lg font-bold text-slate-900">
                      {outcomeMeta.action}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {incident ? `${incident.title} · ` : ""}
                      Incident #{session.incidentId} · Floor #{session.floorId} · User #{session.userId} · Created{" "}
                      {formatDateTime(session.lastCalculatedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {incident ? <IncidentTypeBadge type={incident.incidentType} /> : null}
                    <Badge tone="info">{LOCATION_PROVENANCE_LABELS[session.locationProvenance]}</Badge>
                    <Badge tone="neutral">Route v{session.activeRoute?.routeVersion ?? "—"}</Badge>
                  </div>
                </div>

                <dl className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Decision rule</dt>
                    <dd className="mt-1 font-bold text-slate-900" data-testid={`guidance-rule-${session.id}`}>
                      {session.ruleId ?? "Not recorded"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Decision reason</dt>
                    <dd className="mt-1 leading-6 text-slate-800">{session.decisionReason ?? "Not recorded"}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Location provenance</dt>
                    <dd className="mt-1 font-semibold text-slate-800" data-testid={`guidance-provenance-${session.id}`}>
                      {LOCATION_PROVENANCE_LABELS[session.locationProvenance]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Provenance hashes</dt>
                    <dd className="mt-1 break-all text-[11px] text-slate-700">
                      Plan {session.planSha256?.slice(0, 12) ?? "—"} · Procedure{" "}
                      {session.procedureSha256?.slice(0, 12) ?? "—"}
                    </dd>
                  </div>
                </dl>

                {warnings.length > 0 ? (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3" role="alert">
                    <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-red-900">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      Warnings
                    </p>
                    <ul className="mt-2 space-y-1">
                      {warnings.map((warning, index) => (
                        <li key={`${index}-${warning}`} className="text-sm font-semibold leading-6 text-red-900">
                          {warning}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-slate-500">Text route (authoritative)</p>
                    <details className="mt-2 rounded-xl border border-slate-200 bg-white p-3">
                      <summary className="cursor-pointer text-sm font-bold text-[#123f8f]">
                        {session.activeRoute ? `Show ${session.activeRoute.steps.length} numbered steps` : "No route available"}
                      </summary>
                      <div className="mt-3">
                        <GuidanceRouteSteps route={session.activeRoute} />
                      </div>
                    </details>
                    <p className="mt-2 text-xs leading-5 text-slate-600">{session.safetyNotice}</p>
                  </div>

                  <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-teal-900">
                      <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                      Linked assistance
                    </p>
                    {request ? (
                      <div className="mt-2" data-testid={`guidance-assistance-${session.id}`}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-950">Request #{request.id}</span>
                          <AssistanceStatusBadge status={request.status} />
                          <PriorityBadge priority={request.priority} />
                          <Badge tone={request.autoGenerated ? "teal" : "info"}>
                            {request.autoGenerated ? "Auto-identified" : "SOS"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-700">
                          {request.requesterFirstName} {request.requesterLastName} · {request.locationNote || "Location not specified"}
                          {request.floorLabel ? ` · ${request.floorLabel}` : ""}
                        </p>
                        <div className="mt-2">
                          <RequirementTags requirements={request.requirements} />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {request.status === "PENDING" ? (
                            <Button
                              size="sm"
                              variant="primary"
                              loading={busyRequestId === request.id}
                              onClick={() => void applyRequestAction(request, "ACKNOWLEDGED")}
                            >
                              Acknowledge
                            </Button>
                          ) : null}
                          {request.status === "ACKNOWLEDGED" ? (
                            <Button
                              size="sm"
                              variant="teal"
                              loading={busyRequestId === request.id}
                              onClick={() => void applyRequestAction(request, "ASSISTANCE_IN_PROGRESS")}
                            >
                              Start assistance
                            </Button>
                          ) : null}
                          {request.status === "ASSISTANCE_IN_PROGRESS" ? (
                            <Button
                              size="sm"
                              variant="teal"
                              onClick={() => setConfirmAction({ request, status: "ASSISTANCE_CONFIRMED" })}
                            >
                              Confirm safe
                            </Button>
                          ) : null}
                          {request.status === "PENDING" || request.status === "ACKNOWLEDGED" ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmAction({ request, status: "CANCELLED" })}
                            >
                              Cancel
                            </Button>
                          ) : null}
                          <Link
                            to="/app/responder"
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                          >
                            Assistance workflow
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-sm leading-6 text-teal-900">
                        No assistance request is linked to this decision. The outcome is still shown with its rule and
                        provenance.
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-500">
                    Last calculated {formatRelativeTime(session.lastCalculatedAt)} · Current version {session.version}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/app/emergencies/${session.incidentId}/guidance/${session.id}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      Open guidance screen
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busySessionId === session.id}
                      onClick={() => void recalculate(session)}
                      icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                      data-testid={`guidance-recalculate-${session.id}`}
                    >
                      Recalculate
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {isAdmin ? (
        <HazardControlPanel
          sessions={sessions}
          activeIncidentId={sessions.find((session) => session.status !== "COMPLETED")?.incidentId ?? null}
          onChanged={() => load(false)}
        />
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4" role="status">
          <p className="flex items-center gap-2 text-sm font-bold text-slate-700">
            <Siren className="h-4 w-4 text-slate-500" aria-hidden="true" />
            SIMULATED hazard controls are available to administrators only.
          </p>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) {
            void applyRequestAction(confirmAction.request, confirmAction.status);
          }
        }}
        title={
          confirmAction?.status === "ASSISTANCE_CONFIRMED"
            ? `Confirm request #${confirmAction.request.id} is safe?`
            : `Cancel request #${confirmAction?.request.id ?? ""}?`
        }
        description="This updates the existing assistance workflow and is recorded in the incident timeline."
        confirmLabel={confirmAction?.status === "ASSISTANCE_CONFIRMED" ? "Confirm safe" : "Cancel request"}
        busy={busyRequestId === confirmAction?.request.id}
        tone={confirmAction?.status === "CANCELLED" ? "danger" : "primary"}
      >
        Digital confirmation records a responder decision. Verify the person's welfare through normal site procedures.
      </ConfirmDialog>
    </div>
  );
}
