"use client";

import { X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import Navbar from "@/components/dashboard/Navbar";
import MenuComponent from "@/components/shared/Menu";
import { exitGuestAction } from "@/lib/auth/actions";
import { getDashboardPathForRole } from "@/lib/auth/redirect";
import type { UserRole } from "@/lib/db/schema/auth";
import type { SchoolSwitcherData } from "@/lib/schools/types";

type ShellUser = {
  name: string;
  email: string;
  role: UserRole;
  isGuest?: boolean;
};

type ActiveSchoolSummary = {
  id: string;
  code: string;
  name: string;
};

type DashboardShellProps = {
  user: ShellUser;
  schoolSwitcher?: SchoolSwitcherData | null;
  activeSchool?: ActiveSchoolSummary | null;
  children: React.ReactNode;
};

function Brand({ href, onNavigate }: { href: string; onNavigate?: () => void }) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="flex items-center gap-2 border-b border-slate-200 px-4 py-4"
    >
      <Image
        src="/images/logo.png"
        alt="EduSync 23"
        height={32}
        width={32}
      />
      <span className="text-xl font-semibold tracking-tight">EduSync 23</span>
    </Link>
  );
}

export function DashboardShell({
  user,
  schoolSwitcher = null,
  activeSchool = null,
  children,
}: DashboardShellProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const homeHref = getDashboardPathForRole(user.role);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  return (
    <div className="flex h-screen overflow-hidden bg-muted/40">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <Brand href={homeHref} />
        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto px-3 py-4"
        >
          <MenuComponent role={user.role} isGuest={user.isGuest} />
        </nav>
      </aside>

      {/* Mobile sidebar and backdrop */}
      {isMobileMenuOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      ) : null}

      <aside
        id="mobile-navigation"
        aria-label="Mobile navigation"
        aria-hidden={!isMobileMenuOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl transition-transform duration-200 lg:hidden ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pr-2">
          <div className="flex-1">
            <Brand
              href={homeHref}
              onNavigate={() => setIsMobileMenuOpen(false)}
            />
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setIsMobileMenuOpen(false)}
            className="rounded-md p-2 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <MenuComponent
            role={user.role}
            isGuest={user.isGuest}
            onNavigate={() => setIsMobileMenuOpen(false)}
          />
        </nav>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          user={user}
          schoolSwitcher={schoolSwitcher}
          activeSchool={activeSchool}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          isMobileMenuOpen={isMobileMenuOpen}
        />
        {user.isGuest ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
            <span>
              Guest preview mode: you are viewing{" "}
              {activeSchool
                ? `${activeSchool.name} (${activeSchool.code})`
                : "the designated preview school"}{" "}
              in read-only mode and cannot change school records.
            </span>
            <div className="flex items-center gap-3">
              <Link href="/sign-in" className="font-medium underline">
                Sign in
              </Link>
              <form action={exitGuestAction}>
                <button type="submit" className="font-medium underline">
                  Exit preview
                </button>
              </form>
            </div>
          </div>
        ) : null}
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
