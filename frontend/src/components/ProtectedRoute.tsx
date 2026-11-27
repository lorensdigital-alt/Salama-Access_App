import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { homePathForRole } from "../utils/domain";
import { Brand } from "./Brand";
import { Spinner, UnauthorizedState } from "./ui/Feedback";
import type { Role } from "../types/domain";

export function ProtectedRoute({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f6f8fb]">
        <Brand />
        <div className="flex items-center gap-2 text-sm font-medium text-slate-600" role="status">
          <Spinner />
          Restoring your secure session…
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="min-h-screen bg-[#f6f8fb] px-4 py-16">
        <UnauthorizedState />
        <div className="mt-6 text-center">
          <a href={homePathForRole(user.role)} className="text-sm font-semibold text-[#123f8f] hover:underline">
            Return to your dashboard
          </a>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function RoleHomeRedirect() {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={homePathForRole(user.role)} replace />;
}
