import {
  ArrowLeft,
  CheckCircle2,
  DoorOpen,
  Layers,
  MapPin,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  EvacuationPointBadge,
  IncidentStatusBadge,
  IncidentTypeBadge,
  RequirementTags,
  SeverityBadge,
} from "../components/domain/Badges";
import { ApprovedFloorPlanPanel } from "../components/domain/ApprovedFloorPlanPanel";
import { BuildingFormDialog } from "../components/domain/BuildingFormDialog";
import { EvacuationPointFormDialog } from "../components/domain/EvacuationPointFormDialog";
import { FloorFormDialog } from "../components/domain/FloorFormDialog";
import { FloorPlan } from "../components/domain/FloorPlan";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState, PageLoader } from "../components/ui/Feedback";
import { FormField, Input } from "../components/ui/Form";
import { Modal } from "../components/ui/Modal";
import { Avatar, PageHeader, StatCard } from "../components/ui/Page";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { getApiErrorMessage } from "../services/api";
import { buildingService, emergencyService } from "../services/salama-access";
import type {
  BuildingDetailResponse,
  BuildingOccupantResponse,
  BuildingResponse,
  EmergencyIncidentResponse,
  EvacuationPointResponse,
  FloorResponse,
} from "../types/domain";
import { coordinateLabel, formatDateTime } from "../utils/format";

export function BuildingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const buildingId = Number(id);
  const { user } = useAuth();
  const { notify } = useToast();

  const [detail, setDetail] = useState<BuildingDetailResponse | null>(null);
  const [incidents, setIncidents] = useState<EmergencyIncidentResponse[]>([]);
  const [occupants, setOccupants] = useState<BuildingOccupantResponse[]>([]);
  const [occupantsError, setOccupantsError] = useState<string | null>(null);
  const [myBuildings, setMyBuildings] = useState<BuildingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFloorId, setSelectedFloorId] = useState<number | null>(null);
  const [selectedPointId, setSelectedPointId] = useState<number | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [floorOpen, setFloorOpen] = useState(false);
  const [pointOpen, setPointOpen] = useState(false);
  const [editingPoint, setEditingPoint] = useState<EvacuationPointResponse | null>(null);
  const [deletePointTarget, setDeletePointTarget] = useState<EvacuationPointResponse | null>(null);
  const [deletePointBusy, setDeletePointBusy] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [unitLabel, setUnitLabel] = useState("");
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [unregisterOpen, setUnregisterOpen] = useState(false);
  const [unregistering, setUnregistering] = useState(false);

  const isIndividual = user?.role === "INDIVIDUAL";
  const isPrivileged = user?.role === "ADMIN" || user?.role === "RESPONDER";
  const canEditMap = user?.role === "ADMIN";

  async function load(withLoading = true) {
    if (!Number.isFinite(buildingId)) {
      setError("That building identifier is not valid.");
      setLoading(false);
      return;
    }
    if (withLoading) {
      setLoading(true);
    }
    setError(null);
    try {
      const [detailData, incidentData, occupantResult, mine] = await Promise.all([
        buildingService.detail(buildingId),
        emergencyService.history(),
        isPrivileged
          ? buildingService
              .occupants(buildingId)
              .then((data) => ({ data, error: null as string | null }))
              .catch((occupantFailure: unknown) => ({
                data: [] as BuildingOccupantResponse[],
                error: getApiErrorMessage(occupantFailure),
              }))
          : Promise.resolve({ data: [] as BuildingOccupantResponse[], error: null as string | null }),
        isIndividual ? buildingService.myBuildings() : Promise.resolve([] as BuildingResponse[]),
      ]);

      setDetail(detailData);
      setIncidents(incidentData);
      setOccupants(occupantResult.data);
      setOccupantsError(occupantResult.error);
      setMyBuildings(mine);
      setSelectedFloorId((current) =>
        current && detailData.floors.some((floor) => floor.id === current) ? current : detailData.floors[0]?.id ?? null,
      );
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
  }, [buildingId, user?.id, user?.role]);

  if (loading) {
    return <PageLoader label="Loading building information" />;
  }

  if (error || !detail) {
    return <ErrorState message={error ?? "This building was not found."} onRetry={() => void load()} />;
  }

  const building = detail.building;
  const isOwner = user?.role === "ADMIN" && building.administratorId === user?.id;
  const registered = myBuildings.some((item) => item.id === building.id);
  const buildingIncidents = incidents.filter((incident) => incident.buildingId === building.id);
  const activeIncidents = buildingIncidents.filter((incident) => incident.status === "ACTIVE");
  const selectedFloor: FloorResponse | null = detail.floors.find((floor) => floor.id === selectedFloorId) ?? null;
  const planPoints = selectedFloorId
    ? detail.evacuationPoints.filter((point) => point.floorId === selectedFloorId || point.floorId === null)
    : detail.evacuationPoints;
  const selectedPoint = detail.evacuationPoints.find((point) => point.id === selectedPointId) ?? null;
  const floorPoints = selectedFloorId
    ? detail.evacuationPoints.filter((point) => point.floorId === selectedFloorId)
    : [];
  const buildingWidePoints = detail.evacuationPoints.filter((point) => point.floorId === null);

  function openAddPoint() {
    setEditingPoint(null);
    setPointOpen(true);
  }

  function openEditPoint(point: EvacuationPointResponse) {
    setEditingPoint(point);
    setPointOpen(true);
  }

  async function onDeletePoint() {
    if (!deletePointTarget) {
      return;
    }
    setDeletePointBusy(true);
    try {
      await buildingService.deleteEvacuationPoint(building.id, deletePointTarget.id);
      notify("success", "Evacuation point deleted", `${deletePointTarget.name} was removed from the building.`);
      if (selectedPointId === deletePointTarget.id) {
        setSelectedPointId(null);
      }
      setDeletePointTarget(null);
      await load(false);
    } catch (deleteError) {
      notify("error", "Could not delete evacuation point", getApiErrorMessage(deleteError));
    } finally {
      setDeletePointBusy(false);
    }
  }

  async function onRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRegisterError(null);
    setRegistering(true);
    try {
      await buildingService.registerOccupant(building.id, { unitLabel: unitLabel.trim() || null });
      notify("success", "Building registered", `${building.name} is now linked to your account.`);
      setRegisterOpen(false);
      setUnitLabel("");
      await load(false);
    } catch (registerFailure) {
      setRegisterError(getApiErrorMessage(registerFailure));
    } finally {
      setRegistering(false);
    }
  }

  async function onUnregister() {
    setUnregistering(true);
    try {
      await buildingService.unregisterOccupant(building.id);
      notify("success", "Building removed", `${building.name} is no longer linked to your account.`);
      setUnregisterOpen(false);
      await load(false);
    } catch (unregisterFailure) {
      notify("error", "Could not remove building", getApiErrorMessage(unregisterFailure));
    } finally {
      setUnregistering(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Building detail"
        title={building.name}
        description={`${building.addressLine}, ${building.city}${building.region ? `, ${building.region}` : ""}`}
        actions={
          <>
            <Link
              to="/app/buildings"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All buildings
            </Link>
            {isOwner ? (
              <>
                <Button
                  variant="secondary"
                  onClick={() => setEditOpen(true)}
                  icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
                >
                  Edit building
                </Button>
                <Button onClick={() => setFloorOpen(true)} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                  Add floor
                </Button>
              </>
            ) : null}
            {isIndividual ? (
              registered ? (
                <Button variant="secondary" onClick={() => setUnregisterOpen(true)}>
                  Remove building
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    setRegisterError(null);
                    setRegisterOpen(true);
                  }}
                  icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
                >
                  Register building
                </Button>
              )
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {activeIncidents.length > 0 ? (
          <Badge tone="danger" dot>
            {activeIncidents.length} active incident{activeIncidents.length === 1 ? "" : "s"}
          </Badge>
        ) : (
          <Badge tone="success">No active incident</Badge>
        )}
        {isOwner ? <Badge tone="info">You administer this building</Badge> : null}
        {isIndividual && registered ? <Badge tone="teal">Registered to you</Badge> : null}
      </div>

      {activeIncidents.length > 0 ? (
        <section className="rounded-2xl border border-red-200 bg-red-50 p-4" aria-label="Active incidents in this building">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-red-950">Emergency active in this building</p>
                <p className="mt-1 text-sm text-red-800">
                  {activeIncidents.map((incident) => incident.title).join(" · ")}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeIncidents.map((incident) => (
                <Link
                  key={incident.id}
                  to={`/app/emergencies/${incident.id}`}
                  className="inline-flex min-h-10 items-center rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  Incident #{incident.id}
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Floors"
          value={detail.floors.length}
          hint={detail.floors.length > 0 ? "Floor plans and exits" : "No floors configured"}
          icon={<Layers className="h-5 w-5" />}
        />
        <StatCard
          label="Evacuation points"
          value={detail.evacuationPoints.length}
          hint={selectedFloor ? `${floorPoints.length} on ${selectedFloor.label}` : "Across the building"}
          icon={<DoorOpen className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Active incidents"
          value={activeIncidents.length}
          hint={activeIncidents.length > 0 ? "Emergency context is live" : "Building is clear"}
          icon={<ShieldAlert className="h-5 w-5" />}
          tone={activeIncidents.length > 0 ? "danger" : "teal"}
        />
        {isPrivileged ? (
          <StatCard
            label="Registered occupants"
            value={occupants.length}
            hint={`${occupants.filter((occupant) => occupant.requirements.length > 0).length} with accessibility needs`}
            icon={<Users className="h-5 w-5" />}
          />
        ) : (
          <StatCard
            label="Your access"
            value={registered ? "Registered" : "Not registered"}
            hint={registered ? "Building instructions are linked to you" : "Register to connect this building"}
            icon={<ShieldCheck className="h-5 w-5" />}
            tone={registered ? "teal" : "warning"}
          />
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="floor-plans-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="floor-plans-title" className="text-lg font-bold text-slate-950">
                  Floor plans and evacuation points
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Illustrative plans with distinct markers for exits, refuge areas, assembly points, and equipment.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {canEditMap ? (
                  <Link
                    to={`/app/admin/buildings/${building.id}/floor-plans/new/editor`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#123f8f]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#123f8f] hover:bg-blue-50"
                    data-testid="building-map-editor-link"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Upload / edit floor plan
                  </Link>
                ) : null}
                {isOwner ? (
                  <Button size="sm" variant="outline" onClick={openAddPoint} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                    Add evacuation point
                  </Button>
                ) : null}
              </div>
            </div>

            {detail.floors.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Select a floor to view">
                {detail.floors.map((floor) => (
                  <button
                    key={floor.id}
                    type="button"
                    onClick={() => {
                      setSelectedFloorId(floor.id);
                      setSelectedPointId(null);
                    }}
                    aria-pressed={floor.id === selectedFloorId}
                    className={`min-h-10 rounded-xl border px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f] ${
                      floor.id === selectedFloorId
                        ? "border-[#0f766e] bg-teal-50 text-teal-900"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {floor.label}
                    <span className="ml-1.5 text-xs font-normal text-slate-500">({floor.accessibleExitCount} accessible)</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                No floors are configured yet. This sample plan shows the intended layout.{" "}
                {isOwner ? "Add a floor to start mapping real evacuation points." : "Ask the building administrator to add floors."}
              </p>
            )}

            <div className="mt-4">
              <FloorPlan
                floor={selectedFloor}
                points={planPoints}
                selectedPointId={selectedPointId}
                onSelectPoint={setSelectedPointId}
              />
            </div>

            <div className="mt-6 border-t border-slate-200 pt-5">
              <h3 className="text-base font-black text-slate-950">Uploaded plan and approved graph</h3>
              <p className="mt-1 text-sm text-slate-600">
                The illustrative drawing above is unchanged. This panel shows the uploaded document and the graph the
                guidance engine may use once verified and approved.
              </p>
              <div className="mt-4" data-testid="building-approved-plan-panel">
                <ApprovedFloorPlanPanel
                  buildingId={building.id}
                  floorId={selectedFloorId}
                  canEdit={canEditMap}
                />
              </div>
            </div>

            {selectedFloor ? (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <p className="font-bold text-slate-900">{selectedFloor.label}</p>
                <p className="mt-1">
                  Level {selectedFloor.floorNumber} · {selectedFloor.accessibleExitCount} accessible exit
                  {selectedFloor.accessibleExitCount === 1 ? "" : "s"}
                </p>
                {selectedFloor.notes ? <p className="mt-2 leading-6">{selectedFloor.notes}</p> : null}
                {selectedFloor.floorPlanReference ? (
                  <p className="mt-2 text-xs text-slate-500">Plan reference: {selectedFloor.floorPlanReference}</p>
                ) : null}
              </div>
            ) : null}

            {selectedPoint ? (
              <div className="mt-4 rounded-xl border border-[#123f8f]/25 bg-blue-50/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-950">{selectedPoint.name}</h3>
                      <EvacuationPointBadge type={selectedPoint.pointType} />
                      {selectedPoint.wheelchairAccessible ? <Badge tone="teal">Step-free</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {selectedPoint.floorId
                        ? detail.floors.find((floor) => floor.id === selectedPoint.floorId)?.label ?? "Floor"
                        : "Building-wide"}
                      {selectedPoint.capacity !== null ? ` · capacity ${selectedPoint.capacity}` : ""}
                    </p>
                    {selectedPoint.description ? (
                      <p className="mt-2 text-sm leading-6 text-slate-700">{selectedPoint.description}</p>
                    ) : null}
                    {selectedPoint.instructions ? (
                      <p className="mt-2 rounded-lg bg-white/80 p-2.5 text-sm leading-6 text-slate-700">
                        {selectedPoint.instructions}
                      </p>
                    ) : null}
                  </div>
                  {isOwner ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openEditPoint(selectedPoint)}
                        icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeletePointTarget(selectedPoint)}
                        icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Delete
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {!isOwner ? (
              <p className="mt-4 text-xs text-slate-500">
                Only the building administrator can change floors and evacuation points. Authorized staff can always view
                approved information.
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="evacuation-directory-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="evacuation-directory-title" className="text-lg font-bold text-slate-950">
                  Evacuation point directory
                </h2>
                <p className="mt-1 text-sm text-slate-600">Every approved point, with accessibility and capacity context.</p>
              </div>
              <Badge tone="neutral">{detail.evacuationPoints.length} total</Badge>
            </div>

            <div className="mt-4 space-y-2">
              {detail.evacuationPoints.length === 0 ? (
                <EmptyState
                  compact
                  icon={<DoorOpen className="h-6 w-6" />}
                  title="No evacuation points"
                  description="Add exits, refuge areas, and assembly points so the floor plan becomes operationally useful."
                  action={
                    isOwner ? (
                      <Button size="sm" onClick={openAddPoint} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                        Add evacuation point
                      </Button>
                    ) : null
                  }
                />
              ) : (
                detail.evacuationPoints.map((point) => {
                  const floor = detail.floors.find((item) => item.id === point.floorId);
                  return (
                    <div key={point.id} className="rounded-xl border border-slate-200 p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-950">{point.name}</p>
                            <EvacuationPointBadge type={point.pointType} />
                            {point.wheelchairAccessible ? <Badge tone="teal">Step-free</Badge> : null}
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {floor?.label ?? "Building-wide"}
                            {point.capacity !== null ? ` · capacity ${point.capacity}` : ""}
                          </p>
                          {point.instructions ? (
                            <p className="mt-1 text-xs leading-5 text-slate-600">{point.instructions}</p>
                          ) : null}
                        </div>
                        {isOwner ? (
                          <div className="flex shrink-0 gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEditPoint(point)}
                              aria-label={`Edit ${point.name}`}
                              icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeletePointTarget(point)}
                              aria-label={`Delete ${point.name}`}
                              icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                            >
                              Delete
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            {buildingWidePoints.length > 0 && detail.floors.length > 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                {buildingWidePoints.length} building-wide point{buildingWidePoints.length === 1 ? " is" : "s are"} shown on
                every floor plan.
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="building-incidents-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="building-incidents-title" className="text-lg font-bold text-slate-950">
                  Incident history
                </h2>
                <p className="mt-1 text-sm text-slate-600">Recorded activations for this building.</p>
              </div>
              {isPrivileged ? (
                <Link to="/app/responder" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#123f8f] hover:underline">
                  Command center
                </Link>
              ) : null}
            </div>

            <div className="mt-4 space-y-2">
              {buildingIncidents.length === 0 ? (
                <EmptyState
                  compact
                  icon={<ShieldAlert className="h-6 w-6" />}
                  title="No incidents recorded"
                  description="This building has no emergency activations in the Salama Access record."
                />
              ) : (
                buildingIncidents.slice(0, 6).map((incident) => (
                  <article key={incident.id} className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <IncidentStatusBadge status={incident.status} />
                          <IncidentTypeBadge type={incident.incidentType} />
                          <SeverityBadge severity={incident.severity} />
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-slate-950">{incident.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">Started {formatDateTime(incident.startedAt)}</p>
                      </div>
                      <Link
                        to={`/app/emergencies/${incident.id}`}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                      >
                        View incident
                      </Link>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>

          {isPrivileged ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="occupants-title">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id="occupants-title" className="text-lg font-bold text-slate-950">
                    Registered occupants
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    People registered to this building and the accessibility requirements responders must know.
                  </p>
                </div>
                <Badge tone="teal">{occupants.length} registered</Badge>
              </div>

              {occupantsError ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950" role="alert">
                  {occupantsError}
                </div>
              ) : null}

              {occupants.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    compact
                    icon={<Users className="h-6 w-6" />}
                    title="No occupants registered"
                    description="People can register themselves from their individual dashboard or this building page."
                  />
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                    <caption className="sr-only">Occupants registered to {building.name}</caption>
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                        <th scope="col" className="py-2 pr-3 font-bold">
                          Occupant
                        </th>
                        <th scope="col" className="px-3 py-2 font-bold">
                          Unit
                        </th>
                        <th scope="col" className="px-3 py-2 font-bold">
                          Accessibility requirements
                        </th>
                        <th scope="col" className="py-2 pl-3 font-bold">
                          Contact
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {occupants.map((occupant) => (
                        <tr key={occupant.id} className="border-b border-slate-100 align-top last:border-0">
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar firstName={occupant.firstName} lastName={occupant.lastName} size="sm" />
                              <div className="min-w-0">
                                <p className="truncate font-bold text-slate-950">
                                  {occupant.firstName} {occupant.lastName}
                                </p>
                                <p className="truncate text-xs text-slate-500">{occupant.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-slate-700">
                            {occupant.unitLabel || "Not set"}
                            {occupant.requiresDesignatedAssistant ? (
                              <p className="mt-1 text-xs font-semibold text-teal-800">Designated assistant required</p>
                            ) : null}
                          </td>
                          <td className="px-3 py-3">
                            <RequirementTags requirements={occupant.requirements} />
                            {occupant.mobilityNotes ? (
                              <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">{occupant.mobilityNotes}</p>
                            ) : null}
                          </td>
                          <td className="py-3 pl-3 text-xs text-slate-600">
                            <p>{occupant.phone || "No phone"}</p>
                            <p className="mt-0.5 text-slate-400">Since {formatDateTime(occupant.registeredAt)}</p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="building-profile-title">
            <h2 id="building-profile-title" className="text-lg font-bold text-slate-950">
              Building profile
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Address</dt>
                <dd className="mt-1 flex items-start gap-1.5 text-slate-800">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>
                    {building.addressLine}
                    <br />
                    {[building.city, building.region, building.postalCode, building.country].filter(Boolean).join(", ")}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Coordinates</dt>
                <dd className="mt-1 text-slate-800">{coordinateLabel(building.latitude, building.longitude)}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Management</dt>
                <dd className="mt-1 text-slate-800">
                  {isOwner ? "You administer this building" : "Managed by a Salama Access administrator"}
                </dd>
              </div>
              {building.description ? (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">About</dt>
                  <dd className="mt-1 leading-6 text-slate-700">{building.description}</dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-teal-950">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Approved evacuation information
              </p>
              <p className="mt-2 text-sm leading-6 text-teal-900">
                {building.evacuationInformation ||
                  "No approved evacuation note has been published for this building yet. Follow on-site staff instructions."}
              </p>
            </div>

            {building.latitude !== null && building.longitude !== null ? (
              <Link
                to="/app/map"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#123f8f] hover:underline"
              >
                View on operations map
              </Link>
            ) : null}
          </section>

          {isIndividual ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="your-access-title">
              <h2 id="your-access-title" className="text-lg font-bold text-slate-950">
                Your access
              </h2>
              {registered ? (
                <div className="mt-3">
                  <div className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-950">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <p>You are registered to this building. Emergency instructions and active incidents are linked to your dashboard.</p>
                  </div>
                  <Button className="mt-3" variant="secondary" onClick={() => setUnregisterOpen(true)}>
                    Remove building
                  </Button>
                </div>
              ) : (
                <div className="mt-3">
                  <p className="text-sm leading-6 text-slate-600">
                    Register your account to this building so Salama Access can show its approved instructions and incident
                    context in your safety dashboard.
                  </p>
                  <Button
                    className="mt-3"
                    onClick={() => {
                      setRegisterError(null);
                      setRegisterOpen(true);
                    }}
                    icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
                  >
                    Register building
                  </Button>
                </div>
              )}
            </section>
          ) : (
            <section className="rounded-2xl border border-teal-200 bg-teal-50 p-5" aria-labelledby="privacy-title">
              <h2 id="privacy-title" className="flex items-center gap-2 text-sm font-bold text-teal-950">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Occupant privacy
              </h2>
              <p className="mt-2 text-sm leading-6 text-teal-900">
                Accessibility details are shared only with authorized administrators and responders. Use them to prepare
                assistance, not for unrelated purposes.
              </p>
            </section>
          )}

          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="text-sm font-bold text-slate-900">Approved information only</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Salama Access does not generate unverified evacuation routes. Floor plans are illustrative unless a real plan
              reference is provided by the building administrator.
            </p>
          </section>
        </aside>
      </div>

      <BuildingFormDialog
        open={editOpen}
        building={building}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          void load(false);
        }}
      />

      <FloorFormDialog
        open={floorOpen}
        buildingId={building.id}
        onClose={() => setFloorOpen(false)}
        onSaved={(floor) => {
          setSelectedFloorId(floor.id);
          void load(false);
        }}
      />

      <EvacuationPointFormDialog
        open={pointOpen}
        buildingId={building.id}
        floors={detail.floors}
        defaultFloorId={selectedFloorId}
        point={editingPoint}
        onClose={() => {
          setPointOpen(false);
          setEditingPoint(null);
        }}
        onSaved={(point) => {
          if (point.floorId) {
            setSelectedFloorId(point.floorId);
          }
          setSelectedPointId(point.id);
          void load(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletePointTarget)}
        onClose={() => setDeletePointTarget(null)}
        onConfirm={() => void onDeletePoint()}
        title="Delete this evacuation point?"
        description={deletePointTarget ? `${deletePointTarget.name} will be removed from the building and its floor plans.` : ""}
        confirmLabel="Delete point"
        busy={deletePointBusy}
        tone="danger"
      >
        Past assistance requests keep their historical reference. This cannot be undone.
      </ConfirmDialog>

      <Modal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title={`Register to ${building.name}`}
        description="This creates a real occupancy link between your account and this building."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRegisterOpen(false)} disabled={registering}>
              Cancel
            </Button>
            <Button type="submit" form="register-occupant-form" loading={registering}>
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
        <form id="register-occupant-form" className="space-y-4" onSubmit={onRegister} noValidate>
          <FormField label="Unit or apartment" htmlFor="occupant-unit" hint="Optional. Example: Apt 4B, floor 3, desk 12.">
            <Input
              id="occupant-unit"
              value={unitLabel}
              onChange={(event) => setUnitLabel(event.target.value)}
              placeholder="Apt 4B"
            />
          </FormField>
          <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
            Building staff and responders will see your accessibility requirements while preparing assistance. You can
            remove this link at any time.
          </p>
        </form>
      </Modal>

      <ConfirmDialog
        open={unregisterOpen}
        onClose={() => setUnregisterOpen(false)}
        onConfirm={() => void onUnregister()}
        title="Remove this building?"
        description={`${building.name} will no longer be linked to your account.`}
        confirmLabel="Remove building"
        busy={unregistering}
        tone="danger"
      >
        Your accessibility profile and past assistance requests are not affected. You can register again later.
      </ConfirmDialog>
    </div>
  );
}
