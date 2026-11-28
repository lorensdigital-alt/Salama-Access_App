import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type TextScale = 100 | 125 | 150 | 175;

export interface AccessibilitySettings {
  textScale: TextScale;
  highContrast: boolean;
  reduceMotion: boolean;
  largeTargets: boolean;
}

interface AccessibilitySettingsContextValue {
  settings: AccessibilitySettings;
  update: (patch: Partial<AccessibilitySettings>) => void;
  reset: () => void;
}

const STORAGE_KEY = "salama-access.accessibility.settings";

const defaultSettings: AccessibilitySettings = {
  textScale: 100,
  highContrast: false,
  reduceMotion: false,
  largeTargets: false,
};

const AccessibilitySettingsContext = createContext<AccessibilitySettingsContextValue | null>(null);

function preferredSettings(): AccessibilitySettings {
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return { ...defaultSettings, reduceMotion: prefersReducedMotion };
}

function loadSettings(): AccessibilitySettings {
  if (typeof window === "undefined") {
    return preferredSettings();
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return preferredSettings();
    }
    const parsed = JSON.parse(stored) as Partial<AccessibilitySettings>;
    return {
      textScale: [100, 125, 150, 175].includes(Number(parsed.textScale))
        ? (Number(parsed.textScale) as TextScale)
        : defaultSettings.textScale,
      highContrast: typeof parsed.highContrast === "boolean" ? parsed.highContrast : defaultSettings.highContrast,
      reduceMotion:
        typeof parsed.reduceMotion === "boolean" ? parsed.reduceMotion : preferredSettings().reduceMotion,
      largeTargets:
        typeof parsed.largeTargets === "boolean" ? parsed.largeTargets : defaultSettings.largeTargets,
    };
  } catch {
    return preferredSettings();
  }
}

export function AccessibilitySettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(loadSettings);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textScale = String(settings.textScale);
    root.dataset.highContrast = String(settings.highContrast);
    root.dataset.reduceMotion = String(settings.reduceMotion);
    root.dataset.largeTargets = String(settings.largeTargets);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage can be disabled; the current session still applies the settings.
    }
  }, [settings]);

  const update = useCallback((patch: Partial<AccessibilitySettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);
  const reset = useCallback(() => setSettings(preferredSettings()), []);
  const value = useMemo(() => ({ settings, update, reset }), [settings, update, reset]);

  return <AccessibilitySettingsContext.Provider value={value}>{children}</AccessibilitySettingsContext.Provider>;
}

export function useAccessibilitySettings(): AccessibilitySettingsContextValue {
  const context = useContext(AccessibilitySettingsContext);
  if (!context) {
    throw new Error("useAccessibilitySettings must be used within AccessibilitySettingsProvider");
  }
  return context;
}
