import { AlertTriangle, Building2, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BuildingMap } from "../components/BuildingMap";
import { Badge } from "../components/ui/Badge";
import { ErrorState, PageLoader } from "../components/ui/Feedback";
import { PageHeader } from "../components/ui/Page";
import { getApiErrorMessage } from "../services/api";
import { buildingService, emergencyService } from "../services/salama-access";
import type { BuildingResponse, EmergencyIncidentResponse } from "../types/domain";
import { coordinateLabel } from "../utils/format";

export function MapPage() {
  const [buildings, setBuildings] = useState<BuildingResponse[]>([]);
  const [incidents, setIncidents] = useState<EmergencyIncidentResponse[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function load() {
    setLoading(true);
    setError(null);
    Promise.all([buildingService.list(), emergencyService.active()])
      .then(([buildingData, incidentData]) => {
        setBuildings(buildingData);
        setIncidents(incidentData);
        setSelectedId((current) => current ?? buildingData[0]?.id ?? null);
      })
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return <PageLoader label="Loading the operations map" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={load} />;
  }

  const selected = buildings.find((building) => building.id === selectedId) ?? null;
  const activeBuildingIds = new Set(incidents.map((incident) => incident.buildingId));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Building map"
        description="Registered buildings with live emergency context. Select a building to inspect its approved evacuation details."
        actions={
          <Badge tone={incidents.length > 0 ? "danger" : "success"} dot>
            {incidents.length > 0 ? `${incidents.length} active incident${incidents.length === 1 ? "" : "s"}` : "No active incidents"}
          </Badge>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <BuildingMap
            buildings={buildings}
            incidents={incidents}
            selectedId={selectedId}
            onSelect={setSelectedId}
            className="h-[520px] w-full sm:h-[620px]"
          />
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-950">Buildings</h2>
            <p className="mt-1 text-xs text-slate-500">
              {buildings.filter((building) => building.latitude !== null && building.longitude !== null).length} of{" "}
              {buildings.length} have map coordinates.
            </p>
            <div className="mt-3 max-h-[360px] space-y-2 overflow-y-auto pr-1">
              {buildings.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No buildings are registered yet.</p>
              ) : (
                buildings.map((building) => {
                  const hasIncident = activeBuildingIds.has(building.id);
                  return (
                    <button
                      key={building.id}
                      type="button"
                      onClick={() => setSelectedId(building.id)}
                      className={`w-full rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f] ${
                        building.id === selectedId
                          ? "border-[#123f8f] bg-blue-50/70"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{building.name}</span>
                        {hasIncident ? <Badge tone="danger">Active</Badge> : null}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {building.addressLine}, {building.city}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {selected ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-950">{selected.name}</h2>
                {activeBuildingIds.has(selected.id) ? <Badge tone="danger" dot>Emergency</Badge> : <Badge tone="success">Clear</Badge>}
              </div>
              <p className="mt-2 flex items-start gap-1.5 text-sm text-slate-600">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                {selected.addressLine}, {selected.city}
              </p>
              <p className="mt-2 text-xs text-slate-500">{coordinateLabel(selected.latitude, selected.longitude)}</p>
              {selected.evacuationInformation ? (
                <p className="mt-3 rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm leading-6 text-teal-950">
                  {selected.evacuationInformation}
                </p>
              ) : null}
              <Link
                to={`/app/buildings/${selected.id}`}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#123f8f] hover:underline"
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                Open building detail
              </Link>
            </div>
          ) : null}

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Map is contextual
            </p>
            <p className="mt-1 leading-6">
              Salama Access shows approved building locations and emergency status. It does not generate evacuation routes.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
