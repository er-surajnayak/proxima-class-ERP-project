"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Content,
  Header,
  HeaderGlobalAction,
  HeaderGlobalBar,
  HeaderName,
  HeaderNavigation,
  HeaderMenuItem,
  InlineLoading,
  InlineNotification,
  Theme,
} from "@carbon/react";
import { ArrowLeft, Locked, Logout } from "@carbon/icons-react";
import {
  fetchParentDashboard,
  loginParent,
  ParentApiError,
} from "@/lib/parent-api";
import type { ParentAttendanceDashboardResponse } from "@/types/parent-attendance";
import ParentAttendanceDashboard from "./ParentAttendanceDashboard";
import ParentLoginView from "./ParentLoginView";

const TOKEN_STORAGE_KEY = "proxima_parent_token";

export default function ParentPortalShell() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [dashboard, setDashboard] =
    useState<ParentAttendanceDashboardResponse | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const loadDashboardForToken = useCallback(async (authToken: string) => {
    const data = await fetchParentDashboard(authToken);
    setDashboard(data);
    setSessionError(null);
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const savedToken =
        typeof window !== "undefined"
          ? window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
          : null;
      if (!savedToken) {
        if (active) setIsInitializing(false);
        return;
      }

      try {
        await loadDashboardForToken(savedToken);
        if (active) setToken(savedToken);
      } catch {
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      } finally {
        if (active) setIsInitializing(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadDashboardForToken]);

  const handleLogin = async (username: string, password: string) => {
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const loginRes = await loginParent(username, password);
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, loginRes.access_token);
      setToken(loginRes.access_token);
      await loadDashboardForToken(loginRes.access_token);
    } catch (err) {
      setLoginError(
        err instanceof ParentApiError
          ? err.message
          : "Unable to authenticate parent account."
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRefresh = async () => {
    if (!token) return;
    setIsRefreshing(true);
    try {
      await loadDashboardForToken(token);
    } catch (err) {
      setSessionError(
        err instanceof ParentApiError
          ? err.message
          : "Failed to refresh attendance records."
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleLogout = () => {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setDashboard(null);
    setLoginError(null);
    setSessionError(null);
  };

  return (
    <Theme theme="g10" className="parent-carbon-root">
      <Header aria-label="Proxima Class ERP Parent Portal">
        <HeaderName href="/parent" prefix="Proxima Class ERP">
          Parent Attendance Portal
        </HeaderName>
        <HeaderNavigation aria-label="Portal Navigation">
          <HeaderMenuItem as={Link} href="/">
            All Portals
          </HeaderMenuItem>
          {dashboard && (
            <HeaderMenuItem isCurrentPage href="/parent">
              {dashboard.ward.name} ({dashboard.ward.usn})
            </HeaderMenuItem>
          )}
        </HeaderNavigation>
        <HeaderGlobalBar>
          <HeaderGlobalAction
            aria-label="Read-only parent access"
            tooltipAlignment="end"
          >
            <Locked size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction
            aria-label="Back to portal selector"
            tooltipAlignment="end"
            onClick={() => router.push("/")}
          >
            <ArrowLeft size={20} />
          </HeaderGlobalAction>
          {dashboard && (
            <HeaderGlobalAction
              aria-label="Sign out"
              tooltipAlignment="end"
              onClick={handleLogout}
            >
              <Logout size={20} />
            </HeaderGlobalAction>
          )}
        </HeaderGlobalBar>
      </Header>

      <Content className="parent-carbon-content">
        {sessionError && (
          <div className="parent-session-error">
            <InlineNotification
              kind="error"
              title="Session notice"
              subtitle={sessionError}
              lowContrast
              onCloseButtonClick={() => setSessionError(null)}
            />
          </div>
        )}

        {isInitializing ? (
          <div className="parent-loading-screen">
            <InlineLoading description="Checking parent portal session..." />
          </div>
        ) : token && dashboard ? (
          <ParentAttendanceDashboard
            token={token}
            dashboard={dashboard}
            onRefreshDashboard={handleRefresh}
            isRefreshing={isRefreshing}
          />
        ) : (
          <ParentLoginView
            onLogin={handleLogin}
            errorMessage={loginError}
            isSubmitting={isLoggingIn}
          />
        )}
      </Content>
    </Theme>
  );
}
