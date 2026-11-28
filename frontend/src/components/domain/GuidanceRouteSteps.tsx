import { Accessibility, AlertTriangle, Footprints } from "lucide-react";
import type { GuidanceRouteResponse } from "../../types/domain";
import { splitWarnings } from "../../utils/format";
import { Badge } from "../ui/Badge";

/** Text-first route display. The list, not the map, is the authoritative instruction. */
export function GuidanceRouteSteps({ route }: { route: GuidanceRouteResponse | null }) {
  if (!route) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950" role="status">
        No calculated route is available. Follow official procedures and wait for a qualified responder. Salama Access does
        not invent an unverified path.
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="guidance-route-steps">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="info">Route version {route.routeVersion}</Badge>
        {route.destinationLabel ? <Badge tone="teal">Destination: {route.destinationLabel}</Badge> : null}
        {route.totalDistanceMeters !== null ? (
          <Badge tone="neutral">{Math.round(route.totalDistanceMeters)} m estimated</Badge>
        ) : null}
      </div>

      <ol className="space-y-3" aria-label="Numbered evacuation steps">
        {route.steps.length === 0 ? (
          <li className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            No step-by-step route is available. Follow official procedures and staff instructions.
          </li>
        ) : (
          route.steps.map((step) => (
            <li key={step.id} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#123f8f] text-base font-black text-white"
                aria-hidden="true"
              >
                {step.stepNumber}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold leading-7 text-slate-950 sm:text-lg">{step.instruction}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {step.distanceMeters !== null ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                      <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                      About {Math.round(step.distanceMeters)} m
                    </span>
                  ) : null}
                  {step.accessible ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-800">
                      <Accessibility className="h-3.5 w-3.5" aria-hidden="true" />
                      Step-free
                    </span>
                  ) : null}
                </div>
                {splitWarnings(step.warnings).map((warning) => (
                  <p key={warning} className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-red-800">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {warning}
                  </p>
                ))}
              </div>
            </li>
          ))
        )}
      </ol>
    </div>
  );
}
