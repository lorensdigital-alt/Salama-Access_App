import {
  Accessibility,
  Eye,
  Footprints,
  ListChecks,
  UserCheck,
  Vibrate,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import type {
  AccessibilityRequirement,
  AssistanceStatus,
  EvacuationPointType,
  IncidentStatus,
  IncidentType,
  PriorityLevel,
  SeverityLevel,
} from "../../types/domain";
import {
  ASSISTANCE_STATUS_META,
  EVACUATION_POINT_META,
  INCIDENT_TYPE_META,
  PRIORITY_META,
  SEVERITY_META,
} from "../../utils/domain";
import { formatEnumLabel } from "../../utils/format";
import { Badge } from "../ui/Badge";

const requirementIcons: Record<AccessibilityRequirement, LucideIcon> = {
  WHEELCHAIR_ASSISTANCE: Accessibility,
  MOBILITY_ASSISTANCE: Footprints,
  AUDIO_INSTRUCTIONS: Volume2,
  VISUAL_ALERTS: Eye,
  VIBRATION_ALERTS: Vibrate,
  SIMPLIFIED_INSTRUCTIONS: ListChecks,
  DESIGNATED_ASSISTANCE: UserCheck,
};

export function AssistanceStatusBadge({ status }: { status: AssistanceStatus }) {
  const meta = ASSISTANCE_STATUS_META[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  const meta = PRIORITY_META[priority];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function IncidentTypeBadge({ type }: { type: IncidentType }) {
  const meta = INCIDENT_TYPE_META[type];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function SeverityBadge({ severity }: { severity: SeverityLevel }) {
  const meta = SEVERITY_META[severity];
  return <Badge tone={meta.tone}>{meta.label} severity</Badge>;
}

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  if (status === "ACTIVE") {
    return (
      <Badge tone="danger" dot>
        Active
      </Badge>
    );
  }
  if (status === "RESOLVED") {
    return <Badge tone="success">Resolved</Badge>;
  }
  return <Badge tone="neutral">Cancelled</Badge>;
}

export function EvacuationPointBadge({ type }: { type: EvacuationPointType }) {
  const meta = EVACUATION_POINT_META[type];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function RequirementBadge({ requirement, compact = false }: { requirement: AccessibilityRequirement; compact?: boolean }) {
  const Icon = requirementIcons[requirement];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-900">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {compact ? formatEnumLabel(requirement) : formatEnumLabel(requirement)}
    </span>
  );
}

export function RequirementIcon({ requirement, className }: { requirement: AccessibilityRequirement; className?: string }) {
  const Icon = requirementIcons[requirement];
  return <Icon className={className} aria-hidden="true" />;
}

export function RequirementTags({ requirements }: { requirements: AccessibilityRequirement[] }) {
  if (requirements.length === 0) {
    return <span className="text-xs text-slate-500">No specific requirements</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {requirements.map((requirement) => (
        <RequirementBadge key={requirement} requirement={requirement} />
      ))}
    </div>
  );
}
