import { BellRing, Radio, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRealtime } from "../../contexts/RealtimeContext";
import type { RealtimeEvent } from "../../types/domain";
import { cn } from "../../utils/cn";
import { formatTime } from "../../utils/format";
import {
  REALTIME_EVENT_LABELS,
  describeRealtimeEvent,
  isUrgentRealtimeEvent,
  realtimeTone,
  type NotificationTone,
} from "../../utils/notifications";

const toneClasses: Record<NotificationTone, string> = {
  danger: "border-red-300 bg-red-50 text-red-950",
  info: "border-blue-300 bg-blue-50 text-blue-950",
  teal: "border-teal-300 bg-teal-50 text-teal-950",
  success: "border-emerald-300 bg-emerald-50 text-emerald-950",
  neutral: "border-slate-300 bg-white text-slate-900",
};

const dotClasses: Record<NotificationTone, string> = {
  danger: "bg-red-600",
  info: "bg-blue-600",
  teal: "bg-teal-600",
  success: "bg-emerald-600",
  neutral: "bg-slate-500",
};

/**
 * Global, accessible realtime notification surface. The visible cards are
 * visual only; separate ARIA live regions carry the text announcement. If the
 * WebSocket disconnects, polling on each page continues to refresh data.
 */
export function RealtimeNotifications() {
  const { events, connection } = useRealtime();
  const [visible, setVisible] = useState<RealtimeEvent[]>([]);
  const [announcement, setAnnouncement] = useState<{ text: string; urgent: boolean } | null>(null);
  const lastSeen = useRef<string | null>(null);

  useEffect(() => {
    const latest = events[0];
    if (!latest || latest.eventId === lastSeen.current) {
      return;
    }
    lastSeen.current = latest.eventId;
    setVisible((current) => [latest, ...current.filter((event) => event.eventId !== latest.eventId)].slice(0, 3));
    setAnnouncement({ text: describeRealtimeEvent(latest), urgent: isUrgentRealtimeEvent(latest) });
  }, [events]);

  const urgentText = announcement?.urgent ? announcement.text : "";
  const politeText = announcement && !announcement.urgent ? announcement.text : "";

  return (
    <>
      <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="true">
        {urgentText}
      </div>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {politeText}
      </div>
      <p className="sr-only">
        Realtime notification channel is {connection === "connected" ? "connected" : "unavailable; polling remains active"}
        .
      </p>

      <div
        className="pointer-events-none fixed right-4 top-20 z-40 flex w-[min(92vw,25rem)] flex-col gap-2 sm:top-16"
        aria-label="Live emergency notifications"
      >
        {visible.map((event) => {
          const tone = realtimeTone(event.eventType);
          return (
            <div
              key={event.eventId}
              className={cn(
                "pointer-events-auto rounded-2xl border p-3.5 shadow-xl shadow-slate-900/10",
                toneClasses[tone],
              )}
            >
              <div className="flex items-start gap-3">
                <span className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", dotClasses[tone])} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold">{REALTIME_EVENT_LABELS[event.eventType]}</p>
                    <span className="text-[11px] font-semibold opacity-70">{formatTime(event.occurredAt)}</span>
                  </div>
                  <p className="mt-1 text-sm leading-6">{event.message}</p>
                  {event.floorLabel ? (
                    <p className="mt-1 text-xs font-semibold opacity-80">Affected floor: {event.floorLabel}</p>
                  ) : null}
                  <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide opacity-70">
                    <Radio className="h-3 w-3" aria-hidden="true" />
                    {connection === "connected" ? "Realtime alert" : "Delivered by fallback refresh"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVisible((current) => current.filter((item) => item.eventId !== event.eventId))}
                  className="rounded-lg p-1 opacity-60 hover:bg-white/60 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
                  aria-label={`Dismiss ${REALTIME_EVENT_LABELS[event.eventType]} notification`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
        {visible.length === 0 && connection !== "connected" ? (
          <div className="pointer-events-auto inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm">
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            Realtime channel unavailable · polling active
          </div>
        ) : null}
      </div>
    </>
  );
}
