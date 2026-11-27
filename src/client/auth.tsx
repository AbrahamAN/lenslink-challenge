import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { LoginInput, PublicUser, SignupInput } from "../shared/auth";
import { api } from "./api";

type Auth = {
  user: PublicUser | null;
  login: (input: LoginInput) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined = not yet known, so pages never flash the logged-out state.
  const [user, setUser] = useState<PublicUser | null | undefined>(undefined);

  useEffect(() => {
    api<{ user: PublicUser | null }>("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null));
  }, []);

  if (user === undefined) return <p className="p-4 text-slate-500">Loading…</p>;

  const authenticate = async (path: string, body: unknown) => {
    const data = await api<{ user: PublicUser }>(path, { method: "POST", body });
    setUser(data.user);
  };

  const auth: Auth = {
    user,
    login: (input) => authenticate("/auth/login", input),
    signup: (input) => authenticate("/auth/signup", input),
    logout: async () => {
      await api("/auth/logout", { method: "POST" });
      setUser(null);
    },
  };

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}
