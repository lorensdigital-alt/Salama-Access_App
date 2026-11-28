export type Role = "INDIVIDUAL" | "ADMIN" | "RESPONDER";

export type AccessibilityRequirement =
  | "WHEELCHAIR_ASSISTANCE"
  | "MOBILITY_ASSISTANCE"
  | "AUDIO_INSTRUCTIONS"
  | "VISUAL_ALERTS"
  | "VIBRATION_ALERTS"
  | "SIMPLIFIED_INSTRUCTIONS"
  | "DESIGNATED_ASSISTANCE";

export type IncidentStatus = "ACTIVE" | "RESOLVED" | "CANCELLED";

export type IncidentType = "FIRE" | "MEDICAL" | "SECURITY" | "OTHER";

export type SeverityLevel = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";

export type AssistanceStatus =
  | "PENDING"
  | "ACKNOWLEDGED"
  | "ASSISTANCE_IN_PROGRESS"
  | "ASSISTANCE_CONFIRMED"
  | "CANCELLED";

export type PriorityLevel = "ROUTINE" | "URGENT" | "IMMEDIATE";

export type EvacuationPointType =
  | "EMERGENCY_EXIT"
  | "REFUGE_AREA"
  | "ASSEMBLY_POINT"
  | "ACCESSIBLE_EXIT"
  | "EMERGENCY_EQUIPMENT";

export type UpdateType = "STATUS_CHANGE" | "OPERATIONAL" | "ASSISTANCE" | "ALL_CLEAR" | "NOTE";

export type RealtimeEventType =
  | "INCIDENT_ACTIVATED"
  | "INCIDENT_UPDATED"
  | "INCIDENT_RESOLVED"
  | "INCIDENT_CANCELLED"
  | "ASSISTANCE_REQUEST_CREATED"
  | "ASSISTANCE_STATUS_CHANGED"
  | "ASSISTANCE_NOTES_ADDED";

export interface HealthResponse {
  status: string;
  service: string;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  violations: { field: string; message: string }[];
}

export interface UserResponse {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
  enabled: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresInMs: number;
  user: UserResponse;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AccessibilityProfileResponse {
  id: number;
  userId: number;
  mobilityNotes: string | null;
  communicationNotes: string | null;
  preferredLanguage: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  requiresDesignatedAssistant: boolean;
  requirements: AccessibilityRequirement[];
  updatedAt: string;
}

export interface AccessibilityProfileRequest {
  mobilityNotes: string | null;
  communicationNotes: string | null;
  preferredLanguage: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  requiresDesignatedAssistant: boolean;
  requirements: AccessibilityRequirement[];
}

export interface BuildingResponse {
  id: number;
  name: string;
  addressLine: string;
  city: string;
  region: string | null;
  postalCode: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string | null;
  evacuationInformation: string | null;
  administratorId: number;
  createdAt: string;
  updatedAt: string;
}

export interface BuildingRequest {
  name: string;
  addressLine: string;
  city: string;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  description?: string | null;
  evacuationInformation?: string | null;
}

export interface FloorResponse {
  id: number;
  buildingId: number;
  floorNumber: number;
  label: string;
  accessibleExitCount: number;
  notes: string | null;
  floorPlanReference: string | null;
}

export interface FloorRequest {
  floorNumber: number;
  label: string;
  accessibleExitCount: number;
  notes?: string | null;
  floorPlanReference?: string | null;
}

export interface EvacuationPointResponse {
  id: number;
  buildingId: number;
  floorId: number | null;
  name: string;
  pointType: EvacuationPointType;
  description: string | null;
  latitude: number | null;
  longitude: number | null;
  wheelchairAccessible: boolean;
  capacity: number | null;
  instructions: string | null;
}

export interface EvacuationPointRequest {
  floorId?: number | null;
  name: string;
  pointType: EvacuationPointType;
  description?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  wheelchairAccessible: boolean;
  capacity?: number | null;
  instructions?: string | null;
}

export interface BuildingDetailResponse {
  building: BuildingResponse;
  floors: FloorResponse[];
  evacuationPoints: EvacuationPointResponse[];
}

export interface BuildingOccupantResponse {
  id: number;
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  floorId: number | null;
  floorLabel: string | null;
  unitLabel: string | null;
  mapX: number | null;
  mapY: number | null;
  requiresDesignatedAssistant: boolean;
  requirements: AccessibilityRequirement[];
  mobilityNotes: string | null;
  communicationNotes: string | null;
  registeredAt: string;
}

export interface AffectedOccupantResponse {
  occupantId: number;
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  unitLabel: string | null;
  floorId: number | null;
  floorLabel: string | null;
  mapX: number | null;
  mapY: number | null;
  requiresDesignatedAssistant: boolean;
  requirements: AccessibilityRequirement[];
  mobilityNotes: string | null;
  communicationNotes: string | null;
  registeredAt: string;
  assistanceRequestId: number | null;
  assistanceStatus: AssistanceStatus | null;
  autoGenerated: boolean;
}

export interface EmergencyIncidentResponse {
  id: number;
  buildingId: number;
  floorId: number | null;
  reportedById: number | null;
  title: string;
  description: string | null;
  incidentType: IncidentType;
  severity: SeverityLevel;
  status: IncidentStatus;
  startedAt: string;
  resolvedAt: string | null;
  cancelledAt: string | null;
  version: number;
  updatedAt: string;
}

export interface EmergencyIncidentDetailResponse {
  incident: EmergencyIncidentResponse;
  updates: IncidentUpdateResponse[];
}

export interface IncidentUpdateResponse {
  id: number;
  incidentId: number;
  authorId: number | null;
  updateType: UpdateType;
  message: string;
  createdAt: string;
}

export interface EmergencyActivationRequest {
  buildingId: number;
  floorId?: number | null;
  title: string;
  description?: string | null;
  incidentType: IncidentType;
  severity: SeverityLevel;
}

export interface IncidentUpdateRequest {
  updateType: UpdateType;
  message: string;
}

export interface AssistanceRequestResponse {
  id: number;
  incidentId: number;
  buildingId: number;
  buildingName: string;
  requesterId: number;
  requesterFirstName: string;
  requesterLastName: string;
  requesterEmail: string;
  requesterPhone: string | null;
  assignedResponderId: number | null;
  assignedResponderName: string | null;
  floorId: number | null;
  floorLabel: string | null;
  evacuationPointId: number | null;
  status: AssistanceStatus;
  priority: PriorityLevel;
  locationNote: string | null;
  notes: string | null;
  autoGenerated: boolean;
  requirements: AccessibilityRequirement[];
  createdAt: string;
  acknowledgedAt: string | null;
  assistanceStartedAt: string | null;
  confirmedAt: string | null;
  resolvedAt: string | null;
  cancelledAt: string | null;
  version: number;
  updatedAt: string;
}

export interface AssistanceRequestCreateRequest {
  floorId?: number | null;
  evacuationPointId?: number | null;
  priority: PriorityLevel;
  locationNote?: string | null;
  notes?: string | null;
  requirements: AccessibilityRequirement[];
}

export interface AssistanceStatusUpdateRequest {
  status: AssistanceStatus;
}

export interface AssistanceNotesUpdateRequest {
  notes: string;
}

export interface BuildingOccupantRequest {
  floorId?: number | null;
  unitLabel?: string | null;
  mapX?: number | null;
  mapY?: number | null;
}

export interface EmergencyIncidentSummaryResponse {
  incidentId: number;
  title: string;
  status: IncidentStatus;
  incidentType: IncidentType;
  severity: SeverityLevel;
  buildingId: number;
  buildingName: string;
  floorId: number | null;
  floorLabel: string | null;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  registeredOccupants: number;
  occupantsRequiringAssistance: number;
  requestsGenerated: number;
  requestsAcknowledged: number;
  requestsCompleted: number;
  requestsOutstanding: number;
  requestsCancelled: number;
  occupants: AffectedOccupantResponse[];
  requests: AssistanceRequestResponse[];
}

export interface RealtimeEvent {
  eventId: string;
  eventType: RealtimeEventType;
  incidentId: number | null;
  buildingId: number | null;
  requestId: number | null;
  requestStatus: AssistanceStatus | null;
  floorLabel: string | null;
  message: string;
  occurredAt: string;
  targetUserId: number | null;
}

export interface AccessibleFormatResponse {
  format: string;
  label: string;
  content: string;
}

export interface AccessibleInstructionsResponse {
  buildingId: number;
  buildingName: string;
  approvedSource: string;
  approvedOnly: boolean;
  generatedLabel: string;
  simplified: string;
  steps: string[];
  audioReadyText: string;
  alternatives: AccessibleFormatResponse[];
  provider: string;
  fallbackUsed: boolean;
  generatedAt: string;
  safetyNotice: string;
}

export interface AiStatusResponse {
  llmConfigured: boolean;
  provider: string;
  model: string | null;
  notice: string;
}

/* -------------------------------------------------------------------------- */
/* Salama Access Intelligent Evacuation Guidance System                            */
/* -------------------------------------------------------------------------- */

export type FloorPlanFileType = "PDF" | "PNG" | "JPG";
export type FloorPlanStatus = "DRAFT" | "PENDING_VERIFICATION" | "APPROVED" | "REJECTED" | "ARCHIVED";
export type NavigationNodeType =
  | "ROOM"
  | "CORRIDOR"
  | "JUNCTION"
  | "EMERGENCY_EXIT"
  | "ACCESSIBLE_EXIT"
  | "REFUGE_AREA"
  | "ASSEMBLY_POINT"
  | "STAIRCASE"
  | "RESTRICTED_AREA";
export type ConnectionType = "CORRIDOR" | "DOORWAY" | "STAIRCASE" | "RAMP" | "REFUGE_CONNECTION" | "LIFT";
export type VerificationStatus = "UNVERIFIED" | "VERIFIED" | "REJECTED";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REVOKED";
export type HazardStatus = "CLEAR" | "UNKNOWN" | "KNOWN_HAZARD" | "BLOCKED";
export type HazardType = "FIRE" | "SMOKE" | "HEAT" | "BLOCKAGE" | "STRUCTURAL" | "UNKNOWN";
export type ProcedureStatus = "DRAFT" | "APPROVED" | "ARCHIVED";
export type ActivationSource =
  | "MANUAL_ADMIN"
  | "SECURITY_REPORT"
  | "USER_REPORT"
  | "SIMULATED_FIRE_ALARM"
  | "IOT_SENSOR";
export type SensorSource =
  | "SECURITY_REPORT"
  | "USER_REPORT"
  | "SIMULATED_FIRE_ALARM"
  | "SIMULATED_SENSOR"
  | "IOT_SENSOR";
export type SensorEventStatus = "RECEIVED" | "VALIDATED" | "REJECTED" | "INCIDENT_CREATED" | "DISCARDED";
export type GuidanceOutcome =
  | "EVACUATE_INDEPENDENTLY"
  | "EVACUATE_WITH_ASSISTANCE"
  | "MOVE_TO_DESIGNATED_REFUGE"
  | "FOLLOW_SHELTER_PROCEDURE"
  | "HUMAN_RESPONSE_REQUIRED";
export type GuidanceSessionStatus =
  | "ACTIVE"
  | "ROUTE_UPDATED"
  | "ASSISTANCE_REQUESTED"
  | "REFUGE_ASSIGNED"
  | "ESCALATED"
  | "COMPLETED"
  | "CANCELLED";
export type LocationProvenance = "LIVE" | "MANUALLY_REPORTED" | "LAST_KNOWN";

export interface FloorPlanResponse {
  id: number;
  floorId: number;
  buildingId: number;
  version: number;
  label: string;
  fileType: FloorPlanFileType;
  contentType: string;
  originalFilename: string;
  fileSize: number;
  coordinateWidth: number;
  coordinateHeight: number;
  pdfPage: number | null;
  contentSha256: string | null;
  status: FloorPlanStatus;
  verificationNotes: string | null;
  approvalNotes: string | null;
  approvedGraphSha256: string | null;
  uploadedById: number | null;
  approvedById: number | null;
  uploadedAt: string;
  verifiedAt: string | null;
  approvedAt: string | null;
  retiredAt: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FloorPlanUploadRequest {
  floorId: number;
  label: string;
  pdfPage?: number | null;
  coordinateWidth: number;
  coordinateHeight: number;
  file: File;
}

export interface FloorPlanVerificationRequest {
  verificationNotes: string;
  checklistConfirmed: boolean;
}

export interface FloorPlanApprovalRequest {
  approvalNotes: string;
}

export interface NavigationNodeRequest {
  evacuationPointId?: number | null;
  label: string;
  nodeType: NavigationNodeType;
  relativeX: number;
  relativeY: number;
  traversable?: boolean | null;
  wheelchairAccessible?: boolean | null;
  stepFree?: boolean | null;
  requiresAssistance?: boolean | null;
  ordinaryLift?: boolean | null;
  verificationStatus?: VerificationStatus | null;
  approvalStatus?: ApprovalStatus | null;
  hazardStatus?: HazardStatus | null;
  description?: string | null;
}

export interface NavigationNodeResponse {
  id: number;
  floorPlanId: number;
  evacuationPointId: number | null;
  label: string;
  nodeType: NavigationNodeType;
  relativeX: number;
  relativeY: number;
  traversable: boolean;
  wheelchairAccessible: boolean;
  stepFree: boolean;
  requiresAssistance: boolean;
  ordinaryLift: boolean;
  verificationStatus: VerificationStatus;
  approvalStatus: ApprovalStatus;
  hazardStatus: HazardStatus;
  description: string | null;
  verifiedAt: string | null;
  approvedAt: string | null;
}

export interface NavigationEdgeRequest {
  fromNodeId: number;
  toNodeId: number;
  distanceMeters: number;
  connectionType: ConnectionType;
  bidirectional?: boolean | null;
  wheelchairAccessible?: boolean | null;
  stepFree?: boolean | null;
  requiresAssistance?: boolean | null;
  ordinaryLift?: boolean | null;
  verificationStatus?: VerificationStatus | null;
  approvalStatus?: ApprovalStatus | null;
  hazardStatus?: HazardStatus | null;
  description?: string | null;
}

export interface NavigationEdgeResponse {
  id: number;
  floorPlanId: number;
  fromNodeId: number;
  toNodeId: number;
  distanceMeters: number;
  connectionType: ConnectionType;
  bidirectional: boolean;
  wheelchairAccessible: boolean;
  stepFree: boolean;
  requiresAssistance: boolean;
  ordinaryLift: boolean;
  verificationStatus: VerificationStatus;
  approvalStatus: ApprovalStatus;
  hazardStatus: HazardStatus;
  description: string | null;
  verifiedAt: string | null;
  approvedAt: string | null;
}

export interface NavigationGraphResponse {
  floorPlan: FloorPlanResponse;
  nodes: NavigationNodeResponse[];
  edges: NavigationEdgeResponse[];
  graphSha256: string | null;
  approvedPlan: boolean;
  safetyNotice: string;
}

export interface ProcedureRequest {
  incidentType: IncidentType;
  sourceReference?: string | null;
  approvedInstructions: string;
  accessibleRoutePolicy?: string | null;
  assistedEvacuationProcedure?: string | null;
  refugeProcedure?: string | null;
  shelterProcedure?: string | null;
  prohibitedActions?: string | null;
  evacuationAllowed?: boolean | null;
}

export interface ProcedureResponse {
  id: number;
  buildingId: number;
  approvedById: number | null;
  incidentType: IncidentType;
  status: ProcedureStatus;
  version: number;
  evacuationAllowed: boolean;
  approvedInstructions: string;
  accessibleRoutePolicy: string | null;
  assistedEvacuationProcedure: string | null;
  refugeProcedure: string | null;
  shelterProcedure: string | null;
  prohibitedActions: string | null;
  sourceReference: string | null;
  contentSha256: string | null;
  approvedAt: string | null;
}

export interface SimulatedFireRequest {
  buildingId: number;
  floorId?: number | null;
  title?: string | null;
  description?: string | null;
  severity?: SeverityLevel | null;
}

export interface SensorEventRequest {
  source: SensorSource;
  eventType: string;
  buildingId: number;
  floorId?: number | null;
  nodeId?: number | null;
  severity?: SeverityLevel | null;
  eventTime?: string | null;
  payloadJson?: string | null;
  createIncident: boolean;
  title?: string | null;
  description?: string | null;
}

export interface SensorEventResponse {
  id: number;
  buildingId: number;
  floorId: number | null;
  incidentId: number | null;
  receivedById: number | null;
  nodeId: number | null;
  source: SensorSource;
  eventType: string;
  status: SensorEventStatus;
  severity: SeverityLevel | null;
  validationNotes: string | null;
  payloadJson: string | null;
  simulated: boolean;
  simulationLabel: string;
  eventTime: string;
  receivedAt: string;
}

export interface HazardRequest {
  incidentId?: number | null;
  floorId: number;
  nodeId?: number | null;
  edgeId?: number | null;
  hazardType: HazardType;
  description?: string | null;
}

export interface HazardEventResponse {
  id: number;
  incidentId: number | null;
  floorId: number;
  nodeId: number | null;
  edgeId: number | null;
  reportedById: number | null;
  hazardType: HazardType;
  status: HazardStatus;
  source: SensorSource;
  simulated: boolean;
  simulationLabel: string;
  description: string | null;
  reportedAt: string;
  clearedAt: string | null;
}

export interface SimulatedActivationResponse {
  incident: EmergencyIncidentResponse;
  activationSource: ActivationSource;
  simulationLabel: string;
  sensorEvent: SensorEventResponse;
  guidanceSessions: GuidanceSessionResponse[];
}

export interface GuidanceStepResponse {
  id: number;
  routeId: number;
  fromNodeId: number;
  toNodeId: number;
  edgeId: number | null;
  stepNumber: number;
  instruction: string;
  distanceMeters: number | null;
  accessible: boolean;
  warnings: string | null;
}

export interface GuidanceRouteResponse {
  id: number;
  sessionId: number;
  floorPlanId: number;
  routeVersion: number;
  status: string;
  totalDistanceMeters: number | null;
  destinationLabel: string | null;
  routeSha256: string | null;
  warnings: string | null;
  calculatedAt: string;
  steps: GuidanceStepResponse[];
}

export interface GuidanceSessionResponse {
  id: number;
  incidentId: number;
  userId: number;
  floorId: number;
  floorPlanId: number;
  startNodeId: number | null;
  targetNodeId: number | null;
  activeRouteId: number | null;
  assistanceRequestId: number | null;
  outcome: GuidanceOutcome;
  status: GuidanceSessionStatus;
  locationProvenance: LocationProvenance;
  decisionReason: string | null;
  ruleId: string | null;
  planSha256: string | null;
  procedureSha256: string | null;
  warnings: string | null;
  lastCalculatedAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  version: number;
  activeRoute: GuidanceRouteResponse | null;
  safetyNotice: string;
}

export interface GuidanceAuditResponse {
  id: number;
  sessionId: number;
  incidentId: number;
  userId: number | null;
  outcome: GuidanceOutcome;
  ruleId: string | null;
  decisionReason: string | null;
  inputSnapshotJson: string | null;
  routeSha256: string | null;
  planSha256: string | null;
  procedureSha256: string | null;
  triggeredBy: string | null;
  decidedAt: string;
}

export interface GuidanceRecalculateRequest {
  reason?: string | null;
}

export interface GuidanceSosRequest {
  provenance?: LocationProvenance | null;
  locationNote?: string | null;
  notes?: string | null;
}
