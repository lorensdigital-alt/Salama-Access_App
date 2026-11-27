import { useEffect, useState } from "react";
import axios from "axios";
import { api } from "../services/api";
import type { HealthResponse } from "../types/domain";

export type HealthState =
  | { status: "loading" }
  | { status: "up"; service: string }
  | { status: "down" };

export function useHealth(): HealthState {
  const [state, setState] = useState<HealthState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<HealthResponse>("/health", { signal: controller.signal })
      .then((response) => setState({ status: "up", service: response.data.service }))
      .catch((error: unknown) => {
        if (axios.isCancel(error)) {
          return;
        }
        setState({ status: "down" });
      });
    return () => controller.abort();
  }, []);

  return state;
}
