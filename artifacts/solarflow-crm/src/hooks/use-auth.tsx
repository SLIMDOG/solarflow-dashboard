import { createContext, useContext, ReactNode, useEffect, useState } from "react";
import { useGetMe, User, LoginRequest, useLogin, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (data: LoginRequest) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem("sf_token"));
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const { data: user, isLoading, isError } = useGetMe({
    query: {
      enabled: !!token,
      retry: false,
    }
  });

  const loginMutation = useLogin();

  useEffect(() => {
    if (isError) {
      localStorage.removeItem("sf_token");
      setToken(null);
    }
  }, [isError]);

  const login = async (data: LoginRequest) => {
    const response = await loginMutation.mutateAsync({ data });
    localStorage.setItem("sf_token", response.token);
    setToken(response.token);
    queryClient.setQueryData(getGetMeQueryKey(), response.user);
    setLocation("/dashboard");
  };

  const logout = () => {
    localStorage.removeItem("sf_token");
    setToken(null);
    queryClient.clear();
    setLocation("/login");
  };

  return (
    <AuthContext.Provider
      value={{
        user: user || null,
        isLoading: isLoading && !!token,
        isAuthenticated: !!user,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
