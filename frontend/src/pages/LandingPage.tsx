import {
  Accessibility,
  Activity,
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  ClipboardList,
  Ear,
  Eye,
  HeartPulse,
  Keyboard,
  MapPin,
  Radio,
  ShieldCheck,
  Siren,
  Users,
  Volume2,
  Waypoints,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { useHealth } from "../hooks/useHealth";
import { cn } from "../utils/cn";

const steps = [
  {
    icon: Accessibility,
    title: "Share what helps",
    description:
      "Create a private accessibility profile with mobility, communication, alerting, and assistance preferences.",
  },
  {
    icon: MapPin,
    title: "Register your building",
    description:
      "Connect to an approved building so your emergency view includes verified exits, refuge areas, and instructions.",
  },
  {
    icon: Siren,
    title: "Request help in context",
    description:
      "During an active incident, one SOS request carries your location, priority, and requirements to responders.",
  },
  {
    icon: CheckCircle2,
    title: "Track the response",
    description:
      "Follow acknowledgement, assistance in progress, and confirmation with a timestamped record you can trust.",
  },
];

const accessibilityFeatures = [
  { icon: Keyboard, title: "Keyboard first", text: "Every workflow can be completed without a mouse, with visible focus." },
  { icon: Volume2, title: "Screen-reader ready", text: "Semantic landmarks, labelled controls, and live status announcements." },
  { icon: Eye, title: "High contrast", text: "Deep navy, white surfaces, and reserved emergency red keep meaning clear." },
  { icon: Ear, title: "Alert preferences", text: "Audio, visual, vibration, and simplified-instruction needs are explicit." },
  { icon: Accessibility, title: "Large targets", text: "Comfortable controls and responsive layouts for mobile and motor access." },
  { icon: Activity, title: "Reduced motion", text: "Animation respects the operating system's reduced-motion preference." },
];

const institutionBenefits = [
  {
    icon: Building2,
    title: "One source of truth",
    text: "Publish approved evacuation information, floor references, exits, refuge areas, and assembly points.",
  },
  {
    icon: ClipboardList,
    title: "Auditable assistance",
    text: "Every request records priority, requirements, timestamps, and the responder who owns it.",
  },
  {
    icon: Radio,
    title: "Coordinated response",
    text: "Responders see a unified queue across pending, acknowledged, in-progress, and confirmed assistance.",
  },
  {
    icon: ShieldCheck,
    title: "Role-scoped access",
    text: "Individuals, administrators, and responders each get the data and controls appropriate to their role.",
  },
];

export function LandingPage() {
  const health = useHealth();
  const healthLabel =
    health.status === "loading" ? "Checking API" : health.status === "up" ? "API online" : "API offline";

  return (
    <div className="overflow-hidden bg-[#f7f9fc]">
      <section className="relative">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[linear-gradient(180deg,#eef4ff_0%,rgba(247,249,252,0)_100%)]"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.04fr_0.96fr] lg:items-center lg:px-8 lg:pb-28 lg:pt-20">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="teal" dot>
                Inclusive emergency response
              </Badge>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs font-semibold",
                  health.status === "up" ? "text-emerald-700" : health.status === "down" ? "text-red-700" : "text-slate-500",
                )}
                role="status"
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    health.status === "up" ? "bg-emerald-500" : health.status === "down" ? "bg-red-500" : "bg-slate-400",
                  )}
                  aria-hidden="true"
                />
                {healthLabel}
              </span>
            </div>

            <h1 className="mt-6 max-w-2xl text-4xl font-bold leading-[1.06] tracking-tight text-[#0b1f3a] sm:text-5xl lg:text-6xl">
              Every person deserves a{" "}
              <span className="relative whitespace-nowrap text-[#0f766e]">
                safe way out
                <svg
                  className="absolute -bottom-1 left-0 w-full text-teal-300"
                  viewBox="0 0 240 12"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M3 9c56-7 130-8 234-4" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>
              .
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
              Salama Access connects people with accessibility needs, building teams, and responders so assistance is specific,
              coordinated, and accountable — not improvised during the worst moment.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0b1f3a] px-6 py-3 text-base font-semibold text-white shadow-lg shadow-slate-900/10 transition hover:bg-[#123f8f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
              >
                Create your safety profile
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-900 shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
              >
                Sign in
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Free individual accounts
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Accessible by design
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
                No route guessing
              </span>
            </div>
          </div>

          <div className="relative" aria-label="Preview of the Salama Access command center">
            <div className="absolute -inset-4 rounded-[2rem] bg-[#123f8f]/5 blur-2xl" aria-hidden="true" />
            <div className="relative rounded-[1.75rem] border border-slate-200 bg-white p-3 shadow-2xl shadow-slate-900/10">
              <div className="rounded-2xl bg-[#0b1f3a] p-5 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-teal-300">Active incident</p>
                    <p className="mt-1 text-lg font-bold">Smoke on level 2</p>
                  </div>
                  <span className="relative flex h-3 w-3" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-red-400" />
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-white/5 p-3">
                    <p className="text-slate-400">Building</p>
                    <p className="mt-0.5 font-semibold">Harbor Hall</p>
                  </div>
                  <div className="rounded-xl bg-white/5 p-3">
                    <p className="text-slate-400">Severity</p>
                    <p className="mt-0.5 font-semibold text-amber-300">High</p>
                  </div>
                </div>
              </div>

              <div className="mt-3 rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">Assistance request</p>
                  <Badge tone="warning" dot>
                    Pending
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-slate-600">Outside room 204 · Level 2</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                    Wheelchair evacuation
                  </span>
                  <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                    Visual alerts
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Assigned to R. Chen
                  </span>
                  <span>12:24:08</span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  { label: "Pending", value: "4", tone: "bg-amber-50 text-amber-900" },
                  { label: "In progress", value: "2", tone: "bg-teal-50 text-teal-900" },
                  { label: "Confirmed", value: "7", tone: "bg-emerald-50 text-emerald-900" },
                ].map((item) => (
                  <div key={item.label} className={cn("rounded-xl p-3 text-center", item.tone)}>
                    <p className="text-xl font-bold">{item.value}</p>
                    <p className="text-[11px] font-semibold">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -bottom-5 -left-4 hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:block">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <HeartPulse className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">Person confirmed safe</p>
                  <p className="text-xs text-slate-500">Timestamped and auditable</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
          {[
            {
              icon: Siren,
              title: "The gap is real",
              text: "Generic evacuation plans do not account for mobility, sensory, or communication needs.",
            },
            {
              icon: Waypoints,
              title: "Context gets lost",
              text: "Requirements are often trapped in forms or conversations nobody can access during an incident.",
            },
            {
              icon: Radio,
              title: "Coordination needs a record",
              text: "Responders need priority, location, and status without asking the same questions twice.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#123f8f]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-bold text-slate-950">{title}</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 bg-[#f7f9fc]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0f766e]">How Salama Access works</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0b1f3a] sm:text-4xl">
              A clear path from preparation to confirmation.
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Salama Access does not generate unverified routes. It organizes the approved information people already trust —
              and makes it usable under pressure.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {steps.map(({ icon: Icon, title, description }, index) => (
              <article key={title} className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className="absolute right-5 top-5 text-4xl font-bold text-slate-100" aria-hidden="true">
                  0{index + 1}
                </span>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-slate-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0f766e]">Accessibility is the product</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0b1f3a] sm:text-4xl">
              Designed for people, not for a dashboard screenshot.
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              The interface follows WCAG 2.2 AA principles where practical: strong contrast, visible focus, semantic
              structure, large controls, and motion that yields to user preference.
            </p>
            <div className="mt-6 rounded-2xl border border-teal-200 bg-teal-50 p-5">
              <p className="flex items-center gap-2 text-sm font-bold text-teal-950">
                <BellRing className="h-4 w-4" aria-hidden="true" />
                Requirements travel with the request
              </p>
              <p className="mt-2 text-sm leading-6 text-teal-900">
                Responders see the same mobility, alerting, and communication needs that the individual configured — even
                if the profile changes later.
              </p>
            </div>
          </div>

          <div id="accessibility" className="grid gap-3 sm:grid-cols-2">
            {accessibilityFeatures.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-slate-200 bg-[#f9fbfd] p-4">
                <Icon className="h-5 w-5 text-[#0f766e]" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-slate-950">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="institutions" className="scroll-mt-24 bg-[#f7f9fc]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0f766e]">For institutions</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0b1f3a] sm:text-4xl">
                Make preparedness visible and operationally useful.
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Building teams publish approved evacuation information and keep floor-level accessibility context current.
                Responders get a queue that reflects the real incident.
              </p>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#123f8f] hover:underline"
              >
                Access your organization workspace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {institutionBenefits.map(({ icon: Icon, title, text }) => (
                <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#123f8f]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-slate-950">{title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-slate-600">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#0b1f3a]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-300">Start with your needs</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Build a profile once. Use it when it matters.
              </h2>
              <p className="mt-3 text-base leading-7 text-slate-300">
                Individual accounts are free. Administrators and responders are provisioned by their organization.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-400 px-6 py-3 text-base font-bold text-[#062d2a] transition hover:bg-teal-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Create an account
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/30 px-6 py-3 text-base font-semibold text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
