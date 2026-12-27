import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError } from "../lib/api";
import { siweLogin, siweLogout } from "../lib/auth";
import { getConnectedAddress, hasInjectedWallet, onAccountsChanged } from "../lib/wallet";

interface AuthState {
  /** Address reported by the injected wallet, independent of SIWE session state. */
  walletAddress: string | undefined;
  /** Address confirmed by a successful SIWE verify — gates admin/task-create actions. */
  sessionAddress: string | undefined;
  hasWallet: boolean;
  loading: boolean;
  error: string | undefined;
  authNotLive: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [walletAddress, setWalletAddress] = useState<string>();
  const [sessionAddress, setSessionAddress] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [authNotLive, setAuthNotLive] = useState(false);

  useEffect(() => {
    getConnectedAddress().then(setWalletAddress).catch(() => undefined);
    return onAccountsChanged((accounts) => setWalletAddress(accounts[0]));
  }, []);

  const login = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await siweLogin();
      setSessionAddress(result.address);
      setWalletAddress(result.address);
      setAuthNotLive(false);
    } catch (err) {
      if (err instanceof ApiError && err.notLive) {
        setAuthNotLive(true);
        setError("SIWE auth endpoints aren't live yet — session gating disabled.");
      } else {
        setError(err instanceof Error ? err.message : "Login failed.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setLoading(true);
    try {
      await siweLogout();
    } catch {
      // best-effort — clear local state regardless
    } finally {
      setSessionAddress(undefined);
      setLoading(false);
    }
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      walletAddress,
      sessionAddress,
      hasWallet: hasInjectedWallet(),
      loading,
      error,
      authNotLive,
      login,
      logout,
    }),
    [walletAddress, sessionAddress, loading, error, authNotLive, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
