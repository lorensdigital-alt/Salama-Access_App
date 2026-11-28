import { ArrowRight, Accessibility, HeartHandshake, LockKeyhole } from "lucide-react";
import { Link, Outlet } from "react-router-dom";
import { Brand } from "../components/Brand";
import { AccessibilitySettingsButton } from "../components/domain/AccessibilitySettingsButton";
import { useAuth } from "../contexts/AuthContext";
import { homePathForRole } from "../utils/domain";
import type { ReactNode } from "react";

const year = new Date().getFullYear();

export function PublicLayout() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-[#f7f9fc]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-[#0b1f3a] focus:shadow-xl"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Brand />
          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-700 md:flex" aria-label="Marketing navigation">
            <a className="rounded-lg px-1 py-2 hover:text-[#123f8f]" href="#how-it-works">
              How it works
            </a>
            <a className="rounded-lg px-1 py-2 hover:text-[#123f8f]" href="#accessibility">
              Accessibility
            </a>
            <a className="rounded-lg px-1 py-2 hover:text-[#123f8f]" href="#institutions">
              For institutions
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <AccessibilitySettingsButton compact />
            {user ? (
              <Link
                to={homePathForRole(user.role)}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0b1f3a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#123f8f]"
              >
                Open dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 sm:block">
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0b1f3a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#123f8f]"
                >
                  Get started
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main-content">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-[#0b1f3a] text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="md:col-span-2">
            <Brand variant="light" />
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-400">
              Every person deserves a safe way out. Salama Access helps individuals, building teams, and responders coordinate
              accessible emergency assistance.
            </p>
            <div className="mt-5 flex flex-wrap gap-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Accessibility className="h-4 w-4 text-teal-300" aria-hidden="true" />
                WCAG 2.2 AA focused
              </span>
              <span className="inline-flex items-center gap-1.5">
                <LockKeyhole className="h-4 w-4 text-teal-300" aria-hidden="true" />
                JWT-secured API
              </span>
            </div>
          </div>
          <FooterColumn title="Platform">
            <a href="#how-it-works">How it works</a>
            <a href="#accessibility">Accessibility</a>
            <a href="#institutions">For institutions</a>
            <Link to="/register">Create account</Link>
          </FooterColumn>
          <FooterColumn title="Access">
            <Link to="/login">Sign in</Link>
            <Link to="/register">Individual account</Link>
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
              Admin and responder accounts are provisioned by your organization.
            </span>
          </FooterColumn>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span>© {year} Salama Access. All rights reserved.</span>
            <span>In an immediate life-threatening emergency, call your local emergency number.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-white">{title}</h2>
      <div className="mt-4 flex flex-col gap-3 text-sm [&>a]:w-fit [&>a:hover]:text-white [&>a]:transition">{children}</div>
    </div>
  );
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
        <div className="relative hidden overflow-hidden bg-[#0b1f3a] p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, white 1px, transparent 0), linear-gradient(120deg, transparent 40%, #2dd4bf 140%)",
              backgroundSize: "28px 28px, 100% 100%",
            }}
            aria-hidden="true"
          />
          <div className="relative">
            <Brand to="/" variant="light" />
            <div className="mt-20 max-w-md">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-teal-300">Salama Access access</p>
              <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight">
                Help that knows what you need before you ask.
              </h1>
              <p className="mt-5 text-base leading-7 text-slate-300">
                Your accessibility requirements travel with your assistance request, so responders can act with context
                instead of guesswork.
              </p>
            </div>
          </div>
          <div className="relative grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-2xl font-bold text-teal-300">3 roles</p>
              <p className="mt-1 text-sm text-slate-300">Individuals, administrators, and responders</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-2xl font-bold text-teal-300">1 shared record</p>
              <p className="mt-1 text-sm text-slate-300">Requirements, building context, and status in one place</p>
            </div>
          </div>
        </div>
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-2 px-5 py-4 lg:hidden">
            <Brand />
            <div className="flex items-center gap-2">
              <AccessibilitySettingsButton compact />
              <Link to="/" className="text-sm font-semibold text-slate-600 hover:text-[#123f8f]">
                Back to site
              </Link>
            </div>
          </div>
          <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
            <div className="w-full max-w-md">{children}</div>
          </div>
          <div className="px-5 pb-6 text-center text-xs text-slate-500">
            In an immediate life-threatening emergency, call your local emergency number.
          </div>
        </div>
      </div>
    </div>
  );
}
