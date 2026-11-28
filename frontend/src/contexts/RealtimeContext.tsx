import { Client, type IMessage } from "@stomp/stompjs";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { sessionStorageKey } from "../services/api";
import type { RealtimeEvent, RealtimeEventType } from "../types/domain";
import { useAuth } from "./AuthContext";

export type RealtimeConnection = "disconnected" | "connecting" | "connected";

interface RealtimeContextValue {
  events: RealtimeEvent[];
  connection: RealtimeConnection;
  clear: () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);
const MAX_EVENTS = 40;

function resolveWebSocketUrl(): string {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured) {
    return configured;
  }

  // A relative API base must stay on the browser's current host so the STOMP
  // handshake travels through the same Vite proxy/tunnel as HTTP requests.
  const base = import.meta.env.VITE_API_BASE_URL || "/api";
  const url = new URL(base, window.location.origin);
  url.protocol = url.protocol === "https:" || url.protocol === "wss:" ? "wss:" : "ws:";
  url.pathname = "/ws";
  url.search = "";
  url.hash = "";
  return url.toString();
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [events, setEvents] = useState<RealtimeEvent[]>([]);
  const [connection, setConnection] = useState<RealtimeConnection>("disconnected");

  useEffect(() => {
    setEvents([]);
    if (!user) {
      setConnection("disconnected");
      return;
    }

    const token = localStorage.getItem(sessionStorageKey);
    if (!token) {
      setConnection("disconnected");
      return;
    }

    setConnection("connecting");
    const client = new Client({
      brokerURL: resolveWebSocketUrl(),
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5_000,
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      onConnect: () => {
        setConnection("connected");
        const isIncidentLevel = (type: RealtimeEventType) =>
          type === "INCIDENT_ACTIVATED" ||
          type === "INCIDENT_UPDATED" ||
          type === "INCIDENT_RESOLVED" ||
          type === "INCIDENT_CANCELLED";
        const shouldShow = (event: RealtimeEvent): boolean => {
          // Administrators and responders see every notification.
          if (user?.role === "ADMIN" || user?.role === "RESPONDER") {
            return true;
          }
          // Occupants see their own assistance notifications (after acknowledgment)
          // and all emergency-level notifications broadcast to everyone.
          if (event.targetUserId === user.id) {
            return true;
          }
          if (event.targetUserId === null && isIncidentLevel(event.eventType)) {
            return true;
          }
          return false;
        };
        client.subscribe("/topic/emergencies", (message: IMessage) => {
          let payload: RealtimeEvent;
          try {
            payload = JSON.parse(message.body) as RealtimeEvent;
          } catch {
            return;
          }
          if (!payload?.eventId || !payload?.eventType) {
            return;
          }
          if (!shouldShow(payload)) {
            return;
          }
          setEvents((current) => {
            if (current.some((event) => event.eventId === payload.eventId)) {
              return current;
            }
            return [payload, ...current].slice(0, MAX_EVENTS);
          });
        });
      },
      onDisconnect: () => setConnection("disconnected"),
      onWebSocketClose: () => setConnection("disconnected"),
      onWebSocketError: () => setConnection("disconnected"),
      onStompError: () => setConnection("disconnected"),
    });

    client.activate();
    return () => {
      setConnection("disconnected");
      void client.deactivate();
    };
  }, [user?.id, user?.role]);

  const value = useMemo<RealtimeContextValue>(
    () => ({ events, connection, clear: () => setEvents([]) }),
    [connection, events],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeContextValue {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error("useRealtime must be used within RealtimeProvider");
  }
  return context;
}
