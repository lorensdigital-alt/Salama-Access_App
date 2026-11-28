import { AlertTriangle, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { hazardService } from "../../services/hazards";
import { navigationService } from "../../services/navigation";
import type {
  GuidanceSessionResponse,
  HazardEventResponse,
  HazardType,
  NavigationGraphResponse,
} from "../../types/domain";
import { getApiErrorMessage } from "../../services/api";
import { formatDateTime } from "../../utils/format";
import { HAZARD_TYPES, HAZARD_TYPE_LABELS } from "../../utils/domain";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { FormField, Select } from "../ui/Form";

interface HazardControlPanelProps {
  sessions: GuidanceSessionResponse[];
  activeIncidentId?: number | null;
  onChanged?: () => void | Promise<void>;
}

const simulatedDescription = "SIMULATED hazard injection from Salama Access demo controls. No real detection.";

/** Admin/responder demo control. Every injection is explicitly labelled SIMULATED. */
export function HazardControlPanel({ sessions, activeIncidentId = null, onChanged }: HazardControlPanelProps) {
  const preferredSession =
    sessions.find((session) => session.incidentId === activeIncidentId) ?? sessions[0] ?? null;
  const [sessionId, setSessionId] = useState<string>(preferredSession ? String(preferredSession.id) : "");
  const [graph, setGraph] = useState<NavigationGraphResponse | null>(null);
  const [target, setTarget] = useState<string>("");
  const [hazardType, setHazardType] = useState<HazardType>("BLOCKAGE");
  const [hazards, setHazards] = useState<HazardEventResponse[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedSession = sessions.find((session) => String(session.id) === sessionId) ?? preferredSession;

  const loadHazards = useCallback(async () => {
    try {
      setHazards(await hazardService.list());
    } catch {
      // The panel stays usable if the hazard audit is temporarily unavailable.
    }
  }, []);

  useEffect(() => {
    void loadHazards();
  }, [loadHazards]);

  useEffect(() => {
    if (preferredSession && !sessions.some((session) => String(session.id) === sessionId)) {
      setSessionId(String(preferredSession.id));
    }
  }, [preferredSession, sessionId, sessions]);

  useEffect(() => {
    if (!selectedSession?.floorId) {
      setGraph(null);
      setTarget("");
      return;
    }
    let cancelled = false;
    navigationService
      .graph(selectedSession.floorId)
      .then((data) => {
        if (cancelled) {
          return;
        }
        setGraph(data);
        const firstEdge = data.edges.find((edge) => edge.approvalStatus === "APPROVED") ?? data.edges[0];
        setTarget(firstEdge ? `edge:${firstEdge.id}` : data.nodes[0] ? `node:${data.nodes[0].id}` : "");
      })
      .catch(() => {
        if (!cancelled) {
          setGraph(null);
          setTarget("");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSession?.floorId]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSession || !target) {
      setError("Select a guidance session and a node or edge first.");
      return;
    }
    const nodeId = target.startsWith("node:") ? Number(target.slice(5)) : null;
    const edgeId = target.startsWith("edge:") ? Number(target.slice(5)) : null;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await hazardService.create({
        incidentId: selectedSession.incidentId,
        floorId: selectedSession.floorId,
        nodeId,
        edgeId,
        hazardType,
        description: simulatedDescription,
      });
      setNotice(`${created.simulationLabel} · ${HAZARD_TYPE_LABELS[hazardType]} recorded. Recalculate guidance to update routes.`);
      await loadHazards();
      await onChanged?.();
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setBusy(false);
    }
  }

  async function onClear(hazardId: number) {
    setBusy(true);
    setError(null);
    try {
      await hazardService.clear(hazardId);
      setNotice("SIMULATED hazard cleared. Routes are not changed automatically; recalculate guidance explicitly.");
      await loadHazards();
      await onChanged?.();
    } catch (clearError) {
      setError(getApiErrorMessage(clearError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="rounded-2xl border border-dashed border-red-300 bg-red-50/60 p-5"
      aria-labelledby="hazard-control-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="hazard-control-title" className="text-sm font-black uppercase tracking-wide text-red-900">
            SIMULATED hazard control
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-red-800">
            Demo-only injection. This is not live sensor detection and does not prove a real hazard exists.
          </p>
        </div>
        <Badge tone="danger">SIMULATED · NO REAL DETECTION</Badge>
      </div>

      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={onSubmit}>
        <FormField label="Guidance session" htmlFor="hazard-session">
          <Select
            id="hazard-session"
            value={sessionId}
            onChange={(event) => setSessionId(event.target.value)}
            disabled={sessions.length === 0 || busy}
          >
            {sessions.length === 0 ? <option value="">No active guidance sessions</option> : null}
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                Session #{session.id} · incident #{session.incidentId}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Node or edge" htmlFor="hazard-target">
          <Select
            id="hazard-target"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            disabled={!graph || busy}
          >
            {!graph ? <option value="">Approved graph unavailable</option> : null}
            {graph?.edges.map((edge) => (
              <option key={`edge-${edge.id}`} value={`edge:${edge.id}`}>
                Connection #{edge.id} · {edge.connectionType.toLowerCase()}
              </option>
            ))}
            {graph?.nodes.map((node) => (
              <option key={`node-${node.id}`} value={`node:${node.id}`}>
                Marker: {node.label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Hazard type" htmlFor="hazard-type">
          <Select
            id="hazard-type"
            value={hazardType}
            onChange={(event) => setHazardType(event.target.value as HazardType)}
            disabled={busy}
          >
            {HAZARD_TYPES.map((type) => (
              <option key={type} value={type}>
                {HAZARD_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
        </FormField>
        <div className="flex items-end">
          <Button type="submit" variant="danger" loading={busy} disabled={!selectedSession || !target}>
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Inject SIMULATED hazard
          </Button>
        </div>
      </form>

      {error ? <p className="mt-3 text-sm font-semibold text-red-800" role="alert">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm font-semibold text-teal-900" role="status">{notice}</p> : null}

      <div className="mt-5 border-t border-red-200 pt-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-red-950">Recorded simulated hazards</h3>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void loadHazards()}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
        </div>
        {hazards.length === 0 ? (
          <p className="mt-2 text-xs text-red-800">No hazards recorded in this simulation.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {hazards.slice(0, 8).map((hazard) => (
              <li
                key={hazard.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-white p-3 text-xs text-slate-700"
              >
                <div>
                  <p className="font-bold text-slate-950">
                    #{hazard.id} · {HAZARD_TYPE_LABELS[hazard.hazardType]} · {hazard.status.toLowerCase()}
                  </p>
                  <p className="mt-0.5">
                    {hazard.simulationLabel} · {formatDateTime(hazard.reportedAt)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={hazard.clearedAt !== null}
                  loading={busy}
                  onClick={() => void onClear(hazard.id)}
                  icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Clear
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
