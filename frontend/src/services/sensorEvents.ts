import { api } from "./api";
import type {
  SensorEventRequest,
  SensorEventResponse,
  SimulatedActivationResponse,
  SimulatedFireRequest,
} from "../types/domain";

export const sensorService = {
  /** Every activation through this method is visibly labelled SIMULATED by the API. */
  async simulatedFire(payload: SimulatedFireRequest): Promise<SimulatedActivationResponse> {
    const { data } = await api.post<SimulatedActivationResponse>(
      "/v1/emergencies/simulated-fire",
      payload,
    );
    return data;
  },

  async intake(payload: SensorEventRequest): Promise<SensorEventResponse> {
    const { data } = await api.post<SensorEventResponse>("/v1/sensor-events", payload);
    return data;
  },

  async forIncident(incidentId: number): Promise<SensorEventResponse[]> {
    const { data } = await api.get<SensorEventResponse[]>(`/v1/emergencies/${incidentId}/sensor-events`);
    return data;
  },
};
