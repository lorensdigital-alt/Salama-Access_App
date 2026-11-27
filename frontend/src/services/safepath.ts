import { api } from "./api";
import type {
  AccessibleInstructionsResponse,
  AccessibilityProfileRequest,
  AccessibilityProfileResponse,
  AiStatusResponse,
  AssistanceNotesUpdateRequest,
  AssistanceRequestCreateRequest,
  AssistanceRequestResponse,
  AssistanceStatus,
  AuthResponse,
  BuildingDetailResponse,
  BuildingOccupantRequest,
  BuildingOccupantResponse,
  BuildingRequest,
  BuildingResponse,
  EmergencyActivationRequest,
  EmergencyIncidentDetailResponse,
  EmergencyIncidentResponse,
  EmergencyIncidentSummaryResponse,
  EvacuationPointRequest,
  EvacuationPointResponse,
  FloorRequest,
  FloorResponse,
  HealthResponse,
  IncidentStatus,
  IncidentUpdateRequest,
  IncidentUpdateResponse,
  LoginRequest,
  RegisterRequest,
  UserResponse,
} from "../types/domain";

export const authService = {
  async login(payload: LoginRequest): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>("/v1/auth/login", payload);
    return data;
  },
  async register(payload: RegisterRequest): Promise<UserResponse> {
    const { data } = await api.post<UserResponse>("/v1/auth/register", payload);
    return data;
  },
  async me(): Promise<UserResponse> {
    const { data } = await api.get<UserResponse>("/v1/auth/me");
    return data;
  },
};

export const healthService = {
  async get(): Promise<HealthResponse> {
    const { data } = await api.get<HealthResponse>("/health");
    return data;
  },
};

export const aiService = {
  /**
   * The endpoint reads the approved instruction from the building record; the
   * browser cannot supply arbitrary instruction text or an API key.
   */
  async accessibleInstructions(buildingId: number): Promise<AccessibleInstructionsResponse> {
    const { data } = await api.post<AccessibleInstructionsResponse>(
      `/v1/accessible-instructions/buildings/${buildingId}`,
    );
    return data;
  },
  async status(): Promise<AiStatusResponse> {
    const { data } = await api.get<AiStatusResponse>("/v1/accessible-instructions/status");
    return data;
  },
};

export const profileService = {
  async mine(): Promise<AccessibilityProfileResponse> {
    const { data } = await api.get<AccessibilityProfileResponse>("/v1/accessibility-profiles/me");
    return data;
  },
  async create(payload: AccessibilityProfileRequest): Promise<AccessibilityProfileResponse> {
    const { data } = await api.post<AccessibilityProfileResponse>("/v1/accessibility-profiles", payload);
    return data;
  },
  async update(payload: AccessibilityProfileRequest): Promise<AccessibilityProfileResponse> {
    const { data } = await api.put<AccessibilityProfileResponse>("/v1/accessibility-profiles/me", payload);
    return data;
  },
  async remove(): Promise<void> {
    await api.delete("/v1/accessibility-profiles/me");
  },
};

export const buildingService = {
  async list(): Promise<BuildingResponse[]> {
    const { data } = await api.get<BuildingResponse[]>("/v1/buildings");
    return data;
  },
  async detail(id: number): Promise<BuildingDetailResponse> {
    const { data } = await api.get<BuildingDetailResponse>(`/v1/buildings/${id}`);
    return data;
  },
  async create(payload: BuildingRequest): Promise<BuildingResponse> {
    const { data } = await api.post<BuildingResponse>("/v1/buildings", payload);
    return data;
  },
  async update(id: number, payload: BuildingRequest): Promise<BuildingResponse> {
    const { data } = await api.put<BuildingResponse>(`/v1/buildings/${id}`, payload);
    return data;
  },
  async addFloor(buildingId: number, payload: FloorRequest): Promise<FloorResponse> {
    const { data } = await api.post<FloorResponse>(`/v1/buildings/${buildingId}/floors`, payload);
    return data;
  },
  async addEvacuationPoint(buildingId: number, payload: EvacuationPointRequest): Promise<EvacuationPointResponse> {
    const { data } = await api.post<EvacuationPointResponse>(
      `/v1/buildings/${buildingId}/evacuation-points`,
      payload,
    );
    return data;
  },
  async updateEvacuationPoint(
    buildingId: number,
    pointId: number,
    payload: EvacuationPointRequest,
  ): Promise<EvacuationPointResponse> {
    const { data } = await api.put<EvacuationPointResponse>(
      `/v1/buildings/${buildingId}/evacuation-points/${pointId}`,
      payload,
    );
    return data;
  },
  async deleteEvacuationPoint(buildingId: number, pointId: number): Promise<void> {
    await api.delete(`/v1/buildings/${buildingId}/evacuation-points/${pointId}`);
  },
  async myBuildings(): Promise<BuildingResponse[]> {
    const { data } = await api.get<BuildingResponse[]>("/v1/users/me/buildings");
    return data;
  },
  async registerOccupant(buildingId: number, payload: BuildingOccupantRequest): Promise<BuildingOccupantResponse> {
    const { data } = await api.post<BuildingOccupantResponse>(
      `/v1/buildings/${buildingId}/occupants/me`,
      payload,
    );
    return data;
  },
  async unregisterOccupant(buildingId: number): Promise<void> {
    await api.delete(`/v1/buildings/${buildingId}/occupants/me`);
  },
  async occupants(buildingId: number): Promise<BuildingOccupantResponse[]> {
    const { data } = await api.get<BuildingOccupantResponse[]>(`/v1/buildings/${buildingId}/occupants`);
    return data;
  },
};

export const emergencyService = {
  async active(): Promise<EmergencyIncidentResponse[]> {
    const { data } = await api.get<EmergencyIncidentResponse[]>("/v1/emergencies/active");
    return data;
  },
  async history(status?: IncidentStatus): Promise<EmergencyIncidentResponse[]> {
    const { data } = await api.get<EmergencyIncidentResponse[]>("/v1/emergencies", {
      params: status ? { status } : undefined,
    });
    return data;
  },
  async detail(id: number): Promise<EmergencyIncidentDetailResponse> {
    const { data } = await api.get<EmergencyIncidentDetailResponse>(`/v1/emergencies/${id}`);
    return data;
  },
  async activate(payload: EmergencyActivationRequest): Promise<EmergencyIncidentResponse> {
    const { data } = await api.post<EmergencyIncidentResponse>("/v1/emergencies", payload);
    return data;
  },
  async resolve(id: number): Promise<EmergencyIncidentResponse> {
    const { data } = await api.patch<EmergencyIncidentResponse>(`/v1/emergencies/${id}/resolve`);
    return data;
  },
  async cancel(id: number): Promise<EmergencyIncidentResponse> {
    const { data } = await api.patch<EmergencyIncidentResponse>(`/v1/emergencies/${id}/cancel`);
    return data;
  },
  async addUpdate(id: number, payload: IncidentUpdateRequest): Promise<IncidentUpdateResponse> {
    const { data } = await api.post<IncidentUpdateResponse>(`/v1/emergencies/${id}/updates`, payload);
    return data;
  },
  async summary(id: number): Promise<EmergencyIncidentSummaryResponse> {
    const { data } = await api.get<EmergencyIncidentSummaryResponse>(`/v1/emergencies/${id}/summary`);
    return data;
  },
};

export const assistanceService = {
  async create(incidentId: number, payload: AssistanceRequestCreateRequest): Promise<AssistanceRequestResponse> {
    const { data } = await api.post<AssistanceRequestResponse>(
      `/v1/emergencies/${incidentId}/assistance-requests`,
      payload,
    );
    return data;
  },
  async mine(): Promise<AssistanceRequestResponse[]> {
    const { data } = await api.get<AssistanceRequestResponse[]>("/v1/assistance-requests/me");
    return data;
  },
  async all(status?: AssistanceStatus): Promise<AssistanceRequestResponse[]> {
    const { data } = await api.get<AssistanceRequestResponse[]>("/v1/assistance-requests", {
      params: status ? { status } : undefined,
    });
    return data;
  },
  async pending(): Promise<AssistanceRequestResponse[]> {
    const { data } = await api.get<AssistanceRequestResponse[]>("/v1/assistance-requests/pending");
    return data;
  },
  async get(id: number): Promise<AssistanceRequestResponse> {
    const { data } = await api.get<AssistanceRequestResponse>(`/v1/assistance-requests/${id}`);
    return data;
  },
  async acknowledge(id: number): Promise<AssistanceRequestResponse> {
    const { data } = await api.patch<AssistanceRequestResponse>(`/v1/assistance-requests/${id}/acknowledge`);
    return data;
  },
  async updateStatus(id: number, status: AssistanceStatus): Promise<AssistanceRequestResponse> {
    const { data } = await api.patch<AssistanceRequestResponse>(`/v1/assistance-requests/${id}/status`, {
      status,
    });
    return data;
  },
  async addNotes(id: number, notes: string): Promise<AssistanceRequestResponse> {
    const payload: AssistanceNotesUpdateRequest = { notes };
    const { data } = await api.patch<AssistanceRequestResponse>(`/v1/assistance-requests/${id}/notes`, payload);
    return data;
  },
};
