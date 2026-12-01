"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getToken, setToken, clearToken } from "./auth";
import { call, UnauthorizedError } from "./api";

type AuthContextValue = {
  authed: boolean;
  checking: boolean;
  login: (password: string) => Promise<boolean>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// `demo` comes from the server (DEMO_MODE): the demo has no password, so
// it starts logged in and never logs out.
export function AuthProvider({ children, demo = false }: { children: ReactNode; demo?: boolean }) {
  const [authed, setAuthed] = useState(demo);
  const [checking, setChecking] = useState(!demo);

  useEffect(() => {
    if (demo) return;
    // One-time hydration from localStorage; unavailable during SSR, so it
    // can only happen after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAuthed(!!getToken());
    setChecking(false);
  }, [demo]);

  async function login(password: string) {
    setToken(password.trim());
    try {
      await call("verify", {});
      setAuthed(true);
      return true;
    } catch (err) {
      clearToken();
      setAuthed(false);
      if (err instanceof UnauthorizedError) return false;
      throw err;
    }
  }

  function logout() {
    if (demo) return;
    clearToken();
    setAuthed(false);
  }

  return (
    <AuthContext.Provider value={{ authed, checking, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
