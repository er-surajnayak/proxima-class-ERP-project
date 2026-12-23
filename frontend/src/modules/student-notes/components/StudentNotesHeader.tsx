"use client";

import { Button } from "@carbon/react";
import { Login as LoginIcon, Logout } from "@carbon/icons-react";
import { clearStudentAuth, useStudentAuth } from "../auth";

interface StudentNotesHeaderProps {
  onSignInClick: () => void;
  onSignOutClick?: () => void;
}

export function StudentNotesHeader({ onSignInClick, onSignOutClick }: StudentNotesHeaderProps) {
  const auth = useStudentAuth();
  const user = auth?.user;

  return (
    <header className="flex h-12 items-center justify-between bg-[#161616] px-4 text-white">
      <div className="flex items-baseline gap-3">
        <span className="text-base font-semibold">Proxima Class ERP</span>
        <span className="hidden text-xs text-[#c6c6c6] sm:inline">Student Dashboard</span>
      </div>

      <div className="flex items-center gap-2">
        {user ? (
          <>
            <span className="hidden text-xs text-[#c6c6c6] md:inline">
              {user.name} · {user.role}
            </span>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={Logout}
              iconDescription="Sign out"
              onClick={() => {
                clearStudentAuth();
                onSignOutClick?.();
              }}
              style={{ color: "#ffffff" }}
            >
              Sign out
            </Button>
          </>
        ) : (
          <Button
            kind="ghost"
            size="sm"
            renderIcon={LoginIcon}
            iconDescription="Sign in"
            onClick={onSignInClick}
            style={{ color: "#ffffff" }}
          >
            Sign in
          </Button>
        )}
      </div>
    </header>
  );
}
