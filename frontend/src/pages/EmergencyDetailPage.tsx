import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock3,
  MapPin,
  Megaphone,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AccessibleInstructions } from "../components/domain/AccessibleInstructions";
import { ApprovedFloorPlanPanel } from "../components/domain/ApprovedFloorPlanPanel";
import {
  AssistanceStatusBadge,
  EvacuationPointBadge,
  IncidentStatusBadge,
  IncidentTypeBadge,
  PriorityBadge,
  RequirementTags,
  SeverityBadge,
} from "../components/domain/Badges";
import { FloorPlan } from "../components/domain/FloorPlan";
import { IncidentUpdateDialog } from "../components/domain/IncidentUpdateDialog";
import { SosDialog } from "../components/domain/SosDialog";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState, PageLoader } from "../components/ui/Feedback";
import { Modal } from "../components/ui/Modal";
import { PageHeader, StatCard } from "../components/ui/Page";
import { useAuth } from "../contexts/AuthContext";
import { useRealtime } from "../contexts/RealtimeContext";
import { useToast } from "../contexts/ToastContext";
import { usePolling } from "../hooks/usePolling";
import { getApiErrorMessage } from "../services/api";
import { guidanceService } from "../services/guidance";
import { assistanceService, buildingService, emergencyService, profileService } from "../services/salama-access";
import type {
  AccessibilityProfileResponse,
  AssistanceRequestResponse,
  AssistanceStatus,
  BuildingDetailResponse,
  EmergencyIncidentDetailResponse,
  EmergencyIncidentResponse,
  EmergencyIncidentSummaryResponse,
  GuidanceSessionResponse,
  UpdateType,
} from "../types/domain";
import type { BadgeTone } from "../utils/domain";
import {
  ASSISTANCE_STATUS_META,
  GUIDANCE_OUTCOME_META,
  LOCATION_PROVENANCE_LABELS,
  UPDATE_TYPE_LABELS,
  homePathForRole,
} from "../utils/domain";
import { formatDateTime, formatRelativeTime, pluralize } from "../utils/format";

const updateTones: Record<UpdateType, BadgeTone> = {
  STATUS_CHANGE: "info",
  OPERATIONAL: "neutral",
  ASSISTANCE: "teal",
  ALL_CLEAR: "success",
  NOTE: "neutral",
};

function formatDuration(start: string, end: string | null): string {
  const startMs = new Date(start).getTime();
  const endMs = end ? new Date(end).getTime() : Date.now();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return "—";
  }
  const minutes = Math.max(0, Math.floor((endMs - startMs) / 60_000));
  if (minutes < 1) {
    return "Less than a minute";
  }
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ${minutes % 60}m`;
  }
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

export function EmergencyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const incidentId = Number(id);
  const { user } = useAuth();
  const { notify } = useToast();
  const { events: realtimeEvents } = useRealtime();
  const lastRealtimeEventRef = useRef<string | undefined>(undefined);
  const [detail, setDetail] = useState<EmergencyIncidentDetailResponse | null>(null);
  const [buildingDetail, setBuildingDetail] = useState<BuildingDetailResponse | null>(null);
  const [summary, setSummary] = useState<EmergencyIncidentSummaryResponse | null>(null);
  const [requests, setRequests] = useState<AssistanceRequestResponse[]>([]);
  const [guidanceSessions, setGuidanceSessions] = useState<GuidanceSessionResponse[]>([]);
  const [activeIncidents, setActiveIncidents] = useState<EmergencyIncidentResponse[]>([]);
  const [profile, setProfile] = useState<AccessibilityProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [incidentAction, setIncidentAction] = useState<"resolve" | "cancel" | null>(null);
  const [incidentActionBusy, setIncidentActionBusy] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [noteText, setNoteText] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);
  const [confirmRequestStatus, setConfirmRequestStatus] = useState<"ASSISTANCE_CONFIRMED" | "CANCELLED" | null>(null);

  const isPrivileged = user?.role === "ADMIN" || user?.role === "RESPONDER";
  const isIndividual = user?.role === "INDIVIDUAL";

  async function load(withLoading = true) {
    if (!Number.isFinite(incidentId)) {
      setError("That incident identifier is not valid.");
      setLoading(false);
      return;
    }
    if (withLoading) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);
    try {
      const detailData = await emergencyService.detail(incidentId);
      const [buildingData, requestData, active, profileData, summaryData, guidanceData] = await Promise.all([
        buildingService.detail(detailData.incident.buildingId).catch(() => null),
        isPrivileged ? assistanceService.all() : assistanceService.mine(),
        emergencyService.active(),
        isIndividual ? profileService.mine().catch(() => null) : Promise.resolve(null),
        isPrivileged ? emergencyService.summary(incidentId).catch(() => null) : Promise.resolve(null),
        guidanceService.forIncident(incidentId).catch(() => [] as GuidanceSessionResponse[]),
      ]);

      setDetail(detailData);
      setBuildingDetail(buildingData);
      setSummary(summaryData);
      setRequests(requestData.filter((request) => request.incidentId === incidentId));
      setGuidanceSessions(guidanceData);
      setActiveIncidents(active);
      setProfile(profileData);
      setLastUpdated(new Date());
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      if (withLoading) {
        setLoading(false);
      } else {
        setRefreshing(false);
      }
    }
  }

  useEffect(() => {
    void load();
  }, [incidentId, user?.id, user?.role]);

  usePolling(() => load(false), 10_000, !loading);

  useEffect(() => {
    const latest = realtimeEvents[0];
    if (!latest || latest.incidentId === null || latest.incidentId !== incidentId) {
      return;
    }
    if (lastRealtimeEventRef.current === undefined) {
      lastRealtimeEventRef.current = latest.eventId;
      return;
    }
    if (lastRealtimeEventRef.current === latest.eventId) {
      return;
    }
    lastRealtimeEventRef.current = latest.eventId;
    void load(false);
  }, [realtimeEvents, incidentId]);

  const selectedRequest =
    summary?.requests.find((request) => request.id === selectedRequestId)
    ?? requests.find((request) => request.id === selectedRequestId)
    ?? null;

  useEffect(() => {
    setNoteText(selectedRequest?.notes ?? "");
  }, [selectedRequest?.id, selectedRequest?.notes]);

  if (loading) {
    return <PageLoader label="Loading incident details" />;
  }

  if (error || !detail) {
    return <ErrorState message={error ?? "This incident was not found."} onRetry={() => void load()} />;
  }

  const incident = detail.incident;
  const active = incident.status === "ACTIVE";
  const floor = incident.floorId
    ? buildingDetail?.floors.find((item) => item.id === incident.floorId) ?? null
    : null;
  const openRequests = requests.filter(
    (request) => request.status !== "ASSISTANCE_CONFIRMED" && request.status !== "CANCELLED",
  );
  const confirmedRequests = requests.filter((request) => request.status === "ASSISTANCE_CONFIRMED");
  const requirements = [...new Set(openRequests.flatMap((request) => request.requirements))];
  const affectedOccupants = summary?.occupants ?? [];
  const affectedPoints = (buildingDetail?.evacuationPoints ?? []).filter(
    (point) => point.floorId === incident.floorId || point.floorId === null,
  );
  const autoGeneratedCount = requests.filter((request) => request.autoGenerated).length;
  const selfRequestedCount = requests.length - autoGeneratedCount;

  async function transitionSelectedRequest(status: AssistanceStatus) {
    if (!selectedRequest) {
      return;
    }
    setRequestBusy(true);
    try {
      if (status === "ACKNOWLEDGED") {
        await assistanceService.acknowledge(selectedRequest.id);
      } else {
        await assistanceService.updateStatus(selectedRequest.id, status);
      }
      notify("success", "Request updated", `Request #${selectedRequest.id} is now ${ASSISTANCE_STATUS_META[status].label.toLowerCase()}.`);
      setConfirmRequestStatus(null);
      await load(false);
    } catch (actionError) {
      notify("error", "Could not update request", getApiErrorMessage(actionError));
    } finally {
      setRequestBusy(false);
    }
  }

  async function saveNotes() {
    if (!selectedRequest) {
      return;
    }
    if (noteText.trim().length === 0) {
      notify("error", "Note is empty", "Enter a note before saving.");
      return;
    }
    setRequestBusy(true);
    try {
      await assistanceService.addNotes(selectedRequest.id, noteText.trim());
      notify("success", "Note recorded", `The note is now part of incident #${incident.id}'s timeline.`);
      await load(false);
    } catch (actionError) {
      notify("error", "Could not record note", getApiErrorMessage(actionError));
    } finally {
      setRequestBusy(false);
    }
  }

  async function onIncidentAction() {
    if (!incidentAction) {
      return;
    }
    setIncidentActionBusy(true);
    try {
      if (incidentAction === "resolve") {
        await emergencyService.resolve(incident.id);
        notify("success", "Emergency resolved", "The incident is now closed and recorded in the timeline.");
      } else {
        await emergencyService.cancel(incident.id);
        notify("success", "Emergency cancelled", "The incident is now marked as cancelled.");
      }
      setIncidentAction(null);
      await load(false);
    } catch (actionError) {
      notify("error", "Could not update emergency", getApiErrorMessage(actionError));
    } finally {
      setIncidentActionBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Incident #${incident.id}`}
        title={incident.title}
        description={`${buildingDetail?.building.name ?? `Building #${incident.buildingId}`}${
          floor ? ` · ${floor.label}` : incident.floorId ? ` · floor #${incident.floorId}` : " · whole building"
        }`}
        actions={
          <>
            <Link
              to={homePathForRole(user?.role ?? "INDIVIDUAL")}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </Link>
            {isIndividual && active ? (
              <Button
                variant="danger"
                onClick={() => setSosOpen(true)}
                icon={<Siren className="h-4 w-4" aria-hidden="true" />}
              >
                Request assistance
              </Button>
            ) : null}
            {isPrivileged ? (
              <Button
                variant="secondary"
                onClick={() => setUpdateOpen(true)}
                icon={<Megaphone className="h-4 w-4" aria-hidden="true" />}
              >
                Post update
              </Button>
            ) : null}
            {isPrivileged && active ? (
              <>
                <Button
                  variant="teal"
                  onClick={() => setIncidentAction("resolve")}
                  icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                >
                  Resolve
                </Button>
                <Button variant="ghost" onClick={() => setIncidentAction("cancel")}>
                  Cancel
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <IncidentStatusBadge status={incident.status} />
        <IncidentTypeBadge type={incident.incidentType} />
        <SeverityBadge severity={incident.severity} />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
          <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-red-500" : "bg-slate-400"}`} aria-hidden="true" />
          {active ? "Live incident" : incident.status === "RESOLVED" ? "Resolved" : "Cancelled"}
        </span>
        {lastUpdated ? (
          <span className="text-xs text-slate-500">{refreshing ? "Refreshing…" : `Updated ${formatRelativeTime(lastUpdated.toISOString())}`}</span>
        ) : null}
      </div>

      {active ? (
        <section className="rounded-2xl border border-red-200 bg-red-50 p-5" aria-labelledby="incident-live-title">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
              <div>
                <h2 id="incident-live-title" className="font-bold text-red-950">
                  This emergency is active
                </h2>
                <p className="mt-1 text-sm text-red-800">
                  Started {formatRelativeTime(incident.startedAt)}. Follow instructions from responders and on-site staff.
                </p>
              </div>
            </div>
            {isPrivileged ? (
              <Link
                to="/app/responder"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                Command center
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Started"
          value={formatRelativeTime(incident.startedAt)}
          hint={formatDateTime(incident.startedAt)}
          icon={<Clock3 className="h-5 w-5" />}
        />
        <StatCard
          label="Duration"
          value={formatDuration(incident.startedAt, incident.resolvedAt ?? incident.cancelledAt)}
          hint={active ? "Still running" : "Closed"}
          icon={<Clock3 className="h-5 w-5" />}
          tone={active ? "warning" : "default"}
        />
        <StatCard
          label="Registered occupants"
          value={summary?.registeredOccupants ?? "—"}
          hint={summary?.floorLabel ?? (floor?.label ?? "Affected floor")}
          icon={<Building2 className="h-5 w-5" />}
        />
        <StatCard
          label="Requiring assistance"
          value={summary?.occupantsRequiringAssistance ?? openRequests.length}
          hint={`${summary?.requestsCompleted ?? confirmedRequests.length} confirmed · ${summary?.requestsOutstanding ?? openRequests.length} outstanding`}
          icon={<Users className="h-5 w-5" />}
          tone={openRequests.length > 0 ? "teal" : "default"}
        />
      </div>

      {isPrivileged && summary ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="affected-floor-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="affected-floor-title" className="text-lg font-bold text-slate-950">
                Affected floor visualization
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Simulated occupant positions, assistance status, exits, refuge areas and assembly points.
              </p>
            </div>
            <Badge tone="warning">SIMULATED · NOT FOR NAVIGATION</Badge>
          </div>
          <div className="mt-4">
            <FloorPlan
              floor={floor}
              points={affectedPoints}
              occupants={affectedOccupants}
            />
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-red-200 bg-red-50/60 p-5 shadow-sm sm:p-6" aria-labelledby="incident-guidance-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="incident-guidance-title" className="text-lg font-bold text-slate-950">
              Evacuation guidance sessions
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Deterministic outcomes with provenance. Text steps are authoritative; maps are visual supplements only.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="warning">SIMULATED SUPPLEMENT</Badge>
            {isPrivileged ? (
              <Link
                to="/app/responder/guidance"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                Guidance queue
                <ArrowLeft className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>
        {guidanceSessions.length === 0 ? (
          <p className="mt-4 rounded-xl border border-red-200 bg-white p-4 text-sm leading-6 text-red-950">
            No guidance session is linked to this incident. Follow official procedures and responder instructions.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {guidanceSessions.slice(0, 6).map((session) => (
              <li key={session.id} className="rounded-xl border border-red-200 bg-white p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black text-slate-950">Session #{session.id}</span>
                  <Badge tone={GUIDANCE_OUTCOME_META[session.outcome].tone}>
                    {GUIDANCE_OUTCOME_META[session.outcome].label}
                  </Badge>
                  <Badge tone="neutral">v{session.activeRoute?.routeVersion ?? "—"}</Badge>
                </div>
                <p className="mt-2 text-base font-bold text-slate-900">{GUIDANCE_OUTCOME_META[session.outcome].action}</p>
                <p className="mt-1 text-xs text-slate-600">
                  User #{session.userId} · {LOCATION_PROVENANCE_LABELS[session.locationProvenance]} ·{" "}
                  {session.ruleId ?? "No rule recorded"}
                </p>
                {isPrivileged || session.userId === user?.id ? (
                  <Link
                    to={`/app/emergencies/${session.incidentId}/guidance/${session.id}`}
                    className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700"
                    data-testid={`incident-guidance-link-${session.id}`}
                  >
                    Open guidance
                    <ArrowLeft className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {incident.floorId ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="incident-approved-plan-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="incident-approved-plan-title" className="text-lg font-bold text-slate-950">
                Approved floor-plan graph
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Uploaded plan and navigation markings used for operational guidance. Drafts are labelled not operational.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <ApprovedFloorPlanPanel buildingId={incident.buildingId} floorId={incident.floorId} canEdit={user?.role === "ADMIN"} />
          </div>
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="timeline-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="timeline-title" className="text-lg font-bold text-slate-950">
                  Incident timeline
                </h2>
                <p className="mt-1 text-sm text-slate-600">Timestamped operational updates from authorized staff.</p>
              </div>
              <Badge tone="neutral">{detail.updates.length} updates</Badge>
            </div>

            <div className="mt-4">
              {detail.updates.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Megaphone className="h-6 w-6" />}
                  title="No updates yet"
                  description="Operational updates appear here as responders record them."
                  action={
                    isPrivileged ? (
                      <Button size="sm" variant="secondary" onClick={() => setUpdateOpen(true)}>
                        Post the first update
                      </Button>
                    ) : null
                  }
                />
              ) : (
                <ol className="relative space-y-4 border-l border-slate-200 pl-5">
                  {[...detail.updates].reverse().map((update) => (
                    <li key={update.id} className="relative">
                      <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#123f8f]" aria-hidden="true" />
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge tone={updateTones[update.updateType]}>{UPDATE_TYPE_LABELS[update.updateType]}</Badge>
                          <span className="text-xs text-slate-500">{formatDateTime(update.createdAt)}</span>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-slate-800">{update.message}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {update.authorId ? `Posted by responder #${update.authorId}` : "Posted by Salama Access"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="incident-requests-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="incident-requests-title" className="text-lg font-bold text-slate-950">
                  {isIndividual ? "Your assistance requests" : "People requiring assistance"}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {isIndividual
                    ? "Requests you created for this incident."
                    : "Requests created for this incident, with the accessibility context responders need."}
                </p>
              </div>
              <Badge tone={openRequests.length > 0 ? "warning" : "success"}>
                {pluralize(openRequests.length, "open request")}
              </Badge>
            </div>

            {requirements.length > 0 ? (
              <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-900">Open accessibility requirements</p>
                <div className="mt-2">
                  <RequirementTags requirements={requirements} />
                </div>
              </div>
            ) : null}

            <div className="mt-4 space-y-3">
              {requests.length === 0 ? (
                <EmptyState
                  compact
                  icon={<ShieldCheck className="h-6 w-6" />}
                  title={isIndividual ? "No request from you" : "No assistance requests"}
                  description={
                    isIndividual
                      ? "If you need help during this incident, use the request assistance button."
                      : "No one has requested assistance for this incident yet."
                  }
                  action={
                    isIndividual && active ? (
                      <Button size="sm" variant="danger" onClick={() => setSosOpen(true)}>
                        Request assistance
                      </Button>
                    ) : null
                  }
                />
              ) : (
                requests.map((request) => (
                  <article key={request.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-950">Request #{request.id}</span>
                          <PriorityBadge priority={request.priority} />
                          <AssistanceStatusBadge status={request.status} />
                          <Badge tone={request.autoGenerated ? "teal" : "info"}>
                            {request.autoGenerated ? "Auto-identified" : "Self-requested"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-slate-700">
                          {request.requesterFirstName} {request.requesterLastName}
                          {request.requesterPhone ? ` · ${request.requesterPhone}` : ""}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {request.locationNote || "Location not specified"}
                          {request.floorLabel ? ` · ${request.floorLabel}` : ""}
                          {` · Created ${formatDateTime(request.createdAt)}`}
                        </p>
                      </div>
                      {request.assignedResponderId ? (
                        <span className="text-xs font-semibold text-slate-500">Responder #{request.assignedResponderId}</span>
                      ) : (
                        <span className="text-xs font-semibold text-amber-700">Unassigned</span>
                      )}
                    </div>
                    {request.requirements.length > 0 ? (
                      <div className="mt-2">
                        <RequirementTags requirements={request.requirements} />
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">No accessibility requirements recorded.</p>
                    )}
                    {request.notes ? (
                      <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-sm leading-6 text-slate-700">{request.notes}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      {request.acknowledgedAt ? <span>Acknowledged {formatDateTime(request.acknowledgedAt)}</span> : null}
                      {request.assistanceStartedAt ? <span>Started {formatDateTime(request.assistanceStartedAt)}</span> : null}
                      {request.confirmedAt ? <span>Confirmed {formatDateTime(request.confirmedAt)}</span> : null}
                      {request.cancelledAt ? <span>Cancelled {formatDateTime(request.cancelledAt)}</span> : null}
                    </div>
                    {isPrivileged ? (
                      <div className="mt-3">
                        <Button size="sm" variant="secondary" onClick={() => setSelectedRequestId(request.id)}>
                          Open request and notes
                        </Button>
                      </div>
                    ) : null}
                  </article>
                ))
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="incident-summary-title">
            <h2 id="incident-summary-title" className="text-lg font-bold text-slate-950">
              Incident summary
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Building</dt>
                <dd className="mt-1 flex items-start gap-1.5 text-slate-800">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <Link to={`/app/buildings/${incident.buildingId}`} className="font-semibold text-[#123f8f] hover:underline">
                    {buildingDetail?.building.name ?? `Building #${incident.buildingId}`}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Location</dt>
                <dd className="mt-1 flex items-start gap-1.5 text-slate-800">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  {floor ? `${floor.label} · level ${floor.floorNumber}` : incident.floorId ? `Floor #${incident.floorId}` : "Whole building"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Started</dt>
                <dd className="mt-1 text-slate-800">{formatDateTime(incident.startedAt)}</dd>
              </div>
              {incident.resolvedAt ? (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Resolved</dt>
                  <dd className="mt-1 text-slate-800">{formatDateTime(incident.resolvedAt)}</dd>
                </div>
              ) : null}
              {incident.cancelledAt ? (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Cancelled</dt>
                  <dd className="mt-1 text-slate-800">{formatDateTime(incident.cancelledAt)}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Reported by</dt>
                <dd className="mt-1 text-slate-800">
                  {incident.reportedById ? `Responder #${incident.reportedById}` : "System activation"}
                </dd>
              </div>
            </dl>
            {incident.description ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Description</p>
                <p className="mt-1 text-sm leading-6 text-slate-700">{incident.description}</p>
              </div>
            ) : null}
          </section>

          {isPrivileged ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="notification-split-title">
              <h2 id="notification-split-title" className="text-lg font-bold text-slate-950">
                Notification types
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                General alerts and individual assistance requests are recorded separately.
              </p>
              <dl className="mt-3 space-y-3 text-sm">
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
                  <dt className="text-xs font-bold uppercase tracking-wide text-blue-900">General emergency notification</dt>
                  <dd className="mt-1 text-blue-900">
                    Issued on activation for {buildingDetail?.building.name ?? `building #${incident.buildingId}`}
                    {floor ? ` · ${floor.label}` : ""}. See the timestamped timeline entry above.
                  </dd>
                </div>
                <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
                  <dt className="text-xs font-bold uppercase tracking-wide text-teal-900">Individual assistance requests</dt>
                  <dd className="mt-1 text-teal-900">
                    {autoGeneratedCount} auto-identified from registered accessibility data · {selfRequestedCount} self-requested
                    via SOS.
                  </dd>
                </div>
              </dl>
            </section>
          ) : null}

          {!active && isPrivileged ? (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5" aria-labelledby="resolution-summary-title">
              <h2 id="resolution-summary-title" className="flex items-center gap-2 text-lg font-bold text-emerald-950">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                Resolution summary
              </h2>
              <p className="mt-1 text-sm text-emerald-900">
                Digital status only. It does not prove that anyone physically evacuated.
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-white/80 p-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Duration</dt>
                  <dd className="mt-1 font-bold text-emerald-950">
                    {summary ? formatDuration(summary.startedAt, summary.endedAt) : formatDuration(incident.startedAt, incident.resolvedAt ?? incident.cancelledAt)}
                  </dd>
                </div>
                <div className="rounded-xl bg-white/80 p-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Affected occupants</dt>
                  <dd className="mt-1 font-bold text-emerald-950">{summary?.registeredOccupants ?? "—"}</dd>
                </div>
                <div className="rounded-xl bg-white/80 p-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Requests generated</dt>
                  <dd className="mt-1 font-bold text-emerald-950">{summary?.requestsGenerated ?? requests.length}</dd>
                </div>
                <div className="rounded-xl bg-white/80 p-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Acknowledged</dt>
                  <dd className="mt-1 font-bold text-emerald-950">{summary?.requestsAcknowledged ?? 0}</dd>
                </div>
                <div className="rounded-xl bg-white/80 p-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Completed</dt>
                  <dd className="mt-1 font-bold text-emerald-950">{summary?.requestsCompleted ?? confirmedRequests.length}</dd>
                </div>
                <div className="rounded-xl bg-white/80 p-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Outstanding</dt>
                  <dd className="mt-1 font-bold text-emerald-950">{summary?.requestsOutstanding ?? 0}</dd>
                </div>
              </dl>
              <p className="mt-3 rounded-lg bg-white/70 p-3 text-xs leading-5 text-emerald-900">
                A confirmed request means a responder recorded assistance as complete. Verify the person's location and
                welfare through normal site procedures before declaring a physical evacuation.
              </p>
            </section>
          ) : null}

          <section className="rounded-2xl border border-teal-200 bg-teal-50 p-5" aria-labelledby="incident-building-info-title">
            <h2 id="incident-building-info-title" className="flex items-center gap-2 text-sm font-bold text-teal-950">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Building information (demo data)
            </h2>
            <p className="mt-2 text-sm leading-6 text-teal-900">
              {buildingDetail?.building.evacuationInformation ||
                "No evacuation note is available for this building. Follow on-site staff instructions."}
            </p>

            <AccessibleInstructions
              buildingId={incident.buildingId}
              approvedText={buildingDetail?.building.evacuationInformation}
            />

            {buildingDetail && buildingDetail.evacuationPoints.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {buildingDetail.evacuationPoints.slice(0, 6).map((point) => {
                  const pointFloor = buildingDetail.floors.find((item) => item.id === point.floorId);
                  return (
                    <li key={point.id} className="rounded-lg border border-teal-200 bg-white p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900">{point.name}</span>
                        <EvacuationPointBadge type={point.pointType} />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {pointFloor?.label ?? "Building-wide"}
                        {point.wheelchairAccessible ? " · step-free" : ""}
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : null}

            <Link
              to={`/app/buildings/${incident.buildingId}`}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-teal-900 hover:underline"
            >
              Open building detail
            </Link>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Clock3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Live updates
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              This page refreshes every 10 seconds while open. In an immediate life-threatening emergency, call your local
              emergency number.
            </p>
          </section>
        </aside>
      </div>

      <Modal
        open={Boolean(selectedRequest)}
        onClose={() => setSelectedRequestId(null)}
        title={selectedRequest ? `Assistance request #${selectedRequest.id}` : "Assistance request"}
        description="Review the person's needs, record notes, and move the request through its workflow. Each status change is timestamped in the incident timeline."
        size="lg"
        footer={
          selectedRequest ? (
            <>
              {selectedRequest.status === "PENDING" ? (
                <Button
                  variant="primary"
                  loading={requestBusy}
                  onClick={() => void transitionSelectedRequest("ACKNOWLEDGED")}
                >
                  Acknowledge
                </Button>
              ) : null}
              {selectedRequest.status === "ACKNOWLEDGED" ? (
                <Button
                  variant="teal"
                  loading={requestBusy}
                  onClick={() => void transitionSelectedRequest("ASSISTANCE_IN_PROGRESS")}
                >
                  Start assistance
                </Button>
              ) : null}
              {selectedRequest.status === "ASSISTANCE_IN_PROGRESS" ? (
                <Button variant="teal" loading={requestBusy} onClick={() => setConfirmRequestStatus("ASSISTANCE_CONFIRMED")}>
                  Confirm safe
                </Button>
              ) : null}
              {selectedRequest.status === "ACKNOWLEDGED" || selectedRequest.status === "ASSISTANCE_IN_PROGRESS" ? (
                <Button variant="ghost" loading={requestBusy} onClick={() => setConfirmRequestStatus("CANCELLED")}>
                  Cancel request
                </Button>
              ) : null}
              <Button variant="secondary" loading={requestBusy} onClick={() => void saveNotes()}>
                Save note
              </Button>
            </>
          ) : null
        }
      >
        {selectedRequest ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <AssistanceStatusBadge status={selectedRequest.status} />
              <PriorityBadge priority={selectedRequest.priority} />
              <Badge tone={selectedRequest.autoGenerated ? "teal" : "info"}>
                {selectedRequest.autoGenerated ? "Auto-identified from registration" : "Self-requested via SOS"}
              </Badge>
              <Badge tone="neutral">Updated {formatDateTime(selectedRequest.updatedAt)}</Badge>
            </div>
            <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Requester</dt>
                <dd className="mt-1 font-semibold text-slate-900">
                  {selectedRequest.requesterFirstName} {selectedRequest.requesterLastName}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Contact</dt>
                <dd className="mt-1 text-slate-800">
                  {selectedRequest.requesterEmail}
                  {selectedRequest.requesterPhone ? ` · ${selectedRequest.requesterPhone}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Location</dt>
                <dd className="mt-1 text-slate-800">
                  {selectedRequest.locationNote || "Not specified"}
                  {selectedRequest.floorLabel ? ` · ${selectedRequest.floorLabel}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Assigned responder</dt>
                <dd className="mt-1 text-slate-800">
                  {selectedRequest.assignedResponderId ? `Responder #${selectedRequest.assignedResponderId}` : "Unassigned"}
                </dd>
              </div>
            </dl>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Requirements</p>
              <div className="mt-2">
                <RequirementTags requirements={selectedRequest.requirements} />
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
              <span>Created {formatDateTime(selectedRequest.createdAt)}</span>
              {selectedRequest.acknowledgedAt ? <span>Acknowledged {formatDateTime(selectedRequest.acknowledgedAt)}</span> : null}
              {selectedRequest.assistanceStartedAt ? <span>Started {formatDateTime(selectedRequest.assistanceStartedAt)}</span> : null}
              {selectedRequest.confirmedAt ? <span>Confirmed {formatDateTime(selectedRequest.confirmedAt)}</span> : null}
              {selectedRequest.cancelledAt ? <span>Cancelled {formatDateTime(selectedRequest.cancelledAt)}</span> : null}
            </div>
            <div>
              <label htmlFor="request-notes" className="text-sm font-bold text-slate-900">
                Responder notes
              </label>
              <p className="mt-1 text-xs text-slate-600">
                Saving a note adds a timestamped NOTE entry to the incident timeline.
              </p>
              <textarea
                id="request-notes"
                value={noteText}
                maxLength={2000}
                rows={4}
                onChange={(event) => setNoteText(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-[#123f8f]"
                placeholder="Record confirmed location, communication preference, or the action taken."
              />
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmRequestStatus)}
        onClose={() => setConfirmRequestStatus(null)}
        onConfirm={() => {
          if (confirmRequestStatus) {
            void transitionSelectedRequest(confirmRequestStatus);
          }
        }}
        title={confirmRequestStatus === "ASSISTANCE_CONFIRMED" ? "Confirm this person is safe?" : "Cancel this request?"}
        description={`Request #${selectedRequest?.id ?? ""} will move to ${
          confirmRequestStatus ? ASSISTANCE_STATUS_META[confirmRequestStatus].label.toLowerCase() : ""
        }.`}
        confirmLabel={confirmRequestStatus === "ASSISTANCE_CONFIRMED" ? "Confirm safe" : "Cancel request"}
        busy={requestBusy}
        tone={confirmRequestStatus === "CANCELLED" ? "danger" : "primary"}
      >
        Digital confirmation records a responder decision. It does not by itself prove physical evacuation; verify through
        site procedures.
      </ConfirmDialog>

      <IncidentUpdateDialog
        open={updateOpen}
        incidents={activeIncidents.length > 0 ? activeIncidents : [incident]}
        defaultIncidentId={incident.id}
        onClose={() => setUpdateOpen(false)}
        onCreated={() => {
          void load(false);
        }}
      />

      <SosDialog
        open={sosOpen}
        incidents={activeIncidents}
        defaultIncidentId={incident.id}
        defaultRequirements={profile?.requirements ?? []}
        onClose={() => setSosOpen(false)}
        onCreated={() => {
          void load(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(incidentAction)}
        onClose={() => setIncidentAction(null)}
        onConfirm={() => void onIncidentAction()}
        title={incidentAction === "resolve" ? "Resolve this emergency?" : "Cancel this emergency?"}
        description={`${incident.title} will be marked ${incidentAction === "resolve" ? "resolved" : "cancelled"} and recorded in the timeline.`}
        confirmLabel={incidentAction === "resolve" ? "Resolve emergency" : "Cancel emergency"}
        busy={incidentActionBusy}
        tone={incidentAction === "cancel" ? "danger" : "primary"}
      >
        {incidentAction === "resolve"
          ? "Resolve only when the emergency is over and occupants are safe. Assistance requests are retained for audit."
          : "Cancelling indicates a false alarm or withdrawn activation."}
      </ConfirmDialog>
    </div>
  );
}
