import axios, { AxiosError } from "axios";
import type { ApiErrorResponse } from "../types/domain";

const TOKEN_KEY = "salama-access.token";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 20_000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? "";
      const isAuthAttempt = url.includes("/v1/auth/login") || url.includes("/v1/auth/register");
      if (!isAuthAttempt) {
        localStorage.removeItem(TOKEN_KEY);
        window.dispatchEvent(new Event("salama-access:unauthorized"));
      }
    }
    return Promise.reject(error);
  },
);

export const sessionStorageKey = TOKEN_KEY;

export function getApiErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    return "Something went wrong. Please try again.";
  }

  if (!error.response) {
    return "The Salama Access API is unreachable. Check that the backend is running.";
  }

  const data = error.response.data as Partial<ApiErrorResponse> | undefined;
  if (data?.violations?.length) {
    return data.violations.map((violation) => `${violation.field}: ${violation.message}`).join(", ");
  }
  if (data?.message) {
    return data.message;
  }
  if (error.response.status === 403) {
    return "You do not have permission to perform this action.";
  }
  return `Request failed (${error.response.status}).`;
}

export function getFieldErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error)) {
    return {};
  }
  const data = error.response?.data as Partial<ApiErrorResponse> | undefined;
  const result: Record<string, string> = {};
  for (const violation of data?.violations ?? []) {
    if (!result[violation.field]) {
      result[violation.field] = violation.message;
    }
  }
  return result;
}

export function isNotFound(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
}

export type { AxiosError };
