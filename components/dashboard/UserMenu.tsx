"use client";

import { LogIn, LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { exitGuestAction, signOutAction } from "@/lib/auth/actions";
import {
  getRoleLabel,
  getUserInitials,
} from "@/lib/auth/roles";
import type { UserRole } from "@/lib/db/schema/auth";

type UserMenuProps = {
  name: string;
  email: string;
  role: UserRole;
  isGuest?: boolean;
};

export function UserMenu({ name, email, role, isGuest = false }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="flex items-center gap-3 rounded-full p-1 pr-2 text-left transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-white text-lg font-bold shadow-sm">
          {getUserInitials(name)}
        </span>
        <span className="hidden flex-col sm:flex">
          <span className="text-sm font-semibold leading-4">{name}</span>
          <span className="text-xs text-slate-500">
            {isGuest ? "Guest preview" : getRoleLabel(role)}
          </span>
        </span>
      </button>

      {isOpen ? (
        <div
          role="menu"
          aria-label="User menu"
          className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
        >
          <div className="border-b border-slate-100 px-2.5 py-2">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-xs text-slate-500">{email}</p>
          </div>
          <div className="py-1">
            <Link
              href="/profile"
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100"
            >
              <UserRound className="size-4" aria-hidden="true" />
              Profile
            </Link>
            {isGuest ? null : (
              <Link
                href="/settings"
                role="menuitem"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100"
              >
                <Settings className="size-4" aria-hidden="true" />
                Settings
              </Link>
            )}
          </div>
          {isGuest ? (
            <div className="border-t border-slate-100 pt-1">
              <Link
                href="/sign-in"
                role="menuitem"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100"
              >
                <LogIn className="size-4" aria-hidden="true" />
                Sign in
              </Link>
              <form action={exitGuestAction}>
                <button
                  type="submit"
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Exit preview
                </button>
              </form>
            </div>
          ) : (
            <form
              action={signOutAction}
              className="border-t border-slate-100 pt-1"
            >
              <button
                type="submit"
                role="menuitem"
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-red-600 hover:bg-red-50"
              >
                <LogOut className="size-4" aria-hidden="true" />
                Sign out
              </button>
            </form>
          )}
        </div>
      ) : null}
    </div>
  );
}
