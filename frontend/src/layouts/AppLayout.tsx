import {
  Activity,
  Building2,
  Home,
  LogOut,
  Map,
  Menu,
  Radio,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Brand } from "../components/Brand";
import { AccessibilitySettingsButton } from "../components/domain/AccessibilitySettingsButton";
import { RealtimeNotifications } from "../components/domain/RealtimeNotifications";
import { Avatar } from "../components/ui/Page";
import { useAuth } from "../contexts/AuthContext";
import { emergencyService } from "../services/salama-access";
import { cn } from "../utils/cn";
import { ROLE_META } from "../utils/domain";

const navItems = [
  { to: "/app/individual", label: "My safety", icon: Home, roles: ["INDIVIDUAL"] },
  { to: "/app/admin", label: "Overview", icon: Home, roles: ["ADMIN"] },
  { to: "/app/responder", label: "Command center", icon: Radio, roles: ["ADMIN", "RESPONDER"] },
  { to: "/app/responder/guidance", label: "Guidance queue", icon: Radio, roles: ["ADMIN", "RESPONDER"] },
  { to: "/app/buildings", label: "Buildings", icon: Building2, roles: ["INDIVIDUAL", "ADMIN", "RESPONDER"] },
  { to: "/app/map", label: "Operations map", icon: Map, roles: ["INDIVIDUAL", "ADMIN", "RESPONDER"] },
  { to: "/app/profile", label: "Accessibility profile", icon: UserRound, roles: ["INDIVIDUAL", "ADMIN", "RESPONDER"] },
];

export function AppLayout() {
  const { user, role, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeIncidents, setActiveIncidents] = useState<number | null>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      emergencyService
        .active()
        .then((incidents) => {
          if (!cancelled) {
            setActiveIncidents(incidents.length);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setActiveIncidents(null);
          }
        });
    };
    load();
    const timer = window.setInterval(load, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (!user) {
    return null;
  }

  const visibleNav = navItems.filter((item) => role && item.roles.includes(role));
  const roleMeta = ROLE_META[user.role];

  const sidebar = (
    <div className="flex h-full flex-col bg-[#0b1f3a] text-slate-100">
      <div className="flex items-center justify-between px-5 py-5">
        <Brand to="/app" variant="light" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-2 text-slate-300 hover:bg-white/10 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mx-4 mb-6 rounded-xl border border-white/10 bg-white/5 p-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-300">{roleMeta.label}</p>
        <p className="mt-1 truncate text-sm font-semibold text-white">
          {user.firstName} {user.lastName}
        </p>
        <p className="truncate text-xs text-slate-400">{user.email}</p>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3">
        {visibleNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300",
                isActive ? "bg-white text-[#0b1f3a] shadow-sm" : "text-slate-300 hover:bg-white/10 hover:text-white",
              )
            }
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        {activeIncidents !== null && activeIncidents > 0 ? (
          <NavLink
            to={role === "INDIVIDUAL" ? "/app/individual" : "/app/responder"}
            className="mb-4 flex items-center gap-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2.5 text-sm font-semibold text-red-100 hover:bg-red-500/20"
          >
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-400" />
            </span>
            {activeIncidents} active {activeIncidents === 1 ? "incident" : "incidents"}
          </NavLink>
        ) : null}
        <button
          type="button"
          onClick={() => {
            logout();
            window.location.replace("/");
          }}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
        >
          <LogOut className="h-5 w-5" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f8fb]">
      <RealtimeNotifications />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-[#0b1f3a] focus:shadow-xl"
      >
        Skip to main content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[86%] max-w-xs shadow-2xl">{sidebar}</aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-slate-200 p-2.5 text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f] lg:hidden"
                aria-label="Open navigation"
                aria-expanded={mobileOpen}
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="hidden sm:block">
                <p className="text-xs font-medium text-slate-500">Salama Access operations</p>
                <p className="text-sm font-bold text-slate-900">{roleMeta.description}</p>
              </div>
              <Brand to="/app" size="sm" className="sm:hidden" />
            </div>
            <div className="flex items-center gap-3">
              <AccessibilitySettingsButton compact />
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 sm:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Secure session
              </span>
              <div className="flex items-center gap-2">
                <Avatar firstName={user.firstName} lastName={user.lastName} size="sm" />
                <span className="hidden text-sm font-semibold text-slate-900 md:block">
                  {user.firstName} {user.lastName}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main id="main-content" className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>

        <footer className="border-t border-slate-200 px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>Salama Access · Every person deserves a safe way out.</span>
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Emergency data is live from the Salama Access API
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
