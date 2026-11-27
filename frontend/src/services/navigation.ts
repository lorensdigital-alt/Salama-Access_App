import { api } from "./api";
import type {
  NavigationEdgeRequest,
  NavigationEdgeResponse,
  NavigationGraphResponse,
  NavigationNodeRequest,
  NavigationNodeResponse,
} from "../types/domain";

export const navigationService = {
  async graph(floorId: number): Promise<NavigationGraphResponse> {
    const { data } = await api.get<NavigationGraphResponse>(`/v1/floors/${floorId}/navigation-graph`);
    return data;
  },

  async createNode(planId: number, payload: NavigationNodeRequest): Promise<NavigationNodeResponse> {
    const { data } = await api.post<NavigationNodeResponse>(
      `/v1/admin/floor-plans/${planId}/nodes`,
      payload,
    );
    return data;
  },

  async updateNode(nodeId: number, payload: NavigationNodeRequest): Promise<NavigationNodeResponse> {
    const { data } = await api.put<NavigationNodeResponse>(`/v1/admin/nodes/${nodeId}`, payload);
    return data;
  },

  async deleteNode(nodeId: number): Promise<void> {
    await api.delete(`/v1/admin/nodes/${nodeId}`);
  },

  async createEdge(planId: number, payload: NavigationEdgeRequest): Promise<NavigationEdgeResponse> {
    const { data } = await api.post<NavigationEdgeResponse>(
      `/v1/admin/floor-plans/${planId}/edges`,
      payload,
    );
    return data;
  },

  async updateEdge(edgeId: number, payload: NavigationEdgeRequest): Promise<NavigationEdgeResponse> {
    const { data } = await api.put<NavigationEdgeResponse>(`/v1/admin/edges/${edgeId}`, payload);
    return data;
  },

  async deleteEdge(edgeId: number): Promise<void> {
    await api.delete(`/v1/admin/edges/${edgeId}`);
  },
};
