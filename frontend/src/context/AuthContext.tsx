import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getCurrentUser, logoutUser } from "../api/auth.api";
import type { User } from "../types/auth";
import { AuthContext } from "./auth-context";

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("access_token")
  );
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(localStorage.getItem("access_token"))
  );

  const clearSession = useCallback(() => {
    localStorage.removeItem("access_token");
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem("access_token");
    if (!activeToken) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const me = await getCurrentUser();
      setUser(me);
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getCurrentUser()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession();
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, clearSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, [clearSession]);

  const login = async (newToken: string) => {
    localStorage.setItem("access_token", newToken);
    setToken(newToken);
    setIsLoading(true);
    try {
      const me = await getCurrentUser();
      setUser(me);
    } catch {
      clearSession();
      throw new Error("Failed to load user profile");
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      if (localStorage.getItem("access_token")) {
        await logoutUser();
      }
    } catch {
      // Ignore network errors on stateless logout
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isLoading,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === "admin",
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
