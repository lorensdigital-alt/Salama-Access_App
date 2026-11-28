import { Building2, ChevronRight, Map, MapPin, Plus, Search, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BuildingFormDialog } from "../components/domain/BuildingFormDialog";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState, ErrorState, PageLoader } from "../components/ui/Feedback";
import { Input } from "../components/ui/Form";
import { PageHeader, StatCard } from "../components/ui/Page";
import { useAuth } from "../contexts/AuthContext";
import { getApiErrorMessage } from "../services/api";
import { buildingService, emergencyService } from "../services/salama-access";
import type { BuildingDetailResponse, BuildingResponse, EmergencyIncidentResponse } from "../types/domain";
import { cn } from "../utils/cn";

type BuildingFilter = "all" | "mine" | "active";

export function BuildingsPage() {
  const { user } = useAuth();
  const [buildings, setBuildings] = useState<BuildingResponse[]>([]);
  const [myBuildings, setMyBuildings] = useState<BuildingResponse[]>([]);
  const [incidents, setIncidents] = useState<EmergencyIncidentResponse[]>([]);
  const [details, setDetails] = useState<Record<number, BuildingDetailResponse>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<BuildingFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [buildingData, incidentData, mine] = await Promise.all([
        buildingService.list(),
        emergencyService.active(),
        user?.role === "INDIVIDUAL" ? buildingService.myBuildings() : Promise.resolve<BuildingResponse[]>([]),
      ]);
      const detailEntries = await Promise.all(
        buildingData.map(async (building) => {
          try {
            return [building.id, await buildingService.detail(building.id)] as const;
          } catch {
            return null;
          }
        }),
      );
      const nextDetails: Record<number, BuildingDetailResponse> = {};
      for (const entry of detailEntries) {
        if (entry) {
          nextDetails[entry[0]] = entry[1];
        }
      }
      setBuildings(buildingData);
      setIncidents(incidentData);
      setMyBuildings(mine);
      setDetails(nextDetails);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [user?.id, user?.role]);

  const myIds = new Set(myBuildings.map((building) => building.id));
  const activeBuildingIds = new Set(incidents.map((incident) => incident.buildingId));
  const personalBuildings =
    user?.role === "INDIVIDUAL"
      ? myBuildings
      : user?.role === "ADMIN"
        ? buildings.filter((building) => building.administratorId === user?.id)
        : [];
  const personalIds = new Set(personalBuildings.map((building) => building.id));
  const filterOptions =
    user?.role === "INDIVIDUAL" || user?.role === "ADMIN"
      ? ([
          { value: "all", label: "All" },
          { value: "mine", label: user?.role === "ADMIN" ? "Managed by me" : "My buildings" },
          { value: "active", label: "Active incidents" },
        ] as const)
      : ([
          { value: "all", label: "All" },
          { value: "active", label: "Active incidents" },
        ] as const);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return buildings.filter((building) => {
      if (filter === "mine" && !personalIds.has(building.id)) {
        return false;
      }
      if (filter === "active" && !activeBuildingIds.has(building.id)) {
        return false;
      }
      if (!query) {
        return true;
      }
      return [building.name, building.addressLine, building.city, building.region, building.description]
        .filter(Boolean)
        .some((value) => value?.toLowerCase().includes(query));
    });
  }, [activeBuildingIds, buildings, filter, personalIds, search]);

  if (loading) {
    return <PageLoader label="Loading registered buildings" />;
  }

  if (error && buildings.length === 0) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Buildings"
        title="Registered buildings"
        description="Approved building information, floor plans, evacuation points, and occupants."
        actions={
          <>
            <Link
              to="/app/map"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
            >
              <Map className="h-4 w-4" aria-hidden="true" />
              Operations map
            </Link>
            {user?.role === "ADMIN" ? (
              <Button onClick={() => setCreateOpen(true)} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                Add building
              </Button>
            ) : null}
          </>
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered buildings" value={buildings.length} hint="Across the Salama Access network" icon={<Building2 className="h-5 w-5" />} />
        <StatCard
          label={
            user?.role === "ADMIN" ? "Buildings you manage" : user?.role === "INDIVIDUAL" ? "Your buildings" : "Assigned buildings"
          }
          value={personalBuildings.length}
          hint={
            user?.role === "INDIVIDUAL"
              ? "Connected to your account"
              : user?.role === "ADMIN"
                ? "Created and administered by you"
                : "Scoped by your organization"
          }
          icon={<MapPin className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Active incidents"
          value={incidents.length}
          hint={incidents.length > 0 ? "Emergency context is live" : "No active emergency"}
          icon={<ShieldAlert className="h-5 w-5" />}
          tone={incidents.length > 0 ? "danger" : "teal"}
        />
        <StatCard
          label="Buildings with incidents"
          value={activeBuildingIds.size}
          hint={activeBuildingIds.size > 0 ? "Check the affected buildings" : "All buildings clear"}
          icon={<ShieldAlert className="h-5 w-5" />}
          tone={activeBuildingIds.size > 0 ? "warning" : "default"}
        />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="building-list-title">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 id="building-list-title" className="text-lg font-bold text-slate-950">
              Building directory
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {filtered.length} of {buildings.length} buildings
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full sm:w-64">
              <label htmlFor="building-search" className="block text-xs font-bold text-slate-700">
                Search buildings
              </label>
              <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <Input
                  id="building-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="pl-9"
                  placeholder="Name, address, or city"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter buildings">
              {filterOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFilter(option.value)}
                  aria-pressed={filter === option.value}
                  className={cn(
                    "min-h-10 rounded-xl border px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]",
                    filter === option.value
                      ? "border-[#123f8f] bg-[#123f8f] text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.length === 0 ? (
            <div className="md:col-span-2 xl:col-span-3">
              <EmptyState
                icon={<Building2 className="h-6 w-6" />}
                title={buildings.length === 0 ? "No buildings registered" : "No buildings match this view"}
                description={
                  buildings.length === 0
                    ? "Administrators can create the first building, then add floors and evacuation points."
                    : "Try a different search or filter. Building access is controlled by your organization."
                }
                action={
                  user?.role === "ADMIN" && buildings.length === 0 ? (
                    <Button onClick={() => setCreateOpen(true)} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                      Create building
                    </Button>
                  ) : null
                }
              />
            </div>
          ) : (
            filtered.map((building) => {
              const detail = details[building.id];
              const active = activeBuildingIds.has(building.id);
              const registered = user?.role === "INDIVIDUAL" && myIds.has(building.id);
              return (
                <article key={building.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#123f8f]/30 hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#123f8f]">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {active ? (
                        <Badge tone="danger" dot>
                          Active incident
                        </Badge>
                      ) : null}
                      {registered ? <Badge tone="teal">Registered</Badge> : null}
                    </div>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-950">{building.name}</h3>
                  <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-600">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>
                      {building.addressLine}, {building.city}
                      {building.region ? `, ${building.region}` : ""}
                    </span>
                  </p>
                  {building.description ? (
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">{building.description}</p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-500">
                    <span>{detail?.floors.length ?? 0} floors</span>
                    <span>{detail?.evacuationPoints.length ?? 0} evacuation points</span>
                    <span>{building.administratorId === user?.id ? "You administer this" : "Managed building"}</span>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Link
                      to={`/app/buildings/${building.id}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-bold text-[#123f8f] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
                    >
                      Open building
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    {active ? (
                      <Link
                        to={`/app/emergencies/${incidents.find((incident) => incident.buildingId === building.id)?.id ?? ""}`}
                        className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        View incident
                      </Link>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      <BuildingFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={() => {
          void load();
        }}
      />
    </div>
  );
}
