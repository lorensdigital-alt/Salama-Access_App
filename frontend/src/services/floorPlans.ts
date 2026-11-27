import { api } from "./api";
import type {
  FloorPlanApprovalRequest,
  FloorPlanResponse,
  FloorPlanUploadRequest,
  FloorPlanVerificationRequest,
} from "../types/domain";

export interface FloorPlanFile {
  url: string;
  contentType: string;
  revoke: () => void;
}

export const floorPlanService = {
  async upload(payload: FloorPlanUploadRequest): Promise<FloorPlanResponse> {
    const form = new FormData();
    form.append("floorId", String(payload.floorId));
    form.append("label", payload.label);
    if (payload.pdfPage !== null && payload.pdfPage !== undefined) {
      form.append("pdfPage", String(payload.pdfPage));
    }
    form.append("coordinateWidth", String(payload.coordinateWidth));
    form.append("coordinateHeight", String(payload.coordinateHeight));
    form.append("file", payload.file);
    const { data } = await api.post<FloorPlanResponse>("/v1/admin/floor-plans", form);
    return data;
  },

  async get(planId: number): Promise<FloorPlanResponse> {
    const { data } = await api.get<FloorPlanResponse>(`/v1/floor-plans/${planId}`);
    return data;
  },

  async forFloor(floorId: number): Promise<FloorPlanResponse[]> {
    const { data } = await api.get<FloorPlanResponse[]>(`/v1/floors/${floorId}/floor-plans`);
    return data;
  },

  /**
   * The file endpoint is authenticated, so an <img src="/api/..."> would not
   * carry the bearer token. Fetch a blob and hand the caller an object URL.
   */
  async file(planId: number): Promise<FloorPlanFile> {
    const response = await api.get<Blob>(`/v1/floor-plans/${planId}/file`, { responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    const contentType = String(response.headers["content-type"] ?? "application/octet-stream");
    return { url, contentType, revoke: () => URL.revokeObjectURL(url) };
  },

  async verify(planId: number, payload: FloorPlanVerificationRequest): Promise<FloorPlanResponse> {
    const { data } = await api.post<FloorPlanResponse>(`/v1/admin/floor-plans/${planId}/verify`, payload);
    return data;
  },

  async approve(planId: number, payload: FloorPlanApprovalRequest): Promise<FloorPlanResponse> {
    const { data } = await api.post<FloorPlanResponse>(`/v1/admin/floor-plans/${planId}/approve`, payload);
    return data;
  },
};
