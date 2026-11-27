import type {
  AccessibilityRequirement,
  ApprovalStatus,
  AssistanceStatus,
  ConnectionType,
  EvacuationPointType,
  FloorPlanStatus,
  GuidanceOutcome,
  GuidanceSessionStatus,
  HazardStatus,
  HazardType,
  IncidentType,
  LocationProvenance,
  NavigationNodeType,
  PriorityLevel,
  Role,
  SeverityLevel,
  UpdateType,
  VerificationStatus,
} from "../types/domain";

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "teal";

export interface Meta {
  label: string;
  tone: BadgeTone;
  description: string;
}

export const ACCESSIBILITY_REQUIREMENTS: {
  value: AccessibilityRequirement;
  label: string;
  description: string;
}[] = [
  {
    value: "WHEELCHAIR_ASSISTANCE",
    label: "Wheelchair evacuation",
    description: "A responder should assist with a wheelchair-accessible evacuation.",
  },
  {
    value: "MOBILITY_ASSISTANCE",
    label: "Mobility assistance",
    description: "Help with stairs, distance, or moving safely.",
  },
  {
    value: "AUDIO_INSTRUCTIONS",
    label: "Audio instructions",
    description: "Spoken guidance is more accessible than written text.",
  },
  {
    value: "VISUAL_ALERTS",
    label: "Visual alerts",
    description: "Use visual signals in addition to sound.",
  },
  {
    value: "VIBRATION_ALERTS",
    label: "Vibration alerts",
    description: "Use haptic feedback for device notifications.",
  },
  {
    value: "SIMPLIFIED_INSTRUCTIONS",
    label: "Simplified instructions",
    description: "Short, plain-language directions are preferred.",
  },
  {
    value: "DESIGNATED_ASSISTANCE",
    label: "Designated assistant",
    description: "A known person should provide direct assistance.",
  },
];

export const ASSISTANCE_STATUS_META: Record<AssistanceStatus, Meta> = {
  PENDING: { label: "Pending", tone: "warning", description: "Waiting for a responder" },
  ACKNOWLEDGED: { label: "Acknowledged", tone: "info", description: "A responder is assigned" },
  ASSISTANCE_IN_PROGRESS: { label: "In progress", tone: "teal", description: "Responder is on the way" },
  ASSISTANCE_CONFIRMED: { label: "Confirmed", tone: "success", description: "Person is safe" },
  CANCELLED: { label: "Cancelled", tone: "neutral", description: "Request was cancelled" },
};

export const PRIORITY_META: Record<PriorityLevel, Meta> = {
  ROUTINE: { label: "Routine", tone: "neutral", description: "Can wait for the next available responder" },
  URGENT: { label: "Urgent", tone: "warning", description: "Needs attention soon" },
  IMMEDIATE: { label: "Immediate", tone: "danger", description: "Life-safety assistance needed now" },
};

export const INCIDENT_TYPE_META: Record<IncidentType, Meta> = {
  FIRE: { label: "Fire", tone: "danger", description: "Fire or smoke" },
  MEDICAL: { label: "Medical", tone: "info", description: "Medical emergency" },
  SECURITY: { label: "Security", tone: "warning", description: "Security threat" },
  OTHER: { label: "Other", tone: "neutral", description: "Other emergency" },
};

export const SEVERITY_META: Record<SeverityLevel, Meta> = {
  LOW: { label: "Low", tone: "neutral", description: "Limited impact" },
  MODERATE: { label: "Moderate", tone: "info", description: "Needs monitoring" },
  HIGH: { label: "High", tone: "warning", description: "Significant danger" },
  CRITICAL: { label: "Critical", tone: "danger", description: "Immediate life safety risk" },
};

export const EVACUATION_POINT_META: Record<
  EvacuationPointType,
  Meta & { color: string; short: string }
> = {
  EMERGENCY_EXIT: {
    label: "Emergency exit",
    short: "Exit",
    tone: "success",
    color: "#15803d",
    description: "A verified route out of the building",
  },
  REFUGE_AREA: {
    label: "Refuge area",
    short: "Refuge",
    tone: "info",
    color: "#1d4ed8",
    description: "A protected area to wait for assistance",
  },
  ASSEMBLY_POINT: {
    label: "Assembly point",
    short: "Assembly",
    tone: "teal",
    color: "#0f766e",
    description: "The approved gathering point outside",
  },
  ACCESSIBLE_EXIT: {
    label: "Accessible exit",
    short: "Accessible",
    tone: "success",
    color: "#047857",
    description: "A step-free exit suitable for mobility devices",
  },
  EMERGENCY_EQUIPMENT: {
    label: "Emergency equipment",
    short: "Equipment",
    tone: "warning",
    color: "#b45309",
    description: "Supplies such as a evacuation chair or AED",
  },
};

export const UPDATE_TYPE_LABELS: Record<UpdateType, string> = {
  STATUS_CHANGE: "Status change",
  OPERATIONAL: "Operational update",
  ASSISTANCE: "Assistance update",
  ALL_CLEAR: "All clear",
  NOTE: "Note",
};

export const ROLE_META: Record<Role, Meta> = {
  INDIVIDUAL: { label: "Individual", tone: "teal", description: "Request and track assistance" },
  ADMIN: { label: "Administrator", tone: "info", description: "Manage buildings and emergencies" },
  RESPONDER: { label: "Responder", tone: "danger", description: "Triage and resolve assistance" },
};

export function homePathForRole(role: Role): string {
  switch (role) {
    case "ADMIN":
      return "/app/admin";
    case "RESPONDER":
      return "/app/responder";
    default:
      return "/app/individual";
  }
}

export const GUIDANCE_OUTCOME_META: Record<GuidanceOutcome, Meta & { action: string }> = {
  EVACUATE_INDEPENDENTLY: {
    label: "Evacuate independently",
    action: "Leave the building now",
    tone: "danger",
    description: "Use the approved step-free route if you can do so without assistance.",
  },
  EVACUATE_WITH_ASSISTANCE: {
    label: "Evacuate with assistance",
    action: "Wait for your assigned responder",
    tone: "warning",
    description: "An assistance request is active. Stay at the reported location unless a responder directs you otherwise.",
  },
  MOVE_TO_DESIGNATED_REFUGE: {
    label: "Move to designated refuge",
    action: "Move to the designated refuge area",
    tone: "info",
    description: "Go to the marked refuge area and wait for responder instructions.",
  },
  FOLLOW_SHELTER_PROCEDURE: {
    label: "Follow shelter procedure",
    action: "Follow the shelter procedure",
    tone: "teal",
    description: "Shelter in place using the approved procedure and keep away from hazards.",
  },
  HUMAN_RESPONSE_REQUIRED: {
    label: "Human response required",
    action: "Wait for responder instructions",
    tone: "danger",
    description: "No safe autonomous route could be confirmed. A qualified responder must decide.",
  },
};

export const GUIDANCE_SESSION_STATUS_META: Record<GuidanceSessionStatus, Meta> = {
  ACTIVE: { label: "Active", tone: "danger", description: "Guidance is current" },
  ROUTE_UPDATED: { label: "Route updated", tone: "info", description: "A newer route version was calculated" },
  ASSISTANCE_REQUESTED: { label: "Assistance requested", tone: "warning", description: "A responder request is linked" },
  REFUGE_ASSIGNED: { label: "Refuge assigned", tone: "teal", description: "A refuge destination was selected" },
  ESCALATED: { label: "Escalated", tone: "danger", description: "A responder must make the decision" },
  COMPLETED: { label: "Completed", tone: "success", description: "The session is closed" },
  CANCELLED: { label: "Cancelled", tone: "neutral", description: "The session was cancelled" },
};

export const LOCATION_PROVENANCE_LABELS: Record<LocationProvenance, string> = {
  LIVE: "Live source",
  MANUALLY_REPORTED: "Manually reported",
  LAST_KNOWN: "Last known location",
};

export const FLOOR_PLAN_STATUS_META: Record<FloorPlanStatus, Meta> = {
  DRAFT: { label: "Draft", tone: "warning", description: "Not for operational use" },
  PENDING_VERIFICATION: { label: "Pending verification", tone: "warning", description: "Verification in progress" },
  APPROVED: { label: "Approved", tone: "success", description: "Approved for operational use" },
  REJECTED: { label: "Rejected", tone: "danger", description: "Do not use this version" },
  ARCHIVED: { label: "Archived", tone: "neutral", description: "Superseded by a newer version" },
};

export const NAVIGATION_NODE_META: Record<NavigationNodeType, Meta & { color: string; short: string }> = {
  ROOM: { label: "Room", short: "Room", tone: "neutral", color: "#64748b", description: "A room or occupant start point" },
  CORRIDOR: { label: "Corridor", short: "Corridor", tone: "info", color: "#2563eb", description: "A connecting corridor" },
  JUNCTION: { label: "Junction", short: "Junction", tone: "info", color: "#4338ca", description: "A route decision point" },
  EMERGENCY_EXIT: { label: "Emergency exit", short: "Exit", tone: "success", color: "#15803d", description: "An exit from the floor" },
  ACCESSIBLE_EXIT: { label: "Accessible exit", short: "Accessible", tone: "success", color: "#047857", description: "A step-free exit" },
  REFUGE_AREA: { label: "Refuge area", short: "Refuge", tone: "info", color: "#1d4ed8", description: "A protected waiting area" },
  ASSEMBLY_POINT: { label: "Assembly point", short: "Assembly", tone: "teal", color: "#0f766e", description: "The exterior gathering point" },
  STAIRCASE: { label: "Staircase", short: "Stairs", tone: "warning", color: "#b45309", description: "Stairs; not step-free" },
  RESTRICTED_AREA: { label: "Restricted area", short: "Restricted", tone: "danger", color: "#b91c1c", description: "Do not route through this area" },
};

export const CONNECTION_TYPE_LABELS: Record<ConnectionType, string> = {
  CORRIDOR: "Corridor",
  DOORWAY: "Doorway",
  STAIRCASE: "Staircase",
  RAMP: "Ramp",
  REFUGE_CONNECTION: "Refuge connection",
  LIFT: "Lift",
};

export const VERIFICATION_STATUS_TONE: Record<VerificationStatus, BadgeTone> = {
  UNVERIFIED: "warning",
  VERIFIED: "success",
  REJECTED: "danger",
};

export const APPROVAL_STATUS_TONE: Record<ApprovalStatus, BadgeTone> = {
  PENDING: "warning",
  APPROVED: "success",
  REVOKED: "danger",
};

export const HAZARD_STATUS_TONE: Record<HazardStatus, BadgeTone> = {
  CLEAR: "success",
  UNKNOWN: "warning",
  KNOWN_HAZARD: "danger",
  BLOCKED: "danger",
};

export const HAZARD_TYPE_LABELS: Record<HazardType, string> = {
  FIRE: "Fire",
  SMOKE: "Smoke",
  HEAT: "Heat",
  BLOCKAGE: "Blockage",
  STRUCTURAL: "Structural",
  UNKNOWN: "Unknown",
};

export const NAVIGATION_NODE_TYPES = Object.keys(NAVIGATION_NODE_META) as NavigationNodeType[];
export const CONNECTION_TYPES = Object.keys(CONNECTION_TYPE_LABELS) as ConnectionType[];
export const HAZARD_TYPES = Object.keys(HAZARD_TYPE_LABELS) as HazardType[];
