import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AccessibilitySettingsProvider } from "./contexts/AccessibilitySettingsContext";
import { AuthProvider } from "./contexts/AuthContext";
import { RealtimeProvider } from "./contexts/RealtimeContext";
import { ToastProvider } from "./contexts/ToastContext";
import "./index.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Root element was not found");
}

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <AccessibilitySettingsProvider>
        <AuthProvider>
          <ToastProvider>
            <RealtimeProvider>
              <App />
            </RealtimeProvider>
          </ToastProvider>
        </AuthProvider>
      </AccessibilitySettingsProvider>
    </BrowserRouter>
  </StrictMode>,
);
