import { setAuthTokenGetter } from "@workspace/api-client-react";
import type { User } from "@workspace/api-client-react";
import { useEffect, useState } from "react";

const TOKEN_KEY = "access_token";
const REFRESH_TOKEN_KEY = "refresh_token";
const USER_KEY = "user";

export function setTokens(accessToken: string, refreshToken: string, user: User) {
  localStorage.setItem(TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  // Notify other tabs
  window.dispatchEvent(new Event("auth-change"));
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event("auth-change"));
}

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getUser(): User | null {
  const userStr = localStorage.getItem(USER_KEY);
  if (!userStr) return null;
  try {
    return JSON.parse(userStr) as User;
  } catch {
    return null;
  }
}

// Automatic token refresh: intercepts 401s and retries with a new access token
let _refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await fetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });

    if (!res.ok) {
      clearTokens();
      return null;
    }

    const data = await res.json();
    localStorage.setItem(TOKEN_KEY, data.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken);
    window.dispatchEvent(new Event("auth-change"));
    return data.accessToken as string;
  } catch {
    clearTokens();
    return null;
  }
}

// Token getter with automatic refresh on expiry
async function getTokenWithRefresh(): Promise<string | null> {
  const token = getAccessToken();
  if (!token) return null;

  // Decode JWT to check expiry (without verifying signature)
  try {
    const [, payload] = token.split(".");
    const decoded = JSON.parse(atob(payload));
    const expiresAt = decoded.exp * 1000;
    const now = Date.now();

    // Refresh if token expires within 60 seconds
    if (expiresAt - now < 60_000) {
      if (!_refreshPromise) {
        _refreshPromise = refreshAccessToken().finally(() => {
          _refreshPromise = null;
        });
      }
      return _refreshPromise;
    }
  } catch {
    // If we can't decode, just return the token as-is
  }

  return token;
}

setAuthTokenGetter(getTokenWithRefresh);

export function useAuth() {
  const [user, setUserState] = useState<User | null>(getUser());

  useEffect(() => {
    const handleChange = () => {
      setUserState(getUser());
    };

    window.addEventListener("auth-change", handleChange);
    window.addEventListener("storage", handleChange);
    return () => {
      window.removeEventListener("auth-change", handleChange);
      window.removeEventListener("storage", handleChange);
    };
  }, []);

  return { user, isAuthenticated: !!user };
}
