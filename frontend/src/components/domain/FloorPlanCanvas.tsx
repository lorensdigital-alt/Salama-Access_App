import { AlertTriangle, ExternalLink, FileText } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import type {
  FloorPlanResponse,
  GuidanceRouteResponse,
  NavigationGraphResponse,
  NavigationNodeResponse,
} from "../../types/domain";
import { cn } from "../../utils/cn";
import { formatEnumLabel } from "../../utils/format";
import { NAVIGATION_NODE_META } from "../../utils/domain";
import { Badge } from "../ui/Badge";

export interface FloorPlanCanvasProps {
  plan?: FloorPlanResponse | null;
  graph?: NavigationGraphResponse | null;
  route?: GuidanceRouteResponse | null;
  fileUrl?: string | null;
  contentType?: string | null;
  selectedNodeId?: number | null;
  selectedEdgeId?: number | null;
  connectFromId?: number | null;
  startNodeId?: number | null;
  interactive?: boolean;
  onCanvasClick?: (relativeX: number, relativeY: number) => void;
  onNodeClick?: (nodeId: number) => void;
  onEdgeClick?: (edgeId: number) => void;
  onNodeDrag?: (nodeId: number, relativeX: number, relativeY: number) => void;
  onNodeDragEnd?: (nodeId: number) => void;
  className?: string;
}

const fallbackWidth = 800;
const fallbackHeight = 590;

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Renders the uploaded document and a normalized SVG overlay. No pixel
 * coordinates are stored: every marker is relativeX/relativeY * viewBox size.
 * Textual instructions remain the authoritative guidance.
 */
export function FloorPlanCanvas({
  plan,
  graph,
  route = null,
  fileUrl,
  contentType,
  selectedNodeId = null,
  selectedEdgeId = null,
  connectFromId = null,
  startNodeId = null,
  interactive = false,
  onCanvasClick,
  onNodeClick,
  onEdgeClick,
  onNodeDrag,
  onNodeDragEnd,
  className,
}: FloorPlanCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const movedRef = useRef(false);
  const effectivePlan = plan ?? graph?.floorPlan ?? null;
  const width = effectivePlan?.coordinateWidth && effectivePlan.coordinateWidth > 0
    ? effectivePlan.coordinateWidth
    : fallbackWidth;
  const height = effectivePlan?.coordinateHeight && effectivePlan.coordinateHeight > 0
    ? effectivePlan.coordinateHeight
    : fallbackHeight;
  const nodes = graph?.nodes ?? [];
  const edges = graph?.edges ?? [];
  const nodeMap = new Map<number, NavigationNodeResponse>(nodes.map((node) => [node.id, node]));
  const isPdf = contentType?.toLowerCase().includes("pdf") || effectivePlan?.fileType === "PDF";
  const approved = effectivePlan?.status === "APPROVED" && graph?.approvedPlan !== false;
  const legendTypes = [...new Set(nodes.map((node) => node.nodeType))];

  const summary = [
    approved
      ? "Approved floor plan navigation graph."
      : "Draft or unverified floor plan. Not for operational navigation.",
    `${nodes.length} navigation marker${nodes.length === 1 ? "" : "s"} and ${edges.length} connection${edges.length === 1 ? "" : "s"} shown.`,
    interactive
      ? "Select a marker to edit it, drag a marker to reposition it, or select the background to place the chosen marker type."
      : "Use the numbered text steps as the authoritative route; this drawing is only a visual supplement.",
  ].join(" ");

  function relativeFromEvent(event: MouseEvent<SVGRectElement> | PointerEvent<SVGGElement>) {
    const bounds = (svgRef.current ?? event.currentTarget.ownerSVGElement)?.getBoundingClientRect();
    if (!bounds || bounds.width === 0 || bounds.height === 0) {
      return { relativeX: 0, relativeY: 0 };
    }
    return {
      relativeX: clampUnit((event.clientX - bounds.left) / bounds.width),
      relativeY: clampUnit((event.clientY - bounds.top) / bounds.height),
    };
  }

  function onMarkerPointerDown(event: PointerEvent<SVGGElement>, nodeId: number) {
    if (!interactive || !onNodeDrag) {
      return;
    }
    event.stopPropagation();
    movedRef.current = false;
    setDraggingId(nodeId);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onMarkerPointerMove(event: PointerEvent<SVGGElement>, nodeId: number) {
    if (draggingId !== nodeId || !onNodeDrag) {
      return;
    }
    const { relativeX, relativeY } = relativeFromEvent(event);
    movedRef.current = true;
    onNodeDrag(nodeId, relativeX, relativeY);
  }

  function onMarkerPointerUp(event: PointerEvent<SVGGElement>, nodeId: number) {
    if (draggingId !== nodeId) {
      return;
    }
    event.stopPropagation();
    if (movedRef.current) {
      onNodeDragEnd?.(nodeId);
    }
    setDraggingId(null);
  }

  function onMarkerKeyDown(event: KeyboardEvent<SVGGElement>, nodeId: number) {
    if (!interactive || !onNodeClick) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onNodeClick(nodeId);
    }
  }

  function onMarkerClick(event: MouseEvent<SVGGElement>, nodeId: number) {
    if (!interactive || !onNodeClick) {
      return;
    }
    event.stopPropagation();
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    onNodeClick(nodeId);
  }

  return (
    <div className={cn("space-y-3", className)}>
      {!approved ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-900" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>SIMULATED / UNVERIFIED drawing.</strong> Do not use this drawing for operational navigation. Follow
            official procedures, signage, and qualified staff; the numbered text steps are authoritative.
          </p>
        </div>
      ) : null}

      <div
        className="relative w-full overflow-hidden rounded-2xl border border-slate-300 bg-[#fbfdff]"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {fileUrl ? (
          isPdf ? (
            <object
              data={fileUrl}
              type="application/pdf"
              className="pointer-events-none absolute inset-0 h-full w-full select-none"
              aria-hidden="true"
            >
              <span className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-600">
                PDF preview is unavailable in this browser. Use the document link below.
              </span>
            </object>
          ) : (
            <img
              src={fileUrl}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain"
            />
          )
        ) : (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[linear-gradient(90deg,#f8fafc_50%,#eef2ff_50%)] bg-[length:40px_40px] p-6 text-center"
            aria-hidden="true"
          >
            <p className="rounded-xl bg-white/85 px-4 py-3 text-sm font-semibold text-slate-600">
              No uploaded document — normalized schematic only
            </p>
          </div>
        )}

        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          role={interactive ? "group" : "img"}
          aria-label={summary}
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
        >
          <defs>
            <marker
              id="fp-route-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 9 5 L 0 9 z" fill="#15803d" />
            </marker>
          </defs>
          <rect
            x="0"
            y="0"
            width={width}
            height={height}
            fill="transparent"
            style={{ cursor: interactive && onCanvasClick ? "crosshair" : "default" }}
            onClick={(event) => {
              if (!interactive || !onCanvasClick || connectFromId !== null) {
                return;
              }
              event.stopPropagation();
              const { relativeX, relativeY } = relativeFromEvent(event);
              onCanvasClick(relativeX, relativeY);
            }}
          />

          <g aria-hidden="true">
            {edges.map((edge) => {
              const from = nodeMap.get(edge.fromNodeId);
              const to = nodeMap.get(edge.toNodeId);
              if (!from || !to) {
                return null;
              }
              const blocked = edge.hazardStatus === "BLOCKED" || edge.hazardStatus === "KNOWN_HAZARD";
              const unverified = edge.verificationStatus !== "VERIFIED" || edge.approvalStatus !== "APPROVED";
              return (
                <g key={edge.id}>
                  <line
                    x1={from.relativeX * width}
                    y1={from.relativeY * height}
                    x2={to.relativeX * width}
                    y2={to.relativeY * height}
                    stroke={blocked ? "#b91c1c" : unverified ? "#94a3b8" : "#123f8f"}
                    strokeWidth={selectedEdgeId === edge.id ? 7 : unverified ? 3 : 4}
                    strokeOpacity={selectedEdgeId === edge.id ? 0.95 : 0.6}
                    strokeDasharray={unverified ? "8 6" : blocked ? "4 4" : undefined}
                    strokeLinecap="round"
                  />
                  {interactive ? (
                    <line
                      x1={from.relativeX * width}
                      y1={from.relativeY * height}
                      x2={to.relativeX * width}
                      y2={to.relativeY * height}
                      stroke="transparent"
                      strokeWidth={20}
                      style={{ cursor: "pointer" }}
                      onClick={(event) => {
                        event.stopPropagation();
                        onEdgeClick?.(edge.id);
                      }}
                    />
                  ) : null}
                </g>
              );
            })}
          </g>

          {route?.steps.length ? (
            <g aria-hidden="true" className="fp-route-overlay">
              {route.steps.map((step) => {
                const from = nodeMap.get(step.fromNodeId);
                const to = nodeMap.get(step.toNodeId);
                if (!from || !to) {
                  return null;
                }
                const x1 = from.relativeX * width;
                const y1 = from.relativeY * height;
                const x2 = to.relativeX * width;
                const y2 = to.relativeY * height;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;
                return (
                  <g key={step.id}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#15803d"
                      strokeWidth={Math.max(width, height) * 0.012}
                      strokeLinecap="round"
                      markerEnd="url(#fp-route-arrow)"
                    />
                    <circle
                      cx={midX}
                      cy={midY}
                      r={Math.max(width, height) * 0.026}
                      fill="#15803d"
                      stroke="#ffffff"
                      strokeWidth={Math.max(width, height) * 0.004}
                    />
                    <text
                      x={midX}
                      y={midY + Math.max(width, height) * 0.009}
                      textAnchor="middle"
                      fontSize={Math.max(width, height) * 0.025}
                      fontWeight="800"
                      fill="#ffffff"
                    >
                      {step.stepNumber}
                    </text>
                  </g>
                );
              })}
            </g>
          ) : null}

          {nodes.map((node) => {
            const x = node.relativeX * width;
            const y = node.relativeY * height;
            const meta = NAVIGATION_NODE_META[node.nodeType];
            const selected = node.id === selectedNodeId || node.id === connectFromId;
            const start = node.id === startNodeId;
            const hazard = node.hazardStatus === "KNOWN_HAZARD" || node.hazardStatus === "BLOCKED";
            const unverified = node.verificationStatus !== "VERIFIED" || node.approvalStatus !== "APPROVED";
            return (
              <g
                key={node.id}
                transform={`translate(${x} ${y})`}
                role={interactive ? "button" : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-label={`${meta.label}: ${node.label}${unverified ? ", unverified" : ""}`}
                style={{ cursor: interactive ? (onNodeDrag ? "grab" : "pointer") : "default", touchAction: "none" }}
                onPointerDown={(event) => onMarkerPointerDown(event, node.id)}
                onPointerMove={(event) => onMarkerPointerMove(event, node.id)}
                onPointerUp={(event) => onMarkerPointerUp(event, node.id)}
                onClick={(event) => onMarkerClick(event, node.id)}
                onKeyDown={(event) => onMarkerKeyDown(event, node.id)}
              >
                {selected || start ? (
                  <circle
                    r={Math.max(width, height) * 0.035}
                    fill="none"
                    stroke={start ? "#0f766e" : "#f59e0b"}
                    strokeWidth={Math.max(width, height) * 0.007}
                    opacity={0.85}
                  />
                ) : null}
                <circle
                  r={Math.max(width, height) * 0.022}
                  fill={hazard ? "#b91c1c" : meta.color}
                  stroke="#ffffff"
                  strokeWidth={Math.max(width, height) * 0.005}
                  strokeDasharray={unverified ? `${Math.max(width, height) * 0.008} ${Math.max(width, height) * 0.008}` : undefined}
                />
                <text
                  y={Math.max(width, height) * 0.05}
                  textAnchor="middle"
                  fontSize={Math.max(width, height) * 0.019}
                  fontWeight="700"
                  fill="#0b1f3a"
                  stroke="#ffffff"
                  strokeWidth={Math.max(width, height) * 0.007}
                  paintOrder="stroke"
                >
                  {node.label.length > 24 ? `${node.label.slice(0, 23)}…` : node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Navigation marker legend">
        {legendTypes.length === 0
          ? ["EMERGENCY_EXIT", "ACCESSIBLE_EXIT", "REFUGE_AREA", "ASSEMBLY_POINT", "STAIRCASE"].map((type) => {
              const meta = NAVIGATION_NODE_META[type as keyof typeof NAVIGATION_NODE_META];
              return (
                <span key={type} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.color }} aria-hidden="true" />
                  {meta.label}
                </span>
              );
            })
          : legendTypes.map((type) => {
              const meta = NAVIGATION_NODE_META[type];
              return (
                <span key={type} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.color }} aria-hidden="true" />
                  {meta.label}
                </span>
              );
            })}
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <span className="h-2.5 w-4 rounded-full bg-[#123f8f]" aria-hidden="true" />
          Approved connection
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={approved ? "success" : "warning"}>
          {approved ? "Approved plan overlay" : "Draft plan — not operational"}
        </Badge>
        {effectivePlan ? (
          <Badge tone="neutral">
            {formatEnumLabel(effectivePlan.fileType)} · {effectivePlan.coordinateWidth}×{effectivePlan.coordinateHeight}
          </Badge>
        ) : null}
        {fileUrl ? (
          <a
            href={fileUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#123f8f] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Open floor-plan document
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : null}
        {isPdf ? (
          <span className="text-xs text-slate-500">PDF previews vary by browser; the text steps remain authoritative.</span>
        ) : null}
      </div>
    </div>
  );
}
