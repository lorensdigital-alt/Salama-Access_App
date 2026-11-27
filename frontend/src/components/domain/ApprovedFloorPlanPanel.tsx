import { AlertTriangle, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { floorPlanService, type FloorPlanFile } from "../../services/floorPlans";
import { getApiErrorMessage } from "../../services/api";
import { navigationService } from "../../services/navigation";
import type { NavigationGraphResponse } from "../../types/domain";
import { FLOOR_PLAN_STATUS_META } from "../../utils/domain";
import { formatDateTime } from "../../utils/format";
import { Badge } from "../ui/Badge";
import { EmptyState } from "../ui/Feedback";
import { FloorPlanCanvas } from "./FloorPlanCanvas";

interface ApprovedFloorPlanPanelProps {
  buildingId: number;
  floorId: number | null;
  canEdit?: boolean;
}

/**
 * Shows the operational graph returned by the API alongside the illustrative
 * legacy FloorPlan. Draft graphs are explicitly marked not operational.
 */
export function ApprovedFloorPlanPanel({ buildingId, floorId, canEdit = false }: ApprovedFloorPlanPanelProps) {
  const [graph, setGraph] = useState<NavigationGraphResponse | null>(null);
  const [file, setFile] = useState<FloorPlanFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!floorId || !Number.isFinite(floorId)) {
      setGraph(null);
      setFile(null);
      setError(null);
      return;
    }
    let cancelled = false;
    let fileRef: FloorPlanFile | null = null;
    setLoading(true);
    setError(null);
    setGraph(null);
    setFile(null);

    navigationService
      .graph(floorId)
      .then(async (data) => {
        if (cancelled) {
          return;
        }
        setGraph(data);
        try {
          const handle = await floorPlanService.file(data.floorPlan.id);
          if (cancelled) {
            handle.revoke();
            return;
          }
          fileRef = handle;
          setFile(handle);
        } catch {
          // The normalized overlay remains legible without the source document.
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setGraph(null);
          setError(getApiErrorMessage(loadError));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      fileRef?.revoke();
    };
  }, [floorId]);

  if (!floorId) {
    return (
      <EmptyState
        compact
        icon={<AlertTriangle className="h-6 w-6" />}
        title="No floor selected"
        description="Select a floor to view its uploaded floor plan and approved navigation graph."
      />
    );
  }

  if (loading) {
    return <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600" role="status">Loading uploaded plan…</p>;
  }

  if (error || !graph) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950" role="status">
        {error ?? "No uploaded floor plan or navigation graph is available for this floor. The illustrative plan above is not operational."}
      </div>
    );
  }

  const statusMeta = FLOOR_PLAN_STATUS_META[graph.floorPlan.status];
  const approved = graph.approvedPlan && graph.floorPlan.status === "APPROVED";

  return (
    <div className="space-y-3" data-testid="approved-floor-plan-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={approved ? "success" : "warning"}>
            {approved ? "Approved operational graph" : "Draft graph — not operational"}
          </Badge>
          <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          <span className="text-xs text-slate-500">
            Version {graph.floorPlan.version} · {formatDateTime(graph.floorPlan.updatedAt)}
          </span>
        </div>
        {canEdit ? (
          <Link
            to={`/app/admin/buildings/${buildingId}/floor-plans/${graph.floorPlan.id}/editor`}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#123f8f]/30 bg-white px-3 py-2 text-xs font-bold text-[#123f8f] hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Open map editor
          </Link>
        ) : null}
      </div>
      <FloorPlanCanvas
        plan={graph.floorPlan}
        graph={graph}
        fileUrl={file?.url ?? null}
        contentType={file?.contentType ?? null}
      />
    </div>
  );
}
