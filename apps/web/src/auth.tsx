import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { api, clearTokens, getToken, setTokens } from "./api";

export interface User {
  id: string;
  name: string;
  email: string;
  role: "STUDENT" | "INSTRUCTOR" | "ADMIN";
}

interface AuthCtx {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string, role: string) => Promise<User>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) return setReady(true);
    api("GET", "/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => clearTokens())
      .finally(() => setReady(true));
  }, []);

  const finish = (r: any) => {
    setTokens(r.accessToken, r.refreshToken);
    setUser(r.user);
    return r.user as User;
  };

  return (
    <Ctx.Provider
      value={{
        user,
        ready,
        login: async (email, password) => finish(await api("POST", "/auth/login", { email, password })),
        register: async (name, email, password, role) =>
          finish(await api("POST", "/auth/register", { name, email, password, role })),
        logout: () => {
          clearTokens();
          setUser(null);
        },
      }}
    >
      {children}
    </Ctx.Provider>
  );
}