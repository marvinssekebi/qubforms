import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  qk,
  type AuthSession,
  type LoginInput,
  type SignupInput,
} from "@qub/shared";
import { api, setAccessToken } from "@/lib/api";

interface AuthContextValue {
  session: AuthSession | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<AuthSession>;
  signup: (input: SignupInput) => Promise<AuthSession>;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  // Bootstrapping: GET /me will 401 with no token, which the API client turns
  // into a refresh attempt using the httpOnly cookie. If that succeeds the
  // user is restored; otherwise they're treated as logged out.
  const { data, isLoading } = useQuery({
    queryKey: qk.me(),
    queryFn: async () => {
      const s = await api.get<AuthSession>("/me");
      setAccessToken(s.accessToken);
      return s;
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const applySession = React.useCallback(
    (s: AuthSession) => {
      setAccessToken(s.accessToken);
      queryClient.setQueryData(qk.me(), s);
      return s;
    },
    [queryClient],
  );

  const login = React.useCallback(
    async (input: LoginInput) => applySession(await api.post<AuthSession>("/auth/login", input)),
    [applySession],
  );

  const signup = React.useCallback(
    async (input: SignupInput) =>
      applySession(await api.post<AuthSession>("/auth/signup", input)),
    [applySession],
  );

  const logout = React.useCallback(async () => {
    await api.post("/auth/logout").catch(() => undefined);
    setAccessToken(null);
    queryClient.setQueryData(qk.me(), null);
    queryClient.clear();
  }, [queryClient]);

  const value = React.useMemo<AuthContextValue>(
    () => ({ session: data ?? null, isLoading, login, signup, logout }),
    [data, isLoading, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
