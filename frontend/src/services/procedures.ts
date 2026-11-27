import { api } from "./api";
import type { ProcedureRequest, ProcedureResponse } from "../types/domain";

export const procedureService = {
  async list(buildingId: number): Promise<ProcedureResponse[]> {
    const { data } = await api.get<ProcedureResponse[]>(`/v1/admin/buildings/${buildingId}/procedures`);
    return data;
  },

  async create(buildingId: number, payload: ProcedureRequest): Promise<ProcedureResponse> {
    const { data } = await api.post<ProcedureResponse>(`/v1/admin/buildings/${buildingId}/procedures`, payload);
    return data;
  },

  async update(buildingId: number, procedureId: number, payload: ProcedureRequest): Promise<ProcedureResponse> {
    const { data } = await api.put<ProcedureResponse>(
      `/v1/admin/buildings/${buildingId}/procedures`,
      payload,
      { params: { procedureId } },
    );
    return data;
  },

  async approve(procedureId: number): Promise<ProcedureResponse> {
    const { data } = await api.post<ProcedureResponse>(`/v1/admin/procedures/${procedureId}/approve`);
    return data;
  },
};
