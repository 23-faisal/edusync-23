"use client";

import {
  Book,
  BookOpen,
  Calendar1,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  ClipboardList,
  ClipboardPen,
  Clock,
  Dices,
  GraduationCap,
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
import type { UserRole } from "@/lib/db/schema/auth";

const ALL_ROLES: UserRole[] = ["admin", "teacher", "student", "parent"];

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
          visible: ["admin", "teacher"],
        },
        {
          icon: Users,
          label: "Students",
          href: "/lists/students",
          visible: ["admin", "teacher"],
        },
        {
          icon: Users2,
          label: "Parents",
          href: "/lists/parents",
          visible: ["admin", "teacher"],
        },
        {
          icon: Book,
          label: "Subjects",
          href: "/lists/subjects",
          visible: ["admin", "teacher"],
        },
        {
          icon: Presentation,
          label: "Classes",
          href: "/lists/classes",
          visible: ["admin", "teacher"],
        },
        {
          icon: Dices,
          label: "Lessons",
          href: "/lists/lessons",
          visible: ["admin", "teacher"],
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
          visible: ["admin", "teacher"],
        },
        {
          icon: School,
          label: "Manage classes",
          href: "/academic/classes",
          visible: ["admin", "teacher"],
        },
        {
          icon: Layers,
          label: "Sections",
          href: "/academic/sections",
          visible: ["admin", "teacher"],
        },
        {
          icon: BookOpen,
          label: "Manage subjects",
          href: "/academic/subjects",
          visible: ["admin", "teacher"],
        },
        {
          icon: ClipboardList,
          label: "Assignments",
          href: "/academic/assignments",
          visible: ["admin", "teacher"],
        },
        {
          icon: Clock,
          label: "Class routine",
          href: "/academic/routine",
          visible: ["admin", "teacher"],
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
          visible: ["admin", "teacher"],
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
          visible: ["admin", "teacher"],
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
              const isActive =
                pathname === item.href ||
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
