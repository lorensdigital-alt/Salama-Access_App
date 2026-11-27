import { AlertTriangle, UserRound } from "lucide-react";
import { ASSISTANCE_STATUS_META, EVACUATION_POINT_META } from "../../utils/domain";
import type {
  AffectedOccupantResponse,
  AssistanceStatus,
  EvacuationPointResponse,
  EvacuationPointType,
  FloorResponse,
} from "../../types/domain";
import { cn } from "../../utils/cn";

interface FloorPlanProps {
  floor: FloorResponse | null;
  points: EvacuationPointResponse[];
  occupants?: AffectedOccupantResponse[];
  selectedPointId?: number | null;
  onSelectPoint?: (pointId: number) => void;
  className?: string;
}

interface MarkerPosition {
  x: number;
  y: number;
}

const markerSlots: Record<EvacuationPointType, MarkerPosition[]> = {
  EMERGENCY_EXIT: [
    { x: 40, y: 265 },
    { x: 760, y: 265 },
    { x: 250, y: 40 },
    { x: 580, y: 480 },
  ],
  ACCESSIBLE_EXIT: [
    { x: 40, y: 190 },
    { x: 760, y: 350 },
    { x: 460, y: 40 },
    { x: 680, y: 480 },
  ],
  REFUGE_AREA: [
    { x: 240, y: 265 },
    { x: 560, y: 265 },
  ],
  ASSEMBLY_POINT: [
    { x: 170, y: 540 },
    { x: 630, y: 540 },
    { x: 400, y: 540 },
  ],
  EMERGENCY_EQUIPMENT: [
    { x: 140, y: 130 },
    { x: 660, y: 130 },
    { x: 140, y: 390 },
    { x: 660, y: 390 },
  ],
};

const typeCounters: Record<EvacuationPointType, number> = {
  EMERGENCY_EXIT: 0,
  ACCESSIBLE_EXIT: 0,
  REFUGE_AREA: 0,
  ASSEMBLY_POINT: 0,
  EMERGENCY_EQUIPMENT: 0,
};

function markerPosition(point: EvacuationPointResponse, index: number): MarkerPosition {
  const slots = markerSlots[point.pointType];
  const typedIndex = index;
  return slots[typedIndex % slots.length];
}

const occupantFill: Record<AssistanceStatus | "NONE", string> = {
  PENDING: "#d97706",
  ACKNOWLEDGED: "#123f8f",
  ASSISTANCE_IN_PROGRESS: "#0f766e",
  ASSISTANCE_CONFIRMED: "#15803d",
  CANCELLED: "#94a3b8",
  NONE: "#475569",
};

function occupantStatus(occupant: AffectedOccupantResponse): AssistanceStatus | "NONE" {
  return occupant.assistanceStatus ?? "NONE";
}

function occupantInitials(occupant: AffectedOccupantResponse): string {
  return `${occupant.firstName.charAt(0)}${occupant.lastName.charAt(0)}`.toUpperCase();
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function truncate(value: string, length: number): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

function MarkerGlyph({ type }: { type: EvacuationPointType }) {
  switch (type) {
    case "EMERGENCY_EXIT":
    case "ACCESSIBLE_EXIT":
      return (
        <path
          d="M-5 5V-3h7M-1 -6l4 3-4 3"
          fill="none"
          stroke="white"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "REFUGE_AREA":
      return (
        <path
          d="M0 -7l6 2.4v4.3C6 3.5 3.5 6 0 7.2-3.5 6-6 3.5-6-.3V-4.6L0-7z"
          fill="none"
          stroke="white"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      );
    case "ASSEMBLY_POINT":
      return (
        <g fill="white">
          <circle cx="0" cy="-4" r="2" />
          <circle cx="-5" cy="-2" r="1.5" />
          <circle cx="5" cy="-2" r="1.5" />
          <path d="M-5 6c0-2.8 2.2-5 5-5s5 2.2 5 5H-5z" />
        </g>
      );
    case "EMERGENCY_EQUIPMENT":
      return <path d="M0 -6v12M-6 0h12" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" />;
  }
}

export function FloorPlan({
  floor,
  points,
  occupants = [],
  selectedPointId = null,
  onSelectPoint,
  className,
}: FloorPlanProps) {
  for (const type of Object.keys(typeCounters) as EvacuationPointType[]) {
    typeCounters[type] = 0;
  }

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          <strong>SIMULATED / UNVERIFIED diagram.</strong> Occupant positions, exits, refuge areas and assembly points are
          illustrative sample data. No route is implied or verified; confirm all locations with building wardens.
        </p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-300 bg-[#fbfdff]">
        <svg
          viewBox="0 0 800 590"
          role="img"
          aria-label={
            floor
              ? `Simulated, unverified floor plan for ${floor.label}. ${points.length} evacuation point${points.length === 1 ? "" : "s"} and ${occupants.length} registered occupant${occupants.length === 1 ? "" : "s"} marked. An accessible list follows the diagram. No verified route is shown.`
              : "Simulated sample floor plan. No floor is configured yet."
          }
          className="h-auto w-full"
        >
          <defs>
            <pattern id="floor-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M20 0H0V20" fill="none" stroke="#e2e8f0" strokeWidth="0.6" />
            </pattern>
            <filter id="marker-shadow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#0f172a" floodOpacity="0.28" />
            </filter>
          </defs>

          <rect width="800" height="590" fill="#fbfdff" />
          <rect x="0" y="0" width="800" height="590" fill="url(#floor-grid)" opacity="0.55" />

          <g>
            <rect x="40" y="40" width="720" height="440" rx="4" fill="#ffffff" stroke="#0b1f3a" strokeWidth="5" />
            <rect x="49" y="49" width="702" height="422" fill="#f8fafc" />

            {/* upper rooms */}
            <rect x="40" y="40" width="180" height="190" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="220" y="40" width="180" height="190" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="400" y="40" width="120" height="190" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="520" y="40" width="120" height="190" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="640" y="40" width="120" height="190" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />

            {/* lower rooms */}
            <rect x="40" y="300" width="200" height="180" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="240" y="300" width="160" height="180" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="400" y="300" width="120" height="180" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="520" y="300" width="120" height="180" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="640" y="300" width="120" height="180" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />

            {/* corridor */}
            <rect x="40" y="230" width="720" height="70" fill="#eef4ff" stroke="#94a3b8" strokeWidth="1.6" />
            <line x1="40" y1="265" x2="760" y2="265" stroke="#c7d7f5" strokeWidth="1.4" strokeDasharray="10 8" />

            {/* doors */}
            {[130, 310, 460, 580, 700].map((x) => (
              <g key={`door-top-${x}`}>
                <line x1={x - 16} y1="230" x2={x + 16} y2="230" stroke="#ffffff" strokeWidth="5" />
                <path d={`M${x - 16} 230 A32 32 0 0 1 ${x + 16} 230`} fill="none" stroke="#94a3b8" strokeWidth="1.2" />
              </g>
            ))}
            {[140, 320, 460, 580, 700].map((x) => (
              <g key={`door-bottom-${x}`}>
                <line x1={x - 16} y1="300" x2={x + 16} y2="300" stroke="#ffffff" strokeWidth="5" />
                <path d={`M${x - 16} 300 A32 32 0 0 0 ${x + 16} 300`} fill="none" stroke="#94a3b8" strokeWidth="1.2" />
              </g>
            ))}

            <text x="130" y="120" textAnchor="middle" fill="#475569" fontSize="14" fontWeight="600">
              Office 201
            </text>
            <text x="310" y="120" textAnchor="middle" fill="#475569" fontSize="14" fontWeight="600">
              Meeting 202
            </text>
            <text x="460" y="130" textAnchor="middle" fill="#64748b" fontSize="12">
              Stair A
            </text>
            <text x="580" y="130" textAnchor="middle" fill="#64748b" fontSize="12">
              Elevator
            </text>
            <text x="700" y="120" textAnchor="middle" fill="#475569" fontSize="14" fontWeight="600">
              Office 203
            </text>
            <text x="140" y="390" textAnchor="middle" fill="#475569" fontSize="14" fontWeight="600">
              Break room
            </text>
            <text x="320" y="390" textAnchor="middle" fill="#475569" fontSize="12">
              Restrooms
            </text>
            <text x="460" y="390" textAnchor="middle" fill="#64748b" fontSize="12">
              Stair B
            </text>
            <text x="580" y="390" textAnchor="middle" fill="#475569" fontSize="13" fontWeight="600">
              Quiet room
            </text>
            <text x="700" y="390" textAnchor="middle" fill="#475569" fontSize="14" fontWeight="600">
              Office 204
            </text>

            <text x="400" y="270" textAnchor="middle" fill="#64748b" fontSize="12" letterSpacing="3">
              MAIN CORRIDOR
            </text>

            {/* stair hatching */}
            {[0, 1, 2, 3, 4].map((step) => (
              <line
                key={`stair-a-${step}`}
                x1="412"
                y1={70 + step * 24}
                x2="508"
                y2={70 + step * 24}
                stroke="#cbd5e1"
                strokeWidth="2"
              />
            ))}
            {[0, 1, 2, 3, 4].map((step) => (
              <line
                key={`stair-b-${step}`}
                x1="412"
                y1={330 + step * 24}
                x2="508"
                y2={330 + step * 24}
                stroke="#cbd5e1"
                strokeWidth="2"
              />
            ))}
          </g>

          {/* assembly point apron */}
          <path d="M90 510h620" stroke="#99f6e4" strokeWidth="3" strokeDasharray="8 8" />
          <text x="400" y="508" textAnchor="middle" fill="#0f766e" fontSize="11" fontWeight="700" letterSpacing="1.5">
            EXTERIOR ASSEMBLY AREA
          </text>

          <g transform="translate(742 54)">
            <path d="M0 0l0 34M0 0l-8 12M0 0l8 12" stroke="#0b1f3a" strokeWidth="2" fill="none" strokeLinecap="round" />
            <text x="0" y="-8" textAnchor="middle" fill="#0b1f3a" fontSize="11" fontWeight="700">
              N
            </text>
          </g>

          <text x="52" y="520" fill="#64748b" fontSize="11">
            {floor ? `${floor.label} · illustrative sample plan` : "Illustrative sample floor plan"}
          </text>
          <text x="748" y="520" textAnchor="end" fill="#64748b" fontSize="11">
            Not to scale
          </text>

          {points.map((point) => {
            const position = markerPosition(point, typeCounters[point.pointType]++);
            const meta = EVACUATION_POINT_META[point.pointType];
            const selected = point.id === selectedPointId;
            return (
              <g
                key={point.id}
                transform={`translate(${position.x} ${position.y})`}
                onClick={() => onSelectPoint?.(point.id)}
                style={{ cursor: onSelectPoint ? "pointer" : "default" }}
                aria-hidden="true"
              >
                {selected ? (
                  <circle r="22" fill="none" stroke={meta.color} strokeWidth="2.5" opacity="0.45" />
                ) : null}
                <circle r="14" fill={meta.color} stroke="#ffffff" strokeWidth="2.5" filter="url(#marker-shadow)" />
                <MarkerGlyph type={point.pointType} />
                <text
                  y="30"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#0b1f3a"
                  stroke="#ffffff"
                  strokeWidth="3.5"
                  paintOrder="stroke"
                >
                  {truncate(point.name, 20)}
                </text>
              </g>
            );
          })}

          {occupants.map((occupant) => {
            if (occupant.mapX === null || occupant.mapY === null) {
              return null;
            }
            const x = clamp(occupant.mapX, 30, 770);
            const y = clamp(occupant.mapY, 30, 470);
            const status = occupantStatus(occupant);
            const fill = occupantFill[status];
            const label = occupant.assistanceRequestId
              ? `${occupant.firstName.charAt(0)}. ${occupant.lastName} · #${occupant.assistanceRequestId} · ${ASSISTANCE_STATUS_META[status as AssistanceStatus].label}`
              : `${occupant.firstName.charAt(0)}. ${occupant.lastName} · no request`;
            return (
              <g key={`occupant-${occupant.occupantId}`} transform={`translate(${x} ${y})`} aria-hidden="true">
                <circle r="16" fill="#ffffff" stroke={fill} strokeWidth="3" filter="url(#marker-shadow)" />
                <circle r="12" fill={fill} opacity="0.16" />
                <text y="4" textAnchor="middle" fontSize="10" fontWeight="800" fill={fill}>
                  {occupantInitials(occupant)}
                </text>
                <text
                  y="29"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#0b1f3a"
                  stroke="#ffffff"
                  strokeWidth="3.5"
                  paintOrder="stroke"
                >
                  {truncate(label, 27)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Floor plan marker legend">
        {(Object.keys(EVACUATION_POINT_META) as EvacuationPointType[]).map((type) => {
          const meta = EVACUATION_POINT_META[type];
          return (
            <span key={type} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.color }} aria-hidden="true" />
              {meta.label}
            </span>
          );
        })}
      </div>

      {occupants.length > 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Registered occupants on {floor?.label ?? "this floor"} ({occupants.length})
          </p>
          <ul className="mt-2 divide-y divide-slate-100">
            {occupants.map((occupant) => {
              const status = occupantStatus(occupant);
              return (
                <li key={occupant.occupantId} className="flex flex-wrap items-start justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <UserRound className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                      {occupant.firstName} {occupant.lastName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {occupant.unitLabel ?? "Registered location not specified"}
                      {occupant.mapX !== null && occupant.mapY !== null ? " · position shown on diagram" : " · no map position"}
                    </p>
                    {occupant.requirements.length > 0 ? (
                      <p className="mt-1 text-xs text-teal-800">{occupant.requirements.map((item) => item.replaceAll("_", " ").toLowerCase()).join(", ")}</p>
                    ) : null}
                  </div>
                  <div className="text-right text-xs">
                    <span
                      className="inline-flex rounded-full px-2 py-1 font-bold text-white"
                      style={{ backgroundColor: occupantFill[status] }}
                    >
                      {status === "NONE" ? "No request" : ASSISTANCE_STATUS_META[status].label}
                    </span>
                    {occupant.assistanceRequestId ? (
                      <p className="mt-1 font-semibold text-slate-600">
                        Request #{occupant.assistanceRequestId}
                        {occupant.autoGenerated ? " · auto-identified" : ""}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {points.length > 0 ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {points.map((point) => {
            const meta = EVACUATION_POINT_META[point.pointType];
            const selected = point.id === selectedPointId;
            return (
              <button
                key={point.id}
                type="button"
                onClick={() => onSelectPoint?.(point.id)}
                aria-pressed={selected}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]",
                  selected ? "border-[#123f8f] bg-blue-50" : "border-slate-200 bg-white hover:border-slate-300",
                )}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                >
                  <svg viewBox="-9 -9 18 18" className="h-5 w-5">
                    <MarkerGlyph type={point.pointType} />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-slate-900">{point.name}</span>
                  <span className="block text-xs text-slate-600">
                    {meta.label}
                    {point.wheelchairAccessible ? " · step-free" : ""}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          No evacuation points are mapped to this floor yet. The plan is a sample layout; add real points to make it
          operational.
        </p>
      )}
    </div>
  );
}
