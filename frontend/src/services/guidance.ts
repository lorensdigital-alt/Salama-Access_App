import { api } from "./api";
import type {
  GuidanceAuditResponse,
  GuidanceRecalculateRequest,
  GuidanceSessionResponse,
  GuidanceSosRequest,
} from "../types/domain";

export const guidanceService = {
  async session(sessionId: number): Promise<GuidanceSessionResponse> {
    const { data } = await api.get<GuidanceSessionResponse>(`/v1/guidance/sessions/${sessionId}`);
    return data;
  },

  async forIncident(incidentId: number): Promise<GuidanceSessionResponse[]> {
    const { data } = await api.get<GuidanceSessionResponse[]>(
      `/v1/emergencies/${incidentId}/guidance-sessions`,
    );
    return data;
  },

  async responderQueue(): Promise<GuidanceSessionResponse[]> {
    const { data } = await api.get<GuidanceSessionResponse[]>("/v1/responder/guidance-sessions");
    return data;
  },

  async recalculate(sessionId: number, payload: GuidanceRecalculateRequest): Promise<GuidanceSessionResponse> {
    const { data } = await api.post<GuidanceSessionResponse>(
      `/v1/guidance/sessions/${sessionId}/recalculate`,
      payload,
    );
    return data;
  },

  async sos(sessionId: number, payload: GuidanceSosRequest): Promise<GuidanceSessionResponse> {
    const { data } = await api.post<GuidanceSessionResponse>(
      `/v1/guidance/sessions/${sessionId}/sos`,
      payload,
    );
    return data;
  },

  async audit(sessionId: number): Promise<GuidanceAuditResponse[]> {
    const { data } = await api.get<GuidanceAuditResponse[]>(`/v1/guidance/sessions/${sessionId}/audit`);
    return data;
  },
};
