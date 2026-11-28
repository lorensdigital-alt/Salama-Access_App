import {
  Accessibility,
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  MapPin,
  Megaphone,
  Radio,
  ShieldAlert,
  Siren,
  UserCheck,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ActivateEmergencyDialog } from "../components/domain/ActivateEmergencyDialog";
import {
  AssistanceStatusBadge,
  IncidentStatusBadge,
  IncidentTypeBadge,
  PriorityBadge,
  RequirementTags,
  SeverityBadge,
} from "../components/domain/Badges";
import { IncidentUpdateDialog } from "../components/domain/IncidentUpdateDialog";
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
import { assistanceService, buildingService, emergencyService } from "../services/salama-access";
import type {
  AssistanceRequestResponse,
  AssistanceStatus,
  BuildingDetailResponse,
  BuildingResponse,
  EmergencyIncidentResponse,
  EmergencyIncidentSummaryResponse,
  IncidentUpdateResponse,
} from "../types/domain";
import { ACCESSIBILITY_REQUIREMENTS, ASSISTANCE_STATUS_META, UPDATE_TYPE_LABELS } from "../utils/domain";
import { formatDateTime, formatRelativeTime, formatTime, pluralize } from "../utils/format";
import { REALTIME_EVENT_LABELS, describeRealtimeEvent, realtimeTone } from "../utils/notifications";

interface ResponderData {
  incidents: EmergencyIncidentResponse[];
  requests: AssistanceRequestResponse[];
  buildings: BuildingResponse[];
  details: Record<number, BuildingDetailResponse>;
  summaries: Record<number, EmergencyIncidentSummaryResponse>;
  updates: IncidentUpdateResponse[];
}

const emptyData: ResponderData = {
  incidents: [],
  requests: [],
  buildings: [],
  details: {},
  summaries: {},
  updates: [],
};

const columns: AssistanceStatus[] = ["PENDING", "ACKNOWLEDGED", "ASSISTANCE_IN_PROGRESS", "ASSISTANCE_CONFIRMED"];

const statusChartColors: Record<AssistanceStatus, string> = {
  PENDING: "#d97706",
  ACKNOWLEDGED: "#123f8f",
  ASSISTANCE_IN_PROGRESS: "#0f766e",
  ASSISTANCE_CONFIRMED: "#15803d",
  CANCELLED: "#94a3b8",
};

const priorityWeight: Record<AssistanceRequestResponse["priority"], number> = {
  IMMEDIATE: 3,
  URGENT: 2,
  ROUTINE: 1,
};

type LiveTone = "danger" | "info" | "teal" | "success" | "neutral";

interface LiveEvent {
  id: string;
  at: string;
  title: string;
  message: string;
  label: string;
  tone: LiveTone;
  source: "persisted" | "websocket";
}

const liveToneClasses: Record<LiveTone, string> = {
  danger: "bg-red-50 text-red-700 border-red-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  teal: "bg-teal-50 text-teal-700 border-teal-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  neutral: "bg-slate-100 text-slate-600 border-slate-200",
};

export function ResponderDashboard() {
  const { user } = useAuth();
  const { notify } = useToast();
  const { events: realtimeEvents, connection: realtimeConnection } = useRealtime();
  const lastRealtimeEventRef = useRef<string | undefined>(undefined);
  const [data, setData] = useState<ResponderData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [requestActionId, setRequestActionId] = useState<number | null>(null);
  const [confirmRequestAction, setConfirmRequestAction] = useState<{
    request: AssistanceRequestResponse;
    status: AssistanceStatus;
  } | null>(null);
  const [incidentAction, setIncidentAction] = useState<{
    incident: EmergencyIncidentResponse;
    action: "resolve" | "cancel";
  } | null>(null);
  const [incidentActionBusy, setIncidentActionBusy] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [updateIncidentId, setUpdateIncidentId] = useState<number | null>(null);
  const [activateOpen, setActivateOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [noteText, setNoteText] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);

  async function load(withLoading = true) {
    if (withLoading) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);
    try {
      const [incidents, requests, buildings] = await Promise.all([
        emergencyService.history(),
        assistanceService.all(),
        buildingService.list(),
      ]);

      const activeIncidents = incidents.filter((incident) => incident.status === "ACTIVE");
      const activeBuildingIds = new Set(activeIncidents.map((incident) => incident.buildingId));

      const [buildingEntries, incidentEntries, summaryEntries] = await Promise.all([
        Promise.all(
          [...activeBuildingIds].map(async (id) => {
            try {
              return [id, await buildingService.detail(id)] as const;
            } catch {
              return null;
            }
          }),
        ),
        Promise.all(
          activeIncidents.map(async (incident) => {
            try {
              return await emergencyService.detail(incident.id);
            } catch {
              return null;
            }
          }),
        ),
        Promise.all(
          activeIncidents.map(async (incident) => {
            try {
              return [incident.id, await emergencyService.summary(incident.id)] as const;
            } catch {
              return null;
            }
          }),
        ),
      ]);

      const details: Record<number, BuildingDetailResponse> = {};
      for (const entry of buildingEntries) {
        if (entry) {
          details[entry[0]] = entry[1];
        }
      }
      const summaries: Record<number, EmergencyIncidentSummaryResponse> = {};
      for (const entry of summaryEntries) {
        if (entry) {
          summaries[entry[0]] = entry[1];
        }
      }
      const updates = incidentEntries.flatMap((entry) => entry?.updates ?? []);

      setData({ incidents, requests, buildings, details, summaries, updates });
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
  }, []);

  usePolling(() => load(false), 8_000, !loading);

  useEffect(() => {
    const latest = realtimeEvents[0];
    if (!latest) {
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
  }, [realtimeEvents]);

  const selectedRequest = data.requests.find((request) => request.id === selectedRequestId) ?? null;

  useEffect(() => {
    setNoteText(selectedRequest?.notes ?? "");
  }, [selectedRequest?.id, selectedRequest?.notes]);

  const activeIncidents = data.incidents.filter((incident) => incident.status === "ACTIVE");
  const buildingMap = new Map(data.buildings.map((building) => [building.id, building]));
  const incidentMap = new Map(data.incidents.map((incident) => [incident.id, incident]));
  const pendingCount = data.requests.filter((request) => request.status === "PENDING").length;
  const inProgressCount = data.requests.filter((request) => request.status === "ASSISTANCE_IN_PROGRESS").length;
  const confirmedCount = data.requests.filter((request) => request.status === "ASSISTANCE_CONFIRMED").length;
  const openRequests = data.requests.filter(
    (request) => request.status !== "ASSISTANCE_CONFIRMED" && request.status !== "CANCELLED",
  );

  function requestIncident(request: AssistanceRequestResponse): EmergencyIncidentResponse | undefined {
    return incidentMap.get(request.incidentId);
  }

  function requestLocation(request: AssistanceRequestResponse): string {
    const incident = requestIncident(request);
    if (!incident) {
      return `Incident #${request.incidentId}`;
    }
    const building = buildingMap.get(incident.buildingId);
    const floorId = request.floorId ?? incident.floorId;
    const floor = floorId ? data.details[incident.buildingId]?.floors.find((item) => item.id === floorId) : null;
    return `${building?.name ?? `Building #${incident.buildingId}`}${floor ? ` · ${floor.label}` : ""}`;
  }

  function isAssignedElsewhere(request: AssistanceRequestResponse): boolean {
    return request.assignedResponderId !== null && request.assignedResponderId !== user?.id && user?.role !== "ADMIN";
  }

  async function transitionRequest(request: AssistanceRequestResponse, status: AssistanceStatus) {
    setRequestActionId(request.id);
    try {
      if (status === "ACKNOWLEDGED") {
        await assistanceService.acknowledge(request.id);
      } else {
        await assistanceService.updateStatus(request.id, status);
      }
      const messages: Partial<Record<AssistanceStatus, string>> = {
        ACKNOWLEDGED: "Request acknowledged and assigned to you.",
        ASSISTANCE_IN_PROGRESS: "Assistance is now in progress.",
        ASSISTANCE_CONFIRMED: "Assistance confirmed. The person is marked safe.",
        CANCELLED: "Assistance request cancelled.",
      };
      notify("success", "Request updated", messages[status] ?? "The assistance request was updated.");
      setConfirmRequestAction(null);
      await load(false);
    } catch (actionError) {
      notify("error", "Could not update request", getApiErrorMessage(actionError));
    } finally {
      setRequestActionId(null);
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
      notify("success", "Note recorded", `Request #${selectedRequest.id} is now in the incident timeline.`);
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
      if (incidentAction.action === "resolve") {
        await emergencyService.resolve(incidentAction.incident.id);
        notify("success", "Emergency resolved", `${incidentAction.incident.title} is closed.`);
      } else {
        await emergencyService.cancel(incidentAction.incident.id);
        notify("success", "Emergency cancelled", `${incidentAction.incident.title} has been cancelled.`);
      }
      setIncidentAction(null);
      await load(false);
    } catch (actionError) {
      notify("error", "Could not update emergency", getApiErrorMessage(actionError));
    } finally {
      setIncidentActionBusy(false);
    }
  }

  const liveEvents: LiveEvent[] = [];
  for (const update of data.updates) {
    const incident = incidentMap.get(update.incidentId);
    liveEvents.push({
      id: `update-${update.id}`,
      at: update.createdAt,
      title: incident?.title ?? `Incident #${update.incidentId}`,
      message: update.message,
      label: UPDATE_TYPE_LABELS[update.updateType],
      tone: update.updateType === "ALL_CLEAR" ? "success" : update.updateType === "NOTE" ? "neutral" : "info",
      source: "persisted",
    });
  }
  for (const request of data.requests) {
    const incident = incidentMap.get(request.incidentId);
    const incidentTitle = incident?.title ?? `Incident #${request.incidentId}`;
    const requestLabel = `Request #${request.id}`;
    if (request.acknowledgedAt) {
      liveEvents.push({
        id: `request-${request.id}-ack`,
        at: request.acknowledgedAt,
        title: incidentTitle,
        message: `${requestLabel} was acknowledged.`,
        label: "Acknowledged",
        tone: "info",
        source: "persisted",
      });
    }
    if (request.assistanceStartedAt) {
      liveEvents.push({
        id: `request-${request.id}-started`,
        at: request.assistanceStartedAt,
        title: incidentTitle,
        message: `${requestLabel} is now receiving assistance.`,
        label: "In progress",
        tone: "teal",
        source: "persisted",
      });
    }
    if (request.confirmedAt) {
      liveEvents.push({
        id: `request-${request.id}-confirmed`,
        at: request.confirmedAt,
        title: incidentTitle,
        message: `${requestLabel} was confirmed safe.`,
        label: "Confirmed",
        tone: "success",
        source: "persisted",
      });
    }
    if (request.cancelledAt) {
      liveEvents.push({
        id: `request-${request.id}-cancelled`,
        at: request.cancelledAt,
        title: incidentTitle,
        message: `${requestLabel} was cancelled.`,
        label: "Cancelled",
        tone: "neutral",
        source: "persisted",
      });
    }
  }
  for (const event of realtimeEvents) {
    const incident = event.incidentId ? incidentMap.get(event.incidentId) : null;
    liveEvents.push({
      id: `ws-${event.eventId}`,
      at: event.occurredAt,
      title: incident?.title ?? (event.buildingId ? buildingMap.get(event.buildingId)?.name ?? `Building #${event.buildingId}` : "Salama Access"),
      message: describeRealtimeEvent(event),
      label: REALTIME_EVENT_LABELS[event.eventType],
      tone: realtimeTone(event.eventType) as LiveTone,
      source: "websocket",
    });
  }
  liveEvents.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const statusChartData = (Object.keys(statusChartColors) as AssistanceStatus[]).map((status) => ({
    name: ASSISTANCE_STATUS_META[status].label,
    count: data.requests.filter((request) => request.status === status).length,
    color: statusChartColors[status],
  }));
  const requirementChartData = ACCESSIBILITY_REQUIREMENTS.map((requirement) => ({
    name: requirement.label,
    count: openRequests.filter((request) => request.requirements.includes(requirement.value)).length,
  })).filter((entry) => entry.count > 0);

  if (loading) {
    return <PageLoader label="Opening the emergency response command center" />;
  }

  if (error && data.incidents.length === 0) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Emergency response"
        title="Command center"
        description="Live incidents, assistance demand, and the responder queue. Data refreshes automatically every 8 seconds."
        actions={
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                {activeIncidents.length > 0 ? (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                ) : null}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${activeIncidents.length > 0 ? "bg-red-500" : "bg-emerald-500"}`}
                />
              </span>
              {refreshing
                ? "Refreshing…"
                : `${realtimeConnection === "connected" ? "Live · WebSocket" : "Fallback · polling"}${lastUpdated ? ` · ${formatTime(lastUpdated.toISOString())}` : ""}`}
            </span>
            <Link
              to="/app/responder/guidance"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#123f8f]/30 bg-white px-4 py-2 text-sm font-bold text-[#123f8f] hover:bg-blue-50"
              data-testid="responder-guidance-link"
            >
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              Guidance queue
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                setUpdateIncidentId(activeIncidents[0]?.id ?? null);
                setUpdateOpen(true);
              }}
              disabled={activeIncidents.length === 0}
              icon={<Megaphone className="h-4 w-4" aria-hidden="true" />}
            >
              Post update
            </Button>
            <Button
              variant="danger"
              onClick={() => setActivateOpen(true)}
              icon={<Siren className="h-4 w-4" aria-hidden="true" />}
            >
              Activate
            </Button>
          </>
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active incidents"
          value={activeIncidents.length}
          hint={activeIncidents[0]?.title ?? "No active emergency"}
          icon={<Siren className="h-5 w-5" />}
          tone={activeIncidents.length > 0 ? "danger" : "teal"}
        />
        <StatCard
          label="Pending requests"
          value={pendingCount}
          hint={pendingCount > 0 ? "Needs acknowledgement" : "Queue clear"}
          icon={<ClipboardList className="h-5 w-5" />}
          tone={pendingCount > 0 ? "warning" : "default"}
        />
        <StatCard
          label="Assistance in progress"
          value={inProgressCount}
          hint={inProgressCount > 0 ? "Responders are active" : "Nothing in progress"}
          icon={<Users className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Confirmed safe"
          value={confirmedCount}
          hint="Across all recorded requests"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="teal"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="active-incidents-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="active-incidents-title" className="text-lg font-bold text-slate-950">
                Active incidents
              </h2>
              <p className="mt-1 text-sm text-slate-600">Severity, location, and accessibility demand for each live incident.</p>
            </div>
            <Badge tone={activeIncidents.length > 0 ? "danger" : "success"} dot>
              {activeIncidents.length > 0 ? `${activeIncidents.length} live` : "All clear"}
            </Badge>
          </div>

          <div className="mt-4 space-y-3">
            {activeIncidents.length === 0 ? (
              <EmptyState
                compact
                icon={<ShieldAlert className="h-6 w-6" />}
                title="No active incidents"
                description="The command center is standing by. New activations will appear here automatically."
              />
            ) : (
              activeIncidents.map((incident) => {
                const building = buildingMap.get(incident.buildingId);
                const floor = incident.floorId
                  ? data.details[incident.buildingId]?.floors.find((item) => item.id === incident.floorId)
                  : null;
                const incidentSummary = data.summaries[incident.id];
                const incidentRequests = data.requests.filter(
                  (request) => request.incidentId === incident.id && request.status !== "CANCELLED",
                );
                const openForIncident = incidentRequests.filter(
                  (request) =>
                    request.status === "PENDING" ||
                    request.status === "ACKNOWLEDGED" ||
                    request.status === "ASSISTANCE_IN_PROGRESS",
                );
                const requirements = incidentSummary
                  ? [...new Set(incidentSummary.occupants.flatMap((occupant) => occupant.requirements))]
                  : [...new Set(openForIncident.flatMap((request) => request.requirements))];
                const autoGenerated = incidentRequests.filter((request) => request.autoGenerated).length;
                const selfRequested = incidentRequests.length - autoGenerated;
                return (
                  <article key={incident.id} className="rounded-xl border border-red-200 bg-red-50/40 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <IncidentTypeBadge type={incident.incidentType} />
                          <SeverityBadge severity={incident.severity} />
                          <IncidentStatusBadge status={incident.status} />
                        </div>
                        <h3 className="mt-2 text-base font-bold text-slate-950">{incident.title}</h3>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            {building?.name ?? `Building #${incident.buildingId}`}
                            {floor ? ` · ${floor.label}` : ""}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Started {formatRelativeTime(incident.startedAt)}
                          </span>
                        </p>
                        {incident.description ? (
                          <p className="mt-2 text-sm leading-6 text-slate-700">{incident.description}</p>
                        ) : null}
                        <p className="mt-2 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 text-[11px] leading-5 text-blue-900">
                          General emergency notification issued on activation · {autoGenerated} auto-identified individual
                          requests · {selfRequested} self-requested via SOS.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Link
                          to={`/app/emergencies/${incident.id}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                        >
                          Details
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setUpdateIncidentId(incident.id);
                            setUpdateOpen(true);
                          }}
                        >
                          Post update
                        </Button>
                        <Button
                          size="sm"
                          variant="teal"
                          onClick={() => setIncidentAction({ incident, action: "resolve" })}
                        >
                          Resolve
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setIncidentAction({ incident, action: "cancel" })}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-red-100 pt-3 text-center sm:grid-cols-4">
                      <div>
                        <p className="text-lg font-bold text-slate-950">{incidentSummary?.registeredOccupants ?? "—"}</p>
                        <p className="text-[11px] font-semibold text-slate-500">Registered on floor</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-red-700">
                          {incidentSummary?.occupantsRequiringAssistance ?? incidentRequests.length}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500">Require assistance</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-amber-700">
                          {incidentSummary?.requestsOutstanding ?? incidentRequests.filter((request) => request.status === "PENDING").length}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500">Outstanding</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-teal-700">
                          {incidentSummary?.requestsCompleted ?? incidentRequests.filter((request) => request.status === "ASSISTANCE_CONFIRMED").length}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500">Confirmed</p>
                      </div>
                    </div>

                    <div className="mt-3">
                      {requirements.length > 0 ? (
                        <RequirementTags requirements={requirements} />
                      ) : (
                        <p className="text-xs text-slate-500">No accessibility requirements recorded for open requests.</p>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="live-feed-title">
            <div className="border-b border-slate-100 bg-[#0b1f3a] px-5 py-4 text-white">
              <div className="flex items-center justify-between gap-3">
                <h2 id="live-feed-title" className="flex items-center gap-2 text-sm font-bold">
                  <Radio className="h-4 w-4 text-teal-300" aria-hidden="true" />
                  Live incident feed
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-300" aria-hidden="true" />
                  {realtimeConnection === "connected" ? "WebSocket + 8s refresh" : "Polling 8s fallback"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">Newest updates and status changes first.</p>
            </div>
            <div className="max-h-[420px] overflow-y-auto p-3">
              {liveEvents.length === 0 ? (
                <div className="px-2 py-10 text-center">
                  <BellRing className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">No live events yet</p>
                  <p className="mt-1 text-xs text-slate-500">Incident updates and request status changes appear here.</p>
                </div>
              ) : (
                <ol className="space-y-2">
                  {liveEvents.slice(0, 16).map((event) => (
                    <li key={event.id} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate text-xs font-bold text-slate-900">{event.title}</p>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${liveToneClasses[event.tone]}`}>
                          {event.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{event.message}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-medium text-slate-400">
                        <span>{formatDateTime(event.at)}</span>
                        <span className={event.source === "websocket" ? "font-bold text-teal-700" : ""}>
                          {event.source === "websocket" ? "WebSocket" : "Persisted timeline"}
                        </span>
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="demand-chart-title">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="demand-chart-title" className="text-lg font-bold text-slate-950">
                  Accessibility demand
                </h2>
                <p className="mt-1 text-sm text-slate-600">Open requests by requirement.</p>
              </div>
              <Accessibility className="h-5 w-5 text-[#0f766e]" aria-hidden="true" />
            </div>
            {requirementChartData.length > 0 ? (
              <>
                <div className="mt-4 h-56" role="img" aria-label="Bar chart of accessibility requirements across open requests">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={requirementChartData} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={116}
                        tick={{ fontSize: 9, fill: "#475569" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value) => String(value).replace(" assistance", "").replace(" instructions", "")}
                      />
                      <Tooltip cursor={{ fill: "#f1f5f9" }} />
                      <Bar dataKey="count" name="Open requests" fill="#0f766e" radius={[0, 5, 5, 0]} barSize={12}>
                        {requirementChartData.map((entry) => (
                          <Cell key={entry.name} fill="#0f766e" />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="sr-only">
                  {requirementChartData.map((entry) => `${entry.name}: ${entry.count}`).join(". ")}
                </p>
              </>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                No open requests with accessibility requirements right now.
              </p>
            )}
          </section>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="queue-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="queue-title" className="text-lg font-bold text-slate-950">
              Response queue
            </h2>
            <p className="mt-1 text-sm text-slate-600">Work across the queue without leaving the command center.</p>
          </div>
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Activity className="h-4 w-4 text-teal-700" aria-hidden="true" />
            {pluralize(openRequests.length, "open request")}
          </span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((status) => {
            const meta = ASSISTANCE_STATUS_META[status];
            const requests = data.requests
              .filter((request) => request.status === status)
              .sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority]);
            return (
              <section key={status} className="flex min-h-40 flex-col rounded-xl border border-slate-200 bg-slate-50/60" aria-labelledby={`queue-${status}`}>
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5">
                  <h3 id={`queue-${status}`} className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    {meta.label}
                  </h3>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-700 shadow-sm">
                    {requests.length}
                  </span>
                </div>
                <div className="flex-1 space-y-2 p-2">
                  {requests.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500">
                      Nothing here.
                    </p>
                  ) : (
                    requests.map((request) => {
                      const incident = requestIncident(request);
                      const assigned = isAssignedElsewhere(request);
                      return (
                        <article key={request.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-xs font-bold text-slate-950">Request #{request.id}</p>
                                <Badge tone={request.autoGenerated ? "teal" : "info"} className="text-[9px]">
                                  {request.autoGenerated ? "Auto" : "SOS"}
                                </Badge>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-700">
                                {request.requesterFirstName} {request.requesterLastName}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">{incident?.title ?? "Incident"}</p>
                            </div>
                            <PriorityBadge priority={request.priority} />
                          </div>

                          <p className="mt-1.5 flex items-start gap-1 text-[11px] leading-4 text-slate-600">
                            <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                            {requestLocation(request)}
                          </p>
                          {request.locationNote ? (
                            <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-600">{request.locationNote}</p>
                          ) : null}
                          {request.requirements.length > 0 ? (
                            <div className="mt-2">
                              <RequirementTags requirements={request.requirements} />
                            </div>
                          ) : null}
                          {request.notes ? (
                            <p className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] leading-4 text-slate-600">{request.notes}</p>
                          ) : null}
                          {request.assignedResponderId ? (
                            <p className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                              <UserCheck className="h-3 w-3" aria-hidden="true" />
                              Responder #{request.assignedResponderId}
                              {request.assignedResponderId === user?.id ? " (you)" : ""}
                            </p>
                          ) : null}
                          {assigned ? (
                            <p className="mt-2 rounded-lg bg-amber-50 p-2 text-[10px] font-semibold text-amber-800">
                              Assigned to another responder. Only that responder or an administrator can update this request.
                            </p>
                          ) : null}
                          {request.acknowledgedAt && status !== "PENDING" ? (
                            <p className="mt-1 text-[10px] text-slate-400">Acknowledged {formatDateTime(request.acknowledgedAt)}</p>
                          ) : null}
                          {request.assistanceStartedAt ? (
                            <p className="mt-1 text-[10px] text-slate-400">Started {formatDateTime(request.assistanceStartedAt)}</p>
                          ) : null}
                          {request.confirmedAt ? (
                            <p className="mt-1 text-[10px] text-slate-400">Confirmed {formatDateTime(request.confirmedAt)}</p>
                          ) : null}

                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setSelectedRequestId(request.id)}
                            >
                              Open
                            </Button>
                            {status === "PENDING" ? (
                              <Button
                                size="sm"
                                variant="primary"
                                loading={requestActionId === request.id}
                                onClick={() => void transitionRequest(request, "ACKNOWLEDGED")}
                              >
                                Acknowledge
                              </Button>
                            ) : null}
                            {status === "ACKNOWLEDGED" ? (
                              <Button
                                size="sm"
                                variant="teal"
                                loading={requestActionId === request.id}
                                disabled={assigned}
                                onClick={() => void transitionRequest(request, "ASSISTANCE_IN_PROGRESS")}
                              >
                                Start assistance
                              </Button>
                            ) : null}
                            {status === "ASSISTANCE_IN_PROGRESS" ? (
                              <Button
                                size="sm"
                                variant="teal"
                                loading={requestActionId === request.id}
                                disabled={assigned}
                                onClick={() => setConfirmRequestAction({ request, status: "ASSISTANCE_CONFIRMED" })}
                              >
                                Confirm safe
                              </Button>
                            ) : null}
                            {status === "ACKNOWLEDGED" || status === "ASSISTANCE_IN_PROGRESS" ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={assigned || requestActionId === request.id}
                                onClick={() => setConfirmRequestAction({ request, status: "CANCELLED" })}
                              >
                                Cancel
                              </Button>
                            ) : null}
                            {status === "ASSISTANCE_CONFIRMED" ? (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                Person safe
                              </span>
                            ) : null}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <ClipboardList className="h-4 w-4 text-slate-500" aria-hidden="true" />
            {statusChartData.map((item) => `${item.name}: ${item.count}`).join(" · ")}
          </span>
          <Link to="/app/buildings" className="inline-flex items-center gap-1.5 font-bold text-[#123f8f] hover:underline">
            Building information
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <Modal
        open={Boolean(selectedRequest)}
        onClose={() => setSelectedRequestId(null)}
        title={selectedRequest ? `Assistance request #${selectedRequest.id}` : "Assistance request"}
        description="Review requirements, record notes, and progress the request. Every status change and note is written to the incident timeline."
        size="lg"
        footer={
          selectedRequest ? (
            <>
              {selectedRequest.status === "PENDING" ? (
                <Button variant="primary" loading={requestActionId === selectedRequest.id} onClick={() => void transitionRequest(selectedRequest, "ACKNOWLEDGED")}>
                  Acknowledge
                </Button>
              ) : null}
              {selectedRequest.status === "ACKNOWLEDGED" ? (
                <Button variant="teal" loading={requestActionId === selectedRequest.id} onClick={() => void transitionRequest(selectedRequest, "ASSISTANCE_IN_PROGRESS")}>
                  Start assistance
                </Button>
              ) : null}
              {selectedRequest.status === "ASSISTANCE_IN_PROGRESS" ? (
                <Button variant="teal" loading={requestActionId === selectedRequest.id} onClick={() => setConfirmRequestAction({ request: selectedRequest, status: "ASSISTANCE_CONFIRMED" })}>
                  Confirm safe
                </Button>
              ) : null}
              {selectedRequest.status === "ACKNOWLEDGED" || selectedRequest.status === "ASSISTANCE_IN_PROGRESS" ? (
                <Button variant="ghost" disabled={isAssignedElsewhere(selectedRequest)} onClick={() => setConfirmRequestAction({ request: selectedRequest, status: "CANCELLED" })}>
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
              <Badge tone="neutral">{requestLocation(selectedRequest)}</Badge>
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
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Location note</dt>
                <dd className="mt-1 text-slate-800">{selectedRequest.locationNote || "Not specified"}</dd>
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
              <label htmlFor="responder-request-notes" className="text-sm font-bold text-slate-900">
                Responder notes
              </label>
              <p className="mt-1 text-xs text-slate-600">Saving adds a timestamped note to the incident timeline.</p>
              <textarea
                id="responder-request-notes"
                value={noteText}
                maxLength={2000}
                rows={4}
                onChange={(event) => setNoteText(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-[#123f8f]"
                placeholder="Record confirmed location, communication preference, or action taken."
              />
            </div>
          </div>
        ) : null}
      </Modal>

      <ActivateEmergencyDialog
        open={activateOpen}
        buildings={data.buildings}
        onClose={() => setActivateOpen(false)}
        onCreated={() => {
          void load(false);
        }}
      />

      <IncidentUpdateDialog
        open={updateOpen}
        incidents={activeIncidents}
        defaultIncidentId={updateIncidentId}
        onClose={() => setUpdateOpen(false)}
        onCreated={() => {
          void load(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmRequestAction)}
        onClose={() => setConfirmRequestAction(null)}
        onConfirm={() => {
          if (confirmRequestAction) {
            void transitionRequest(confirmRequestAction.request, confirmRequestAction.status);
          }
        }}
        title={confirmRequestAction?.status === "ASSISTANCE_CONFIRMED" ? "Confirm this person is safe?" : "Cancel this request?"}
        description={
          confirmRequestAction
            ? `Request #${confirmRequestAction.request.id} will be marked ${
                confirmRequestAction.status === "ASSISTANCE_CONFIRMED" ? "confirmed" : "cancelled"
              }.`
            : ""
        }
        confirmLabel={confirmRequestAction?.status === "ASSISTANCE_CONFIRMED" ? "Confirm safe" : "Cancel request"}
        busy={requestActionId === confirmRequestAction?.request.id}
        tone={confirmRequestAction?.status === "CANCELLED" ? "danger" : "primary"}
      >
        {confirmRequestAction?.status === "ASSISTANCE_CONFIRMED"
          ? "Confirm only after assistance has been completed and the person is safe. This is timestamped and auditable."
          : "Cancel only when assistance is no longer needed or the request was created in error."}
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(incidentAction)}
        onClose={() => setIncidentAction(null)}
        onConfirm={() => void onIncidentAction()}
        title={incidentAction?.action === "resolve" ? "Resolve this emergency?" : "Cancel this emergency?"}
        description={
          incidentAction
            ? `${incidentAction.incident.title} will be marked ${incidentAction.action === "resolve" ? "resolved" : "cancelled"}.`
            : ""
        }
        confirmLabel={incidentAction?.action === "resolve" ? "Resolve emergency" : "Cancel emergency"}
        busy={incidentActionBusy}
        tone={incidentAction?.action === "cancel" ? "danger" : "primary"}
      >
        {incidentAction?.action === "resolve"
          ? "Resolve only when the emergency is over and occupants are safe."
          : "Cancelling indicates a false alarm or withdrawn activation."}
      </ConfirmDialog>
    </div>
  );
}
