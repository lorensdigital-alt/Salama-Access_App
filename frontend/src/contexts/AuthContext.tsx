import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LoginRequest, RegisterRequest, Role, UserResponse } from "../types/domain";
import { sessionStorageKey } from "../services/api";
import { authService } from "../services/salama-access";

interface AuthContextValue {
  token: string | null;
  user: UserResponse | null;
  role: Role | null;
  status: "loading" | "authenticated" | "anonymous";
  login: (payload: LoginRequest) => Promise<UserResponse>;
  register: (payload: RegisterRequest) => Promise<UserResponse>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(sessionStorageKey));
  const [user, setUser] = useState<UserResponse | null>(null);
  const [hydrating, setHydrating] = useState<boolean>(() => Boolean(localStorage.getItem(sessionStorageKey)));

  const logout = useCallback(() => {
    localStorage.removeItem(sessionStorageKey);
    setToken(null);
    setUser(null);
    setHydrating(false);
  }, []);

  useEffect(() => {
    const storedToken = localStorage.getItem(sessionStorageKey);
    if (!storedToken) {
      setHydrating(false);
      return;
    }

    let cancelled = false;
    authService
      .me()
      .then((nextUser) => {
        if (!cancelled) {
          setUser(nextUser);
          setToken(storedToken);
        }
      })
      .catch(() => {
        if (!cancelled) {
          logout();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHydrating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [logout]);

  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener("salama-access:unauthorized", onUnauthorized);
    return () => window.removeEventListener("salama-access:unauthorized", onUnauthorized);
  }, [logout]);

  const login = useCallback(async (payload: LoginRequest) => {
    const response = await authService.login(payload);
    localStorage.setItem(sessionStorageKey, response.token);
    setToken(response.token);
    setUser(response.user);
    setHydrating(false);
    return response.user;
  }, []);

  const register = useCallback(
    async (payload: RegisterRequest) => {
      await authService.register(payload);
      return login({ email: payload.email, password: payload.password });
    },
    [login],
  );

  const refreshUser = useCallback(async () => {
    const nextUser = await authService.me();
    setUser(nextUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      role: user?.role ?? null,
      status: hydrating && token ? "loading" : user ? "authenticated" : "anonymous",
      login,
      register,
      logout,
      refreshUser,
    }),
    [hydrating, login, logout, refreshUser, token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
