import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Plus,
  Radio,
  ShieldAlert,
  Siren,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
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
import { BuildingFormDialog } from "../components/domain/BuildingFormDialog";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState, PageLoader } from "../components/ui/Feedback";
import { PageHeader, StatCard } from "../components/ui/Page";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { getApiErrorMessage } from "../services/api";
import { assistanceService, buildingService, emergencyService } from "../services/salama-access";
import type {
  AssistanceRequestResponse,
  AssistanceStatus,
  BuildingDetailResponse,
  BuildingOccupantResponse,
  BuildingResponse,
  EmergencyIncidentResponse,
  SeverityLevel,
} from "../types/domain";
import { ASSISTANCE_STATUS_META, SEVERITY_META } from "../utils/domain";
import { formatDateTime, formatRelativeTime, pluralize } from "../utils/format";

interface AdminData {
  buildings: BuildingResponse[];
  incidents: EmergencyIncidentResponse[];
  pending: AssistanceRequestResponse[];
  requests: AssistanceRequestResponse[];
  details: Record<number, BuildingDetailResponse>;
  occupants: Record<number, BuildingOccupantResponse[]>;
}

const emptyData: AdminData = {
  buildings: [],
  incidents: [],
  pending: [],
  requests: [],
  details: {},
  occupants: {},
};

const statusOrder: AssistanceStatus[] = [
  "PENDING",
  "ACKNOWLEDGED",
  "ASSISTANCE_IN_PROGRESS",
  "ASSISTANCE_CONFIRMED",
  "CANCELLED",
];

const statusColors: Record<AssistanceStatus, string> = {
  PENDING: "#d97706",
  ACKNOWLEDGED: "#123f8f",
  ASSISTANCE_IN_PROGRESS: "#0f766e",
  ASSISTANCE_CONFIRMED: "#15803d",
  CANCELLED: "#94a3b8",
};

const severityOrder: SeverityLevel[] = ["LOW", "MODERATE", "HIGH", "CRITICAL"];

export function AdminDashboard() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<AdminData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [activateOpen, setActivateOpen] = useState(false);
  const [actionRequestId, setActionRequestId] = useState<number | null>(null);
  const [incidentAction, setIncidentAction] = useState<{ incident: EmergencyIncidentResponse; action: "resolve" | "cancel" } | null>(
    null,
  );
  const [incidentActionBusy, setIncidentActionBusy] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  async function load(withLoading = true) {
    if (withLoading) {
      setLoading(true);
    }
    setError(null);
    try {
      const [buildings, incidents, pending, requests] = await Promise.all([
        buildingService.list(),
        emergencyService.history(),
        assistanceService.pending(),
        assistanceService.all(),
      ]);

      const ownedIds = new Set(
        buildings.filter((building) => building.administratorId === user?.id).map((building) => building.id),
      );

      const [detailEntries, occupantEntries] = await Promise.all([
        Promise.all(
          [...ownedIds].map(async (id) => {
            try {
              return [id, await buildingService.detail(id)] as const;
            } catch {
              return null;
            }
          }),
        ),
        Promise.all(
          [...ownedIds].map(async (id) => {
            try {
              return [id, await buildingService.occupants(id)] as const;
            } catch {
              return null;
            }
          }),
        ),
      ]);

      const details: Record<number, BuildingDetailResponse> = {};
      for (const entry of detailEntries) {
        if (entry) {
          details[entry[0]] = entry[1];
        }
      }
      const occupants: Record<number, BuildingOccupantResponse[]> = {};
      for (const entry of occupantEntries) {
        if (entry) {
          occupants[entry[0]] = entry[1];
        }
      }

      setData({ buildings, incidents, pending, requests, details, occupants });
      setLastUpdated(new Date());
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      if (withLoading) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    void load();
  }, [user?.id]);

  const ownedBuildings = data.buildings.filter((building) => building.administratorId === user?.id);
  const ownedIds = new Set(ownedBuildings.map((building) => building.id));
  const ownedIncidents = data.incidents.filter((incident) => ownedIds.has(incident.buildingId));
  const activeIncidents = ownedIncidents.filter((incident) => incident.status === "ACTIVE");
  const ownedIncidentIds = new Set(ownedIncidents.map((incident) => incident.id));
  const pendingRequests = data.pending.filter((request) => ownedIncidentIds.has(request.incidentId));
  const ownedRequests = data.requests.filter((request) => ownedIncidentIds.has(request.incidentId));
  const occupants = Object.values(data.occupants).flat();
  const buildingMap = new Map(data.buildings.map((building) => [building.id, building]));
  const incidentMap = new Map(data.incidents.map((incident) => [incident.id, incident]));

  const severityData = severityOrder.map((severity) => ({
    name: SEVERITY_META[severity].label,
    count: ownedIncidents.filter((incident) => incident.severity === severity).length,
    color: SEVERITY_META[severity].tone === "danger" ? "#dc2626" : severity === "HIGH" ? "#d97706" : severity === "MODERATE" ? "#123f8f" : "#64748b",
  }));
  const severityTotal = severityData.reduce((total, item) => total + item.count, 0);

  const statusData = statusOrder.map((status) => ({
    name: ASSISTANCE_STATUS_META[status].label,
    count: ownedRequests.filter((request) => request.status === status).length,
    color: statusColors[status],
  }));
  const requestTotal = statusData.reduce((total, item) => total + item.count, 0);

  function floorName(incident: EmergencyIncidentResponse): string | null {
    if (!incident.floorId) {
      return null;
    }
    return data.details[incident.buildingId]?.floors.find((floor) => floor.id === incident.floorId)?.label ?? null;
  }

  async function acknowledgeRequest(request: AssistanceRequestResponse) {
    setActionRequestId(request.id);
    try {
      await assistanceService.acknowledge(request.id);
      notify("success", "Request acknowledged", `You are now assigned to request #${request.id}.`);
      await load(false);
    } catch (acknowledgeError) {
      notify("error", "Could not acknowledge request", getApiErrorMessage(acknowledgeError));
    } finally {
      setActionRequestId(null);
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
        notify("success", "Emergency resolved", `${incidentAction.incident.title} is now closed.`);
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

  if (loading) {
    return <PageLoader label="Loading your administrator overview" />;
  }

  if (error && data.buildings.length === 0) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administrator"
        title="Building safety overview"
        description="Manage your buildings, monitor incidents, and keep the assistance queue moving."
        actions={
          <>
            <span className="hidden text-xs text-slate-500 sm:inline">
              {lastUpdated ? `Updated ${formatRelativeTime(lastUpdated.toISOString())}` : null}
            </span>
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(true)}
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Add building
            </Button>
            <Button
              variant="danger"
              onClick={() => setActivateOpen(true)}
              icon={<Siren className="h-4 w-4" aria-hidden="true" />}
            >
              Activate emergency
            </Button>
          </>
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {activeIncidents.length > 0 ? (
        <section className="rounded-2xl border border-red-200 bg-red-50 p-5" aria-labelledby="admin-alert-title">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="relative mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="admin-alert-title" className="font-bold text-red-950">
                  {pluralize(activeIncidents.length, "active incident")} in your buildings
                </h2>
                <p className="mt-1 text-sm text-red-800">
                  {pendingRequests.length > 0
                    ? `${pluralize(pendingRequests.length, "assistance request")} waiting for acknowledgement.`
                    : "All assistance requests have been acknowledged."}
                </p>
              </div>
            </div>
            <Link
              to="/app/responder"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
            >
              <Radio className="h-4 w-4" aria-hidden="true" />
              Open command center
            </Link>
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Buildings you manage"
          value={ownedBuildings.length}
          hint={data.buildings.length > ownedBuildings.length ? `${data.buildings.length} total on Salama Access` : "All registered buildings"}
          icon={<Building2 className="h-5 w-5" />}
        />
        <StatCard
          label="Registered occupants"
          value={occupants.length}
          hint={occupants.filter((occupant) => occupant.requirements.length > 0).length > 0
            ? `${occupants.filter((occupant) => occupant.requirements.length > 0).length} with accessibility needs`
            : "No accessibility needs recorded"}
          icon={<Users className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Active incidents"
          value={activeIncidents.length}
          hint={activeIncidents[0]?.title ?? "No active emergency"}
          icon={<Siren className="h-5 w-5" />}
          tone={activeIncidents.length > 0 ? "danger" : "teal"}
        />
        <StatCard
          label="Pending requests"
          value={pendingRequests.length}
          hint={pendingRequests.length > 0 ? "Requires responder action" : "Queue is clear"}
          icon={<ClipboardList className="h-5 w-5" />}
          tone={pendingRequests.length > 0 ? "warning" : "default"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="admin-incidents-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="admin-incidents-title" className="text-lg font-bold text-slate-950">
                  Incidents in your buildings
                </h2>
                <p className="mt-1 text-sm text-slate-600">Active and historical incidents for the buildings you administer.</p>
              </div>
              <Badge tone={activeIncidents.length > 0 ? "danger" : "neutral"}>
                {activeIncidents.length} active
              </Badge>
            </div>

            <div className="mt-4 space-y-3">
              {ownedIncidents.length === 0 ? (
                <EmptyState
                  compact
                  icon={<ShieldAlert className="h-6 w-6" />}
                  title="No incidents recorded"
                  description="When an emergency is activated for one of your buildings, it will appear here with its live response status."
                  action={
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setActivateOpen(true)}
                      icon={<Siren className="h-4 w-4" aria-hidden="true" />}
                    >
                      Activate emergency
                    </Button>
                  }
                />
              ) : (
                ownedIncidents.slice(0, 6).map((incident) => {
                  const building = buildingMap.get(incident.buildingId);
                  return (
                    <article key={incident.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <IncidentStatusBadge status={incident.status} />
                            <IncidentTypeBadge type={incident.incidentType} />
                            <SeverityBadge severity={incident.severity} />
                          </div>
                          <h3 className="mt-2 text-sm font-bold text-slate-950">{incident.title}</h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {building?.name ?? `Building #${incident.buildingId}`}
                            {floorName(incident) ? ` · ${floorName(incident)}` : ""} · Started {formatDateTime(incident.startedAt)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/app/emergencies/${incident.id}`}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                          >
                            Details
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                          {incident.status === "ACTIVE" ? (
                            <>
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
                            </>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="admin-pending-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="admin-pending-title" className="text-lg font-bold text-slate-950">
                  Pending assistance
                </h2>
                <p className="mt-1 text-sm text-slate-600">Requests waiting for a first responder acknowledgement.</p>
              </div>
              <Link to="/app/responder" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#123f8f] hover:underline">
                Command center
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {pendingRequests.length === 0 ? (
                <EmptyState
                  compact
                  icon={<CheckCircle2 className="h-6 w-6" />}
                  title="No pending requests"
                  description="Every assistance request in your buildings has been acknowledged or closed."
                />
              ) : (
                pendingRequests.map((request) => {
                  const incident = incidentMap.get(request.incidentId);
                  return (
                    <article key={request.id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <AssistanceStatusBadge status={request.status} />
                            <PriorityBadge priority={request.priority} />
                            <span className="text-xs font-semibold text-slate-500">Request #{request.id}</span>
                          </div>
                          <p className="mt-2 text-sm font-bold text-slate-950">{incident?.title ?? "Active incident"}</p>
                          <p className="mt-1 text-xs text-slate-600">
                            {incident ? buildingMap.get(incident.buildingId)?.name ?? `Building #${incident.buildingId}` : "Building"}
                            {request.locationNote ? ` · ${request.locationNote}` : ""}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="primary"
                          loading={actionRequestId === request.id}
                          onClick={() => void acknowledgeRequest(request)}
                        >
                          Acknowledge
                        </Button>
                      </div>
                      <div className="mt-3">
                        <RequirementTags requirements={request.requirements} />
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="severity-chart-title">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="severity-chart-title" className="text-lg font-bold text-slate-950">
                  Incident severity
                </h2>
                <p className="mt-1 text-sm text-slate-600">All recorded incidents in your buildings.</p>
              </div>
              <Activity className="h-5 w-5 text-[#123f8f]" aria-hidden="true" />
            </div>
            {severityTotal > 0 ? (
              <>
                <div className="mt-4 h-52" role="img" aria-label={`Bar chart of ${severityTotal} incidents by severity`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={severityData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "#f1f5f9" }} />
                      <Bar dataKey="count" name="Incidents" radius={[6, 6, 0, 0]}>
                        {severityData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="sr-only">
                  {severityData.map((entry) => `${entry.name}: ${entry.count}`).join(". ")}
                </p>
              </>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No incident data to chart yet.</p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="request-chart-title">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="request-chart-title" className="text-lg font-bold text-slate-950">
                  Assistance workload
                </h2>
                <p className="mt-1 text-sm text-slate-600">Requests by current response status.</p>
              </div>
              <ClipboardList className="h-5 w-5 text-[#0f766e]" aria-hidden="true" />
            </div>
            {requestTotal > 0 ? (
              <>
                <div className="mt-4 h-52" role="img" aria-label={`Bar chart of ${requestTotal} assistance requests by status`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false} interval={0} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "#f1f5f9" }} />
                      <Bar dataKey="count" name="Requests" radius={[6, 6, 0, 0]}>
                        {statusData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="sr-only">
                  {statusData.map((entry) => `${entry.name}: ${entry.count}`).join(". ")}
                </p>
              </>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No assistance requests to chart yet.</p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="admin-buildings-title">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="admin-buildings-title" className="text-lg font-bold text-slate-950">
                  Your buildings
                </h2>
                <p className="mt-1 text-sm text-slate-600">Occupancy and preparedness at a glance.</p>
              </div>
              <Building2 className="h-5 w-5 text-[#123f8f]" aria-hidden="true" />
            </div>

            <div className="mt-4 space-y-2">
              {ownedBuildings.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Building2 className="h-6 w-6" />}
                  title="No buildings yet"
                  description="Create your first building to add floors, evacuation points, and occupants."
                  action={
                    <Button size="sm" onClick={() => setCreateOpen(true)} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                      Create building
                    </Button>
                  }
                />
              ) : (
                ownedBuildings.map((building) => {
                  const detail = data.details[building.id];
                  const occupantCount = data.occupants[building.id]?.length ?? 0;
                  const hasIncident = activeIncidents.some((incident) => incident.buildingId === building.id);
                  return (
                    <Link
                      key={building.id}
                      to={`/app/buildings/${building.id}`}
                      className="block rounded-xl border border-slate-200 p-3.5 transition hover:border-[#123f8f]/40 hover:bg-blue-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-950">{building.name}</p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {building.addressLine}, {building.city}
                          </p>
                        </div>
                        {hasIncident ? <Badge tone="danger">Active</Badge> : <Badge tone="success">Clear</Badge>}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span>{detail?.floors.length ?? 0} floors</span>
                        <span>{detail?.evacuationPoints.length ?? 0} points</span>
                        <span>{occupantCount} occupants</span>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>

      <BuildingFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={() => {
          void load(false);
        }}
      />

      <ActivateEmergencyDialog
        open={activateOpen}
        buildings={data.buildings}
        onClose={() => setActivateOpen(false)}
        onCreated={() => {
          void load(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(incidentAction)}
        onClose={() => setIncidentAction(null)}
        onConfirm={() => void onIncidentAction()}
        title={incidentAction?.action === "resolve" ? "Resolve this emergency?" : "Cancel this emergency?"}
        description={
          incidentAction
            ? `${incidentAction.incident.title} will be marked ${incidentAction.action === "resolve" ? "resolved" : "cancelled"} and the change is added to the incident timeline.`
            : ""
        }
        confirmLabel={incidentAction?.action === "resolve" ? "Resolve emergency" : "Cancel emergency"}
        busy={incidentActionBusy}
        tone={incidentAction?.action === "cancel" ? "danger" : "primary"}
      >
        {incidentAction?.action === "resolve"
          ? "Resolve only when the emergency is over and occupants are safe. Assistance requests are retained for audit."
          : "Cancelling indicates a false alarm or withdrawn activation. Responders will see the incident as cancelled."}
      </ConfirmDialog>
    </div>
  );
}
