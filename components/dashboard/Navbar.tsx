import Link from "next/link";

import { UserMenu } from "@/components/dashboard/UserMenu";
import { ActiveSchoolSwitcher } from "@/components/schools/ActiveSchoolSwitcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Menu,
  Megaphone,
  MessageSquareMore,
  Search,
  School,
} from "lucide-react";

import type { UserRole } from "@/lib/db/schema/auth";
import type { SchoolSwitcherData } from "@/lib/schools/types";

type ActiveSchoolSummary = {
  id: string;
  code: string;
  name: string;
};

type NavbarProps = {
  user: {
    name: string;
    email: string;
    role: UserRole;
    isGuest?: boolean;
  };
  schoolSwitcher?: SchoolSwitcherData | null;
  activeSchool?: ActiveSchoolSummary | null;
  onOpenMobileMenu: () => void;
  isMobileMenuOpen: boolean;
};

const Navbar = ({
  user,
  schoolSwitcher = null,
  activeSchool = null,
  onOpenMobileMenu,
  isMobileMenuOpen,
}: NavbarProps) => {
  return (
    <header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Open navigation"
          aria-controls="mobile-navigation"
          aria-expanded={isMobileMenuOpen}
          onClick={onOpenMobileMenu}
          className="lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>

        <div className="relative hidden md:block">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            className="w-64 bg-white pl-9"
            placeholder="Search..."
            aria-label="Search"
          />
        </div>
      </div>

      <div className="flex items-center gap-4 sm:gap-6">
        {schoolSwitcher ? (
          <ActiveSchoolSwitcher {...schoolSwitcher} />
        ) : activeSchool ? (
          <div
            className="hidden items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 sm:flex"
            title={`${activeSchool.name} (${activeSchool.code})`}
          >
            <School className="size-3.5" aria-hidden="true" />
            <span className="font-mono font-medium">{activeSchool.code}</span>
            <span className="max-w-32 truncate">{activeSchool.name}</span>
          </div>
        ) : null}
        <MessageSquareMore
          className="size-5 text-slate-600"
          aria-hidden="true"
        />
        <div className="relative">
          <Megaphone className="size-5 text-slate-600" aria-hidden="true" />
          <span
            className="absolute -right-3 -top-2 flex size-5 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white"
            aria-label="1 unread notification"
          >
            1
          </span>
        </div>

        {user ? (
          <UserMenu
            name={user.name}
            email={user.email}
            role={user.role}
            isGuest={user.isGuest}
          />
        ) : (
          <Button asChild variant="outline" size="sm">
            <Link href="/sign-in">Sign in</Link>
          </Button>
        )}
      </div>
    </header>
  );
};

export default Navbar;
