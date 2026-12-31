"use client";

import {
  Award,
  BarChart3,
  Book,
  BookOpen,
  Building2,
  Calendar1,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  ClipboardList,
  ClipboardPen,
  Clock,
  Dices,
  GraduationCap,
  History,
  Home,
  Layers,
  Megaphone,
  MessageSquareMore,
  NotebookPen,
  PhoneCall,
  Presentation,
  ReceiptText,
  School,
  Settings,
  UserPlus,
  UserRound,
  Users,
  Users2,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { can, type Permission } from "@/lib/auth/permissions";
import { getDashboardPathForRole } from "@/lib/auth/redirect";
import { USER_ROLES } from "@/lib/auth/roles";
import type { UserRole } from "@/lib/db/schema/auth";

const DASHBOARD_ROOT_PATHS = new Set(
  USER_ROLES.map((role) => getDashboardPathForRole(role)),
);

type MenuItem = {
  icon: LucideIcon;
  label: string;
  href: string;
  permission: Permission;
};

type MenuSection = {
  title: string;
  items: MenuItem[];
};

const MenuComponent = ({
  role,
  isGuest = false,
  onNavigate,
}: {
  role: UserRole;
  isGuest?: boolean;
  onNavigate?: () => void;
}) => {
  const pathname = usePathname();
  const homeHref = getDashboardPathForRole(role);

  const menuSections: MenuSection[] = [
    {
      title: "MENU",
      items: [
        {
          icon: Home,
          label: "Home",
          href: homeHref,
          permission: "dashboard.view",
        },
        {
          icon: GraduationCap,
          label: "Teachers",
          href: "/lists/teacher",
          permission: "teacher.view",
        },
        {
          icon: Users,
          label: "Students",
          href: "/lists/students",
          permission: "student.directory.view",
        },
        {
          icon: Users2,
          label: "Parents",
          href: "/lists/parents",
          permission: "parent.directory.view",
        },
        {
          icon: Book,
          label: "Subjects",
          href: "/lists/subjects",
          permission: "academic.view",
        },
        {
          icon: Presentation,
          label: "Classes",
          href: "/lists/classes",
          permission: "academic.view",
        },
        {
          icon: Dices,
          label: "Lessons",
          href: "/lists/lessons",
          permission: "academic.view",
        },
        {
          icon: ClipboardPen,
          label: "Exams",
          href: "/lists/exams",
          permission: "exam.view",
        },
        {
          icon: NotebookPen,
          label: "Results",
          href: "/lists/result",
          permission: "result.view",
        },
        {
          icon: NotebookPen,
          label: "Assignments",
          href: "/lists/assignments",
          permission: "assignment.view",
        },
        {
          icon: CalendarCheck,
          label: "Attendance",
          href: "/lists/attendances",
          permission: "attendance.view",
        },
        {
          icon: Clock,
          label: "Staff attendance",
          href: "/staff-attendance",
          permission: "attendance.report.view",
        },
        {
          icon: CalendarRange,
          label: "Attendance reports",
          href: "/attendance-reports",
          permission: "attendance.report.view",
        },
        {
          icon: PhoneCall,
          label: "Attendance follow-up",
          href: "/attendance-follow-up",
          permission: "attendance.parent_contact.view",
        },
        {
          icon: CalendarRange,
          label: "Events",
          href: "/lists/events",
          permission: "event.view",
        },
        {
          icon: Calendar1,
          label: "Calendar",
          href: "/lists/calendar",
          permission: "calendar.view",
        },
        {
          icon: MessageSquareMore,
          label: "Messages",
          href: "/lists/message",
          permission: "message.view",
        },
        {
          icon: Megaphone,
          label: "Announcements",
          href: "/lists/announcements",
          permission: "announcement.view",
        },
      ],
    },
    {
      title: "ACADEMICS",
      items: [
        {
          icon: CalendarClock,
          label: "Sessions",
          href: "/academic/sessions",
          permission: "academic.view",
        },
        {
          icon: School,
          label: "Manage classes",
          href: "/academic/classes",
          permission: "academic.view",
        },
        {
          icon: Layers,
          label: "Sections",
          href: "/academic/sections",
          permission: "academic.view",
        },
        {
          icon: BookOpen,
          label: "Manage subjects",
          href: "/academic/subjects",
          permission: "academic.view",
        },
        {
          icon: ClipboardList,
          label: "Assignments",
          href: "/academic/assignments",
          permission: "academic.view",
        },
        {
          icon: Clock,
          label: "Class routine",
          href: "/academic/routine",
          permission: "academic.view",
        },
        {
          icon: Award,
          label: "Grading scales",
          href: "/academic/grading",
          permission: "grading.view",
        },
        {
          icon: NotebookPen,
          label: "Marks entry",
          href: "/academic/marks",
          permission: "result.draft.view",
        },
        {
          icon: NotebookPen,
          label: "Result calculation",
          href: "/academic/results",
          permission: "result.draft.view",
        },
      ],
    },
    {
      title: "FINANCE",
      items: [
        {
          icon: Wallet,
          label: "Fee setup",
          href: "/fees",
          permission: "finance.setup.view",
        },
        {
          icon: ReceiptText,
          label: "Student fees",
          href: "/student-fees",
          permission: "finance.setup.view",
        },
        {
          icon: Wallet,
          label: "Payments & ledger",
          href: "/payments",
          permission: "finance.setup.view",
        },
        {
          icon: BarChart3,
          label: "Finance reports",
          href: "/finance/reports",
          permission: "finance.reports.view",
        },
      ],
    },
    {
      title: "STUDENT MANAGEMENT",
      items: [
        {
          icon: UserPlus,
          label: "Manage students",
          href: "/students",
          permission: "student.view",
        },
      ],
    },
    {
      title: "TEACHER MANAGEMENT",
      items: [
        {
          icon: GraduationCap,
          label: "Manage teachers",
          href: "/teachers",
          permission: "teacher.view",
        },
      ],
    },
    {
      title: "PARENT MANAGEMENT",
      items: [
        {
          icon: Users2,
          label: "Manage parents",
          href: "/parents",
          permission: "parent.directory.view",
        },
      ],
    },
    {
      title: "SCHOOL MANAGEMENT",
      items: [
        {
          icon: Users,
          label: "School accounts",
          href: "/users",
          permission: "account.accounts_user.manage",
        },
      ],
    },
    {
      title: "SUPER ADMIN",
      items: [
        {
          icon: Building2,
          label: "Schools",
          href: "/super-admin/schools",
          permission: "platform.schools.view",
        },
        {
          icon: History,
          label: "Global history",
          href: "/super-admin/history",
          permission: "platform.history.view",
        },
      ],
    },
    {
      title: "OTHER",
      items: [
        {
          icon: UserRound,
          label: "Profile",
          href: "/profile",
          permission: "account.profile.view",
        },
        {
          icon: Settings,
          label: "Settings",
          href: "/settings",
          permission: "account.profile.view",
        },
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {menuSections
        .map((section) => ({
          ...section,
          items: section.items.filter((item) =>
            can({ role, isGuest }, item.permission),
          ),
        }))
        .filter((section) => section.items.length > 0)
        .map((section) => (
        <div key={section.title}>
          <span className="mb-2 block px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {section.title}
          </span>

          <div className="flex flex-col gap-1">
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = DASHBOARD_ROOT_PATHS.has(item.href)
                ? pathname === item.href
                : pathname === item.href ||
                  (item.href !== "/" && pathname.startsWith(`${item.href}/`));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                    isActive
                      ? "bg-blue-500 font-medium text-white"
                      : "text-muted-foreground hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export default MenuComponent;
