import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import api from '../../infrastructure/api/api';

interface User {
  id: string | number;
  username: string;
  rol: string;
  [key: string]: any;
}

interface AuthContextProps {
  user: User | null;
  login: (username: string, password: string) => Promise<User | null>;
  logout: () => void;
  loading: boolean;
  showLoader: boolean;
  setShowLoader: (v: boolean) => void;
}

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((d: { msg?: string }) => d.msg)
        .filter(Boolean)
        .join(', ');
    }
    if (error.response?.status === 0 || !error.response) {
      return 'No se pudo conectar con el servidor. ¿Está el backend en ejecución?';
    }
  }
  if (error instanceof Error) return error.message;
  return 'Error al iniciar sesión';
}

function userFromLoginPayload(data: Record<string, unknown>, fallbackUsername: string): User {
  const nested = data.user as Record<string, unknown> | undefined;
  if (nested && typeof nested === 'object') {
    const username =
      (typeof nested.username === 'string' && nested.username) ||
      (typeof nested.email === 'string' && nested.email) ||
      fallbackUsername;
    const id = nested.id ?? nested.user_id ?? username;
    const rol =
      (typeof nested.rol === 'string' && nested.rol) ||
      (typeof nested.role === 'string' && nested.role) ||
      'docente';
    return { ...nested, id, username, rol } as User;
  }

  const hasFlatProfile =
    data.id != null ||
    typeof data.username === 'string' ||
    typeof data.email === 'string';

  if (hasFlatProfile) {
    const username =
      (typeof data.username === 'string' && data.username) ||
      (typeof data.email === 'string' && data.email) ||
      fallbackUsername;
    const id = data.id ?? data.user_id ?? username;
    const rol =
      (typeof data.rol === 'string' && data.rol) ||
      (typeof data.role === 'string' && data.role) ||
      'docente';
    const { access_token: _at, token_type: _tt, user: _u, ...rest } = data;
    return { ...rest, id, username, rol } as User;
  }

  return {
    id: fallbackUsername,
    username: fallbackUsername,
    rol: 'docente',
  };
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showLoader, setShowLoader] = useState<boolean>(false);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('access_token');
    if (storedUser) {
      try {
        if (token) {
          // JWT payloads are base64url-encoded; atob only accepts standard base64
          const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
          const payload = JSON.parse(atob(b64));
          if (payload.exp && payload.exp * 1000 < Date.now()) {
            throw new Error('expired');
          }
        }
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('user');
        localStorage.removeItem('access_token');
      }
    }
    setLoading(false);
  }, []);

  const login = async (username: string, password: string) => {
    const u = username.trim();
    if (!u || !password.trim()) {
      throw new Error('Usuario y contraseña son requeridos');
    }

    try {
      const { data } = await api.post<Record<string, unknown>>('/auth/login', {
        username: u,
        password,
      });

      if (typeof data.access_token === 'string') {
        localStorage.setItem('access_token', data.access_token);
      }

      const nextUser = userFromLoginPayload(data, u);
      setUser(nextUser);
      localStorage.setItem('user', JSON.stringify(nextUser));
      return nextUser;
    } catch (error) {
      setUser(null);
      localStorage.removeItem('user');
      localStorage.removeItem('access_token');
      throw new Error(getApiErrorMessage(error));
    }
  };

  const logout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('access_token');
    window.location.href = '/login';
  };

  const value: AuthContextProps = {
    user,
    login,
    logout,
    loading,
    showLoader,
    setShowLoader,
  };

  const LoadingOverlay = () => (
    showLoader ? (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="w-16 h-16 border-4 border-primario border-t-transparent rounded-full animate-spin" />
      </div>
    ) : null
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F9FAFB]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-gris10 border-t-secundario" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
      <LoadingOverlay />
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
