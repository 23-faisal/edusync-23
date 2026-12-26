"use client";

import {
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
  Presentation,
  School,
  Settings,
  UserPlus,
  UserRound,
  Users,
  Users2,
} from "lucide-react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { getDashboardPathForRole } from "@/lib/auth/redirect";
import { USER_ROLES } from "@/lib/auth/roles";
import type { UserRole } from "@/lib/db/schema/auth";

const ALL_ROLES: UserRole[] = [...USER_ROLES];
const SCHOOL_STAFF_ROLES: UserRole[] = [
  "admin",
  "super_admin",
  "class_teacher",
  "teacher",
];
const STUDENT_DIRECTORY_ROLES: UserRole[] = [
  ...SCHOOL_STAFF_ROLES,
  "accounts",
];
const SUPER_ADMIN_ROLES: UserRole[] = ["super_admin"];
const DASHBOARD_ROOT_PATHS = new Set(
  USER_ROLES.map((role) => getDashboardPathForRole(role)),
);

const MenuComponent = ({
  role,
  onNavigate,
}: {
  role: UserRole;
  onNavigate?: () => void;
}) => {
  const pathname = usePathname();
  const homeHref = getDashboardPathForRole(role);

  const menuSections = [
    {
      title: "MENU",
      items: [
        {
          icon: Home,
          label: "Home",
          href: homeHref,
          visible: ALL_ROLES,
        },
        {
          icon: GraduationCap,
          label: "Teachers",
          href: "/lists/teacher",
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: Users,
          label: "Students",
          href: "/lists/students",
          visible: STUDENT_DIRECTORY_ROLES,
        },
        {
          icon: Users2,
          label: "Parents",
          href: "/lists/parents",
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: Book,
          label: "Subjects",
          href: "/lists/subjects",
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: Presentation,
          label: "Classes",
          href: "/lists/classes",
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: Dices,
          label: "Lessons",
          href: "/lists/lessons",
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: ClipboardPen,
          label: "Exams",
          href: "/lists/exams",
          visible: ALL_ROLES,
        },
        {
          icon: NotebookPen,
          label: "Results",
          href: "/lists/result",
          visible: ALL_ROLES,
        },
        {
          icon: NotebookPen,
          label: "Assignments",
          href: "/lists/assignments",
          visible: ALL_ROLES,
        },
        {
          icon: CalendarCheck,
          label: "Attendance",
          href: "/lists/attendances",
          visible: ALL_ROLES,
        },
        {
          icon: CalendarRange,
          label: "Events",
          href: "/lists/events",
          visible: ALL_ROLES,
        },
        {
          icon: Calendar1,
          label: "Calendar",
          href: "/lists/calendar",
          visible: ALL_ROLES,
        },
        {
          icon: MessageSquareMore,
          label: "Messages",
          href: "/lists/message",
          visible: ALL_ROLES,
        },
        {
          icon: Megaphone,
          label: "Announcements",
          href: "/lists/announcements",
          visible: ALL_ROLES,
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
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: School,
          label: "Manage classes",
          href: "/academic/classes",
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: Layers,
          label: "Sections",
          href: "/academic/sections",
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: BookOpen,
          label: "Manage subjects",
          href: "/academic/subjects",
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: ClipboardList,
          label: "Assignments",
          href: "/academic/assignments",
          visible: SCHOOL_STAFF_ROLES,
        },
        {
          icon: Clock,
          label: "Class routine",
          href: "/academic/routine",
          visible: SCHOOL_STAFF_ROLES,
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
          visible: SCHOOL_STAFF_ROLES,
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
          visible: SCHOOL_STAFF_ROLES,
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
          visible: SUPER_ADMIN_ROLES,
        },
        {
          icon: History,
          label: "Global history",
          href: "/super-admin/history",
          visible: SUPER_ADMIN_ROLES,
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
          visible: ALL_ROLES,
        },
        {
          icon: Settings,
          label: "Settings",
          href: "/settings",
          visible: ALL_ROLES,
        },
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {menuSections
        .map((section) => ({
          ...section,
          items: section.items.filter((item) => item.visible.includes(role)),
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
