import type { RealtimeEvent, RealtimeEventType } from "../types/domain";
import { formatEnumLabel } from "./format";

export const REALTIME_EVENT_LABELS: Record<RealtimeEventType, string> = {
  INCIDENT_ACTIVATED: "Emergency activated",
  INCIDENT_UPDATED: "Incident update",
  INCIDENT_RESOLVED: "Incident resolved",
  INCIDENT_CANCELLED: "Incident cancelled",
  ASSISTANCE_REQUEST_CREATED: "Individual assistance request",
  ASSISTANCE_STATUS_CHANGED: "Assistance status",
  ASSISTANCE_NOTES_ADDED: "Responder note",
};

export type NotificationTone = "danger" | "info" | "teal" | "success" | "neutral";

export function realtimeTone(type: RealtimeEventType): NotificationTone {
  switch (type) {
    case "INCIDENT_ACTIVATED":
    case "INCIDENT_CANCELLED":
      return "danger";
    case "INCIDENT_RESOLVED":
      return "success";
    case "ASSISTANCE_REQUEST_CREATED":
    case "ASSISTANCE_STATUS_CHANGED":
      return "teal";
    case "INCIDENT_UPDATED":
      return "info";
    default:
      return "neutral";
  }
}

export function isUrgentRealtimeEvent(event: RealtimeEvent): boolean {
  return (
    event.eventType === "INCIDENT_ACTIVATED" ||
    event.eventType === "INCIDENT_CANCELLED" ||
    event.eventType === "ASSISTANCE_STATUS_CHANGED"
  );
}

export function describeRealtimeEvent(event: RealtimeEvent): string {
  const label = REALTIME_EVENT_LABELS[event.eventType];
  const status = event.requestStatus ? ` Status: ${formatEnumLabel(event.requestStatus)}.` : "";
  const floor = event.floorLabel ? ` Floor: ${event.floorLabel}.` : "";
  return `${label}. ${event.message}${status}${floor}`;
}
