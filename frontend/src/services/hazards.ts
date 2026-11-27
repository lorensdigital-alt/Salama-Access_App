import { api } from "./api";
import type { HazardEventResponse, HazardRequest } from "../types/domain";

export const hazardService = {
  /** All injections from this UI are simulated; the backend labels them too. */
  async create(payload: HazardRequest): Promise<HazardEventResponse> {
    const { data } = await api.post<HazardEventResponse>("/v1/admin/hazards", payload);
    return data;
  },

  async clear(hazardId: number): Promise<HazardEventResponse> {
    const { data } = await api.post<HazardEventResponse>(`/v1/admin/hazards/${hazardId}/clear`);
    return data;
  },

  async list(): Promise<HazardEventResponse[]> {
    const { data } = await api.get<HazardEventResponse[]>("/v1/admin/hazards");
    return data;
  },
};
