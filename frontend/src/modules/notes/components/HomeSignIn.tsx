"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { loginUser } from "../api";
import type { RoleType, UserInfo } from "../types";

/* Same auth store keys as CarbonNotesPortal — signing in here
   signs you in everywhere (home page and /notes share the session). */
const STORAGE_KEY = "proxima_carbon_notes_auth";
const AUTH_EVENT = "proxima_carbon_notes_auth_change";

let cachedRaw: string | null = null;
let cachedAuth: { token: string; user: UserInfo } | null = null;

function subscribeAuth(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(AUTH_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(AUTH_EVENT, cb);
  };
}

function getAuthSnapshot(): { token: string; user: UserInfo } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedAuth;
    cachedRaw = raw;
    cachedAuth = raw ? (JSON.parse(raw) as { token: string; user: UserInfo }) : null;
    return cachedAuth;
  } catch {
    return null;
  }
}

const btn =
  "inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 px-5 py-2 text-sm font-semibold transition hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600";
const field =
  "w-full rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-900";

export function HomeSignIn() {
  const auth = useSyncExternalStore(subscribeAuth, getAuthSnapshot, () => null);

  const [loginOpen, setLoginOpen] = useState(false);
  const [role, setRole] = useState<RoleType>("student");
  const [email, setEmail] = useState("ramyashree@college.edu");
  const [password, setPassword] = useState("student123");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /* lock background scroll while modal is open */
  useEffect(() => {
    document.body.style.overflow = loginOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [loginOpen]);

  const handleLogin = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await loginUser(email, password, role);
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ token: res.access_token, user: res.user })
      );
      window.dispatchEvent(new Event(AUTH_EVENT));
      setLoginOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(AUTH_EVENT));
  };

  /* ── signed in: show who you are + sign out ── */
  if (auth) {
    return (
      <div className="flex items-center gap-3">
        <span className="text-sm text-neutral-600 dark:text-neutral-400">
          {auth.user.name}
          <span className="ml-1 rounded-full border border-neutral-200 px-2 py-0.5 text-xs uppercase tracking-wide dark:border-neutral-700">
            {auth.user.role}
          </span>
        </span>
        <button onClick={handleLogout} className={btn} data-testid="sign-out">
          Sign out
        </button>
      </div>
    );
  }

  /* ── signed out: sign in button + modal ── */
  return (
    <>
      <button onClick={() => setLoginOpen(true)} className={btn} data-testid="sign-in">
        Sign In
      </button>

      {loginOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setLoginOpen(false)}
          role="presentation"
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl dark:bg-neutral-900"
            role="dialog"
            aria-modal="true"
            aria-labelledby="home-signin-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <h2
                id="home-signin-title"
                className="text-lg font-semibold tracking-tight"
              >
                Sign in to Student Notes Portal
              </h2>
              <button
                onClick={() => setLoginOpen(false)}
                aria-label="Close"
                className="text-xl leading-none text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              >
                ×
              </button>
            </div>

            <div className="mt-4 grid gap-3">
              <label className="grid gap-1 text-sm font-medium">
                Role
                <select
                  className={field}
                  value={role}
                  onChange={(e) => {
                    const r = e.target.value as RoleType;
                    setRole(r);
                    if (r === "admin") {
                      setEmail("admin@college.edu");
                      setPassword("admin123");
                    } else {
                      setEmail("ramyashree@college.edu");
                      setPassword("student123");
                    }
                  }}
                >
                  <option value="student">Student</option>
                  <option value="admin">Admin</option>
                </select>
              </label>

              <label className="grid gap-1 text-sm font-medium">
                Email
                <input
                  type="email"
                  className={field}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              <label className="grid gap-1 text-sm font-medium">
                Password
                <input
                  type="password"
                  className={field}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>

              {error && (
                <p className="text-sm text-red-600" role="alert">
                  {error}
                </p>
              )}

              <div className="rounded-xl bg-neutral-100 p-3 text-xs leading-relaxed text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                <strong className="block text-neutral-800 dark:text-neutral-200">
                  Demo credentials
                </strong>
                Student: ramyashree@college.edu / student123
                <br />
                Student: aarav@college.edu / student123
                <br />
                Admin: admin@college.edu / admin123
              </div>

              <div className="mt-1 flex justify-end gap-3">
                <button
                  onClick={() => setLoginOpen(false)}
                  className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-semibold transition hover:border-neutral-400 dark:border-neutral-700"
                >
                  Cancel
                </button>
                <button
                  onClick={() => void handleLogin()}
                  disabled={busy}
                  className="rounded-xl bg-[#0f62fe] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#0353e9] disabled:opacity-60"
                >
                  {busy ? "Signing in…" : "Sign in"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
