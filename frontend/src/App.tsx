import { Route, Routes } from "react-router-dom";
import { ProtectedRoute, RoleHomeRedirect } from "./components/ProtectedRoute";
import { AppLayout } from "./layouts/AppLayout";
import { AuthLayout, PublicLayout } from "./layouts/PublicLayout";
import { AdminDashboard } from "./pages/AdminDashboard";
import { BuildingDetailPage } from "./pages/BuildingDetailPage";
import { BuildingsPage } from "./pages/BuildingsPage";
import { EmergencyDetailPage } from "./pages/EmergencyDetailPage";
import { FloorPlanEditorPage } from "./pages/FloorPlanEditorPage";
import { GuidancePage } from "./pages/GuidancePage";
import { IndividualDashboard } from "./pages/IndividualDashboard";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { MapPage } from "./pages/MapPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProfilePage } from "./pages/ProfilePage";
import { RegisterPage } from "./pages/RegisterPage";
import { ResponderDashboard } from "./pages/ResponderDashboard";
import { ResponderGuidancePage } from "./pages/ResponderGuidancePage";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route
        path="login"
        element={
          <AuthLayout>
            <LoginPage />
          </AuthLayout>
        }
      />
      <Route
        path="register"
        element={
          <AuthLayout>
            <RegisterPage />
          </AuthLayout>
        }
      />

      <Route
        path="app"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<RoleHomeRedirect />} />
        <Route
          path="individual"
          element={
            <ProtectedRoute roles={["INDIVIDUAL"]}>
              <IndividualDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin"
          element={
            <ProtectedRoute roles={["ADMIN"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="responder"
          element={
            <ProtectedRoute roles={["ADMIN", "RESPONDER"]}>
              <ResponderDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="responder/guidance"
          element={
            <ProtectedRoute roles={["ADMIN", "RESPONDER"]}>
              <ResponderGuidancePage />
            </ProtectedRoute>
          }
        />
        <Route path="buildings" element={<BuildingsPage />} />
        <Route path="buildings/:id" element={<BuildingDetailPage />} />
        <Route
          path="admin/buildings/:buildingId/floor-plans/:planId/editor"
          element={
            <ProtectedRoute roles={["ADMIN"]}>
              <FloorPlanEditorPage />
            </ProtectedRoute>
          }
        />
        <Route path="emergencies/:id" element={<EmergencyDetailPage />} />
        <Route
          path="emergencies/:incidentId/guidance/:sessionId"
          element={
            <ProtectedRoute>
              <GuidancePage />
            </ProtectedRoute>
          }
        />
        <Route path="map" element={<MapPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      {/* Required top-level aliases. They reuse the same guards and app shell. */}
      <Route
        path="/admin/buildings/:buildingId/floor-plans/:planId/editor"
        element={
          <ProtectedRoute roles={["ADMIN"]}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<FloorPlanEditorPage />} />
      </Route>
      <Route
        path="/emergencies/:incidentId/guidance/:sessionId"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<GuidancePage />} />
      </Route>
      <Route
        path="/responder/guidance"
        element={
          <ProtectedRoute roles={["ADMIN", "RESPONDER"]}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ResponderGuidancePage />} />
      </Route>
    </Routes>
  );
}
