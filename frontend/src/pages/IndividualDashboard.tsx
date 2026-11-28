import {
  Accessibility,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock3,
  LifeBuoy,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Siren,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AccessibleInstructions } from "../components/domain/AccessibleInstructions";
import { AssistanceStatusBadge, EvacuationPointBadge, PriorityBadge, RequirementTags } from "../components/domain/Badges";
import { SosDialog } from "../components/domain/SosDialog";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState, PageLoader } from "../components/ui/Feedback";
import { FormField, Input, Select } from "../components/ui/Form";
import { Modal } from "../components/ui/Modal";
import { PageHeader, StatCard } from "../components/ui/Page";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { usePolling } from "../hooks/usePolling";
import { getApiErrorMessage, getFieldErrors, isNotFound } from "../services/api";
import { guidanceService } from "../services/guidance";
import { assistanceService, buildingService, emergencyService, profileService } from "../services/salama-access";
import type {
  AccessibilityProfileResponse,
  AssistanceRequestResponse,
  BuildingDetailResponse,
  BuildingResponse,
  EmergencyIncidentResponse,
  GuidanceSessionResponse,
} from "../types/domain";
import { GUIDANCE_OUTCOME_META } from "../utils/domain";
import { formatDateTime, formatRelativeTime } from "../utils/format";

interface DashboardData {
  profile: AccessibilityProfileResponse | null;
  myBuildings: BuildingResponse[];
  buildings: BuildingResponse[];
  activeIncidents: EmergencyIncidentResponse[];
  incidents: EmergencyIncidentResponse[];
  requests: AssistanceRequestResponse[];
  guidanceSessions: GuidanceSessionResponse[];
  details: Record<number, BuildingDetailResponse>;
}

const emptyData: DashboardData = {
  profile: null,
  myBuildings: [],
  buildings: [],
  activeIncidents: [],
  incidents: [],
  requests: [],
  guidanceSessions: [],
  details: {},
};

function requestActivity(request: AssistanceRequestResponse): string | null {
  return (
    request.confirmedAt ??
    request.cancelledAt ??
    request.assistanceStartedAt ??
    request.acknowledgedAt ??
    null
  );
}

export function IndividualDashboard() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<DashboardData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [sosOpen, setSosOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [unregisterTarget, setUnregisterTarget] = useState<BuildingResponse | null>(null);
  const [registerBuildingId, setRegisterBuildingId] = useState<string>("");
  const [unitLabel, setUnitLabel] = useState("");
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [unregistering, setUnregistering] = useState(false);

  async function load(withLoading = true) {
    if (withLoading) {
      setLoading(true);
    }
    setError(null);
    try {
      const [profile, myBuildings, buildings, activeIncidents, incidents, requests] = await Promise.all([
        profileService.mine().catch((profileError: unknown) => {
          if (isNotFound(profileError)) {
            return null;
          }
          throw profileError;
        }),
        buildingService.myBuildings(),
        buildingService.list(),
        emergencyService.active(),
        emergencyService.history(),
        assistanceService.mine(),
      ]);

      const detailIds = new Set<number>([
        ...myBuildings.map((building) => building.id),
        ...activeIncidents.map((incident) => incident.buildingId),
      ]);
      const detailEntries = await Promise.all(
        [...detailIds].map(async (id) => {
          try {
            return [id, await buildingService.detail(id)] as const;
          } catch {
            return null;
          }
        }),
      );
      const details: Record<number, BuildingDetailResponse> = {};
      for (const entry of detailEntries) {
        if (entry) {
          details[entry[0]] = entry[1];
        }
      }

      const guidanceEntries = await Promise.all(
        activeIncidents.map(async (incident) => {
          try {
            return await guidanceService.forIncident(incident.id);
          } catch {
            return [] as GuidanceSessionResponse[];
          }
        }),
      );
      const guidanceSessions = guidanceEntries.flat();

      setData({ profile, myBuildings, buildings, activeIncidents, incidents, requests, guidanceSessions, details });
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
  }, []);

  usePolling(() => load(false), 20_000, !loading);

  const registeredIds = new Set(data.myBuildings.map((building) => building.id));
  const activeForBuildings = data.activeIncidents.filter((incident) => registeredIds.has(incident.buildingId));
  const activeIncident = activeForBuildings[0] ?? null;
  const myGuidance = data.guidanceSessions.filter((session) => session.userId === user?.id);
  const activeGuidance =
    myGuidance.find((session) => session.incidentId === activeIncident?.id) ?? myGuidance[0] ?? null;
  const focusBuildingId = activeForBuildings[0]?.buildingId ?? data.myBuildings[0]?.id ?? null;
  const focusDetail = focusBuildingId ? data.details[focusBuildingId] ?? null : null;
  const openRequests = data.requests.filter(
    (request) => request.status !== "ASSISTANCE_CONFIRMED" && request.status !== "CANCELLED",
  );
  const unregisteredBuildings = data.buildings.filter((building) => !registeredIds.has(building.id));
  const incidentMap = new Map(data.incidents.map((incident) => [incident.id, incident]));
  const buildingMap = new Map(data.buildings.map((building) => [building.id, building]));

  function buildingName(id: number): string {
    return buildingMap.get(id)?.name ?? `Building #${id}`;
  }

  function floorName(incident: EmergencyIncidentResponse): string | null {
    if (!incident.floorId) {
      return null;
    }
    return data.details[incident.buildingId]?.floors.find((floor) => floor.id === incident.floorId)?.label ?? null;
  }

  async function onRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRegisterError(null);
    if (!registerBuildingId) {
      setRegisterError("Select a building to register.");
      return;
    }
    setRegistering(true);
    try {
      const building = data.buildings.find((item) => item.id === Number(registerBuildingId));
      await buildingService.registerOccupant(Number(registerBuildingId), { unitLabel: unitLabel.trim() || null });
      notify("success", "Building registered", `You are now connected to ${building?.name ?? "the building"}.`);
      setRegisterOpen(false);
      setRegisterBuildingId("");
      setUnitLabel("");
      await load(false);
    } catch (registerFailure) {
      setRegisterError(getApiErrorMessage(registerFailure));
      const fieldErrors = getFieldErrors(registerFailure);
      if (Object.keys(fieldErrors).length > 0) {
        setRegisterError(Object.values(fieldErrors)[0]);
      }
    } finally {
      setRegistering(false);
    }
  }

  async function onUnregister() {
    if (!unregisterTarget) {
      return;
    }
    setUnregistering(true);
    try {
      await buildingService.unregisterOccupant(unregisterTarget.id);
      notify("success", "Building removed", `${unregisterTarget.name} is no longer linked to your profile.`);
      setUnregisterTarget(null);
      await load(false);
    } catch (unregisterError) {
      notify("error", "Could not remove building", getApiErrorMessage(unregisterError));
    } finally {
      setUnregistering(false);
    }
  }

  if (loading) {
    return <PageLoader label="Loading your safety dashboard" />;
  }

  if (error && data.buildings.length === 0) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My safety"
        title={`Good to see you, ${user?.firstName ?? "there"}.`}
        description="Your accessibility context, building links, active incidents, and assistance requests in one place."
        actions={
          <>
            <span className="hidden text-xs text-slate-500 sm:inline">
              {lastUpdated ? `Updated ${formatRelativeTime(lastUpdated.toISOString())}` : "Not updated yet"}
            </span>
            <Link
              to="/app/profile"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
            >
              <UserRound className="h-4 w-4" aria-hidden="true" />
              Edit profile
            </Link>
          </>
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {activeForBuildings.length > 0 ? (
        <section
          className="rounded-2xl border border-red-300 bg-red-600 p-5 text-white shadow-lg shadow-red-900/10 sm:p-6"
          aria-labelledby="active-emergency-title"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <span className="relative mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-100">Active emergency in your building</p>
                <h2 id="active-emergency-title" className="mt-1 text-xl font-bold">
                  {activeIncident?.title ?? "Emergency active"}
                </h2>
                <p className="mt-1 text-sm text-red-50">
                  {activeIncident
                    ? `${buildingName(activeIncident.buildingId)}${floorName(activeIncident) ? ` · ${floorName(activeIncident)}` : ""}`
                    : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeGuidance ? (
                <Link
                  to={`/app/emergencies/${activeGuidance.incidentId}/guidance/${activeGuidance.id}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  data-testid="individual-guidance-link"
                >
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  Open my guidance
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
              <Link
                to={activeIncident ? `/app/emergencies/${activeIncident.id}` : "/app/map"}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                View incident
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <span className="rounded-xl border border-white/30 px-3 py-2 text-xs font-semibold text-red-50">
                Follow instructions from responders.
              </span>
            </div>
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Accessibility profile"
          value={data.profile ? "Active" : "Not set"}
          hint={data.profile ? `${data.profile.requirements.length} requirement${data.profile.requirements.length === 1 ? "" : "s"} saved` : "Create it before an incident"}
          icon={<Accessibility className="h-5 w-5" />}
          tone={data.profile ? "teal" : "warning"}
        />
        <StatCard
          label="Registered buildings"
          value={data.myBuildings.length}
          hint={data.myBuildings[0]?.name ?? "Connect to a building"}
          icon={<Building2 className="h-5 w-5" />}
        />
        <StatCard
          label="Active incidents"
          value={data.activeIncidents.length}
          hint={data.activeIncidents.length > 0 ? "SOS is available" : "No active emergency"}
          icon={<Siren className="h-5 w-5" />}
          tone={data.activeIncidents.length > 0 ? "danger" : "teal"}
        />
        <StatCard
          label="Open requests"
          value={openRequests.length}
          hint={openRequests.length > 0 ? "Tracked below" : "No open assistance request"}
          icon={<LifeBuoy className="h-5 w-5" />}
          tone={openRequests.length > 0 ? "warning" : "default"}
        />
      </div>

      {myGuidance.length > 0 ? (
        <section className="rounded-2xl border border-red-200 bg-red-50/70 p-5" aria-labelledby="my-guidance-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="my-guidance-title" className="text-lg font-black text-red-950">
                Evacuation guidance
              </h2>
              <p className="mt-1 text-sm text-red-900">
                Text-first instructions from your latest guidance sessions. Official procedures still apply.
              </p>
            </div>
            <Badge tone="warning">SIMULATED SUPPLEMENT</Badge>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {myGuidance.slice(0, 4).map((session) => (
              <li key={session.id} className="rounded-xl border border-red-200 bg-white p-4">
                <p className="text-sm font-black text-slate-950">
                  {GUIDANCE_OUTCOME_META[session.outcome].action}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Incident #{session.incidentId} · Route v{session.activeRoute?.routeVersion ?? "—"} ·{" "}
                  {formatDateTime(session.lastCalculatedAt)}
                </p>
                <Link
                  to={`/app/emergencies/${session.incidentId}/guidance/${session.id}`}
                  className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700"
                  data-testid={`individual-guidance-session-${session.id}`}
                >
                  Open guidance
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-6">
          <section
            className="overflow-hidden rounded-2xl bg-[#0b1f3a] text-white shadow-xl shadow-slate-900/10"
            aria-labelledby="sos-title"
          >
            <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-300">Emergency assistance</p>
                <h2 id="sos-title" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Need help getting out?
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
                  Send a real assistance request to the responder queue. Your location, priority, and accessibility
                  requirements are attached automatically.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-teal-300" aria-hidden="true" />
                    Visible to authorized responders
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-4 w-4 text-teal-300" aria-hidden="true" />
                    Timestamped status trail
                  </span>
                </div>
              </div>
              <div className="flex flex-col items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => setSosOpen(true)}
                  disabled={data.activeIncidents.length === 0}
                  className="inline-flex min-h-20 items-center justify-center gap-3 rounded-2xl bg-red-600 px-7 py-5 text-left text-white shadow-lg shadow-red-950/30 transition hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 disabled:shadow-none"
                  aria-describedby="sos-availability"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
                    <Siren className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-xl font-black tracking-wide">SOS</span>
                    <span className="block text-xs font-semibold text-red-100">
                      {data.activeIncidents.length === 0 ? "Unavailable — no active incident" : "Request assistance now"}
                    </span>
                  </span>
                </button>
                <p id="sos-availability" className="max-w-[250px] text-center text-xs leading-5 text-slate-400">
                  {data.activeIncidents.length === 0
                    ? "SOS requests can only be created while an incident is active."
                    : "In immediate life-threatening danger, call your local emergency number first."}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="history-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="history-title" className="text-lg font-bold text-slate-950">
                  Assistance history
                </h2>
                <p className="mt-1 text-sm text-slate-600">Every request you have made, with its current response status.</p>
              </div>
              <Badge tone="neutral">{data.requests.length} total</Badge>
            </div>

            <div className="mt-4 space-y-3">
              {data.requests.length === 0 ? (
                <EmptyState
                  compact
                  icon={<LifeBuoy className="h-6 w-6" />}
                  title="No assistance requests yet"
                  description="When you use SOS during an active incident, your request and its response trail will appear here."
                />
              ) : (
                data.requests.slice(0, 6).map((request) => {
                  const incident = incidentMap.get(request.incidentId);
                  const activity = requestActivity(request);
                  return (
                    <article key={request.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-950">
                            Request #{request.id}
                            {incident ? ` · ${incident.title}` : ""}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {incident ? buildingName(incident.buildingId) : "Incident"} · Priority{" "}
                            {request.priority.toLowerCase()}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <PriorityBadge priority={request.priority} />
                          <AssistanceStatusBadge status={request.status} />
                        </div>
                      </div>
                      {request.locationNote ? (
                        <p className="mt-2 flex items-start gap-1.5 text-sm text-slate-700">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          {request.locationNote}
                        </p>
                      ) : null}
                      {request.requirements.length > 0 ? (
                        <div className="mt-3">
                          <RequirementTags requirements={request.requirements} />
                        </div>
                      ) : null}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                        <span>
                          {request.status === "PENDING"
                            ? "Waiting for a responder to acknowledge."
                            : activity
                              ? `Last update ${formatDateTime(activity)}`
                              : "Awaiting responder action."}
                        </span>
                        <Link to={`/app/emergencies/${request.incidentId}`} className="font-bold text-[#123f8f] hover:underline">
                          View incident
                        </Link>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="profile-summary-title">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="profile-summary-title" className="text-lg font-bold text-slate-950">
                  Accessibility profile
                </h2>
                <p className="mt-1 text-sm text-slate-600">The context responders receive with your SOS.</p>
              </div>
              <Badge tone={data.profile ? "teal" : "warning"}>{data.profile ? "Active" : "Missing"}</Badge>
            </div>

            {data.profile ? (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Requirements</p>
                  <div className="mt-2">
                    <RequirementTags requirements={data.profile.requirements} />
                  </div>
                </div>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-slate-500">Preferred language</dt>
                    <dd className="font-semibold text-slate-900">{data.profile.preferredLanguage || "Not set"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Designated assistant</dt>
                    <dd className="font-semibold text-slate-900">
                      {data.profile.requiresDesignatedAssistant ? "Required" : "Not required"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">Emergency contact</dt>
                    <dd className="font-semibold text-slate-900">
                      {data.profile.emergencyContactName || "Not set"}
                      {data.profile.emergencyContactPhone ? (
                        <span className="ml-2 inline-flex items-center gap-1 font-normal text-slate-600">
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          {data.profile.emergencyContactPhone}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                </dl>
                {data.profile.mobilityNotes ? (
                  <p className="rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">{data.profile.mobilityNotes}</p>
                ) : null}
                <Link to="/app/profile" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#123f8f] hover:underline">
                  Update profile
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="mt-4">
                <EmptyState
                  compact
                  icon={<Accessibility className="h-6 w-6" />}
                  title="Build your profile"
                  description="Add mobility, communication, and alerting needs so responders arrive prepared."
                  action={
                    <Link
                      to="/app/profile"
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#123f8f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d3274]"
                    >
                      Create profile
                    </Link>
                  }
                />
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="my-buildings-title">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="my-buildings-title" className="text-lg font-bold text-slate-950">
                  Your buildings
                </h2>
                <p className="mt-1 text-sm text-slate-600">Registered buildings provide verified emergency context.</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setRegisterError(null);
                  setRegisterOpen(true);
                }}
                disabled={unregisteredBuildings.length === 0}
              >
                Register
              </Button>
            </div>

            <div className="mt-4 space-y-2">
              {data.myBuildings.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Building2 className="h-6 w-6" />}
                  title="No building yet"
                  description="Register your home, workplace, or school to get building-specific instructions."
                />
              ) : (
                data.myBuildings.map((building) => (
                  <div key={building.id} className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/app/buildings/${building.id}`}
                          className="block truncate text-sm font-bold text-slate-950 hover:text-[#123f8f] hover:underline"
                        >
                          {building.name}
                        </Link>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {building.addressLine}, {building.city}
                        </p>
                      </div>
                      {data.activeIncidents.some((incident) => incident.buildingId === building.id) ? (
                        <Badge tone="danger" dot>
                          Active
                        </Badge>
                      ) : (
                        <Badge tone="success">Clear</Badge>
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <Link to={`/app/buildings/${building.id}`} className="text-xs font-bold text-[#123f8f] hover:underline">
                        Open building
                      </Link>
                      <button
                        type="button"
                        onClick={() => setUnregisterTarget(building)}
                        className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-teal-200 bg-teal-50 p-5" aria-labelledby="instructions-title">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="instructions-title" className="text-lg font-bold text-teal-950">
                  Emergency instructions
                </h2>
                <p className="mt-1 text-sm text-teal-900">
                  {focusDetail ? focusDetail.building.name : "Register a building to see its approved instructions."}
                </p>
              </div>
              <ShieldCheck className="h-5 w-5 shrink-0 text-teal-800" aria-hidden="true" />
            </div>

            {focusDetail ? (
              <div className="mt-4 space-y-4">
                {focusDetail.building.evacuationInformation ? (
                  <p className="rounded-xl border border-teal-200 bg-white/70 p-3 text-sm leading-6 text-teal-950">
                    {focusDetail.building.evacuationInformation}
                  </p>
                ) : (
                  <p className="text-sm text-teal-900">No approved evacuation note has been published for this building yet.</p>
                )}

                <AccessibleInstructions
                  buildingId={focusDetail.building.id}
                  approvedText={focusDetail.building.evacuationInformation}
                />

                {focusDetail.evacuationPoints.length > 0 ? (
                  <ul className="space-y-2">
                    {focusDetail.evacuationPoints.slice(0, 6).map((point) => {
                      const floor = focusDetail.floors.find((item) => item.id === point.floorId);
                      return (
                        <li key={point.id} className="rounded-xl border border-teal-200 bg-white p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-950">{point.name}</span>
                            <EvacuationPointBadge type={point.pointType} />
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            {floor?.label ?? "Building-wide"}
                            {point.wheelchairAccessible ? " · step-free" : ""}
                            {point.instructions ? ` · ${point.instructions}` : ""}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-teal-900">No evacuation points have been mapped for this building yet.</p>
                )}

                <Link
                  to={`/app/buildings/${focusDetail.building.id}`}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-900 hover:underline"
                >
                  Open floor plans and exits
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-teal-200 bg-white/70 p-3 text-sm leading-6 text-teal-950">
                Salama Access shows only verified building information. Register your building or check with your building
                administrator.
              </p>
            )}

            <p className="mt-4 flex items-start gap-2 border-t border-teal-200 pt-3 text-xs leading-5 text-teal-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              In an immediate life-threatening emergency, call your local emergency number. Salama Access supports coordination,
              not emergency dispatch.
            </p>
          </section>
        </div>
      </div>

      <SosDialog
        open={sosOpen}
        incidents={data.activeIncidents}
        defaultIncidentId={activeIncident?.id ?? null}
        defaultRequirements={data.profile?.requirements ?? []}
        onClose={() => setSosOpen(false)}
        onCreated={() => {
          void load(false);
        }}
      />

      <Modal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title="Register a building"
        description="Link your account to a Salama Access building so emergency instructions and incident context are specific to you."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRegisterOpen(false)} disabled={registering}>
              Cancel
            </Button>
            <Button type="submit" form="register-building-form" loading={registering}>
              Register building
            </Button>
          </>
        }
      >
        {registerError ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
            {registerError}
          </div>
        ) : null}
        <form id="register-building-form" className="space-y-4" onSubmit={onRegister} noValidate>
          <FormField label="Building" htmlFor="register-building-select" required>
            <Select
              id="register-building-select"
              value={registerBuildingId}
              onChange={(event) => setRegisterBuildingId(event.target.value)}
            >
              <option value="">Select a building</option>
              {unregisteredBuildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name} · {building.city}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField
            label="Unit or apartment"
            htmlFor="register-unit"
            hint="Optional. Helps responders confirm your location."
          >
            <Input
              id="register-unit"
              value={unitLabel}
              onChange={(event) => setUnitLabel(event.target.value)}
              placeholder="Apt 4B, floor 3, desk 12"
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(unregisterTarget)}
        onClose={() => setUnregisterTarget(null)}
        onConfirm={() => void onUnregister()}
        title="Remove this building?"
        description={
          unregisterTarget
            ? `${unregisterTarget.name} will no longer be linked to your account. You can register again later.`
            : "Remove the building link."
        }
        confirmLabel="Remove building"
        busy={unregistering}
        tone="danger"
      >
        Your saved accessibility profile and past assistance requests are not affected.
      </ConfirmDialog>
    </div>
  );
}
