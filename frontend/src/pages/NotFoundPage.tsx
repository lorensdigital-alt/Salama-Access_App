import { ArrowLeft, Compass, Home } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";

export function NotFoundPage() {
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:py-28">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#123f8f]" aria-hidden="true">
        <Compass className="h-8 w-8" />
      </span>
      <Badge tone="neutral" className="mt-5">
        404 · Page not found
      </Badge>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">This path does not exist.</h1>
      <p className="mt-3 max-w-lg text-base leading-7 text-slate-600">
        The page may have moved, or the link may be incomplete. Your Salama Access dashboard and building information are still
        available.
      </p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <Link
          to="/"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0b1f3a] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#123f8f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
        >
          <Home className="h-5 w-5" aria-hidden="true" />
          Back to Salama Access
        </Link>
        <Link
          to="/login"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-900 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          Sign in
        </Link>
      </div>
    </section>
  );
}
