"use client";

import {
  Book,
  Calendar1,
  CalendarCheck,
  CalendarRange,
  ClipboardPen,
  Dices,
  GraduationCap,
  Home,
  Megaphone,
  MessageSquareMore,
  NotebookPen,
  Presentation,
  Settings,
  UserRound,
  Users,
  Users2,
} from "lucide-react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { getDashboardPathForRole } from "@/lib/auth/redirect";
import type { UserRole } from "@/lib/db/schema/auth";

const ALL_ROLES: UserRole[] = ["admin", "teacher", "student", "parent"];

const MenuComponent = ({ role }: { role: UserRole }) => {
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
      {menuSections.map((section) => (
        <div key={section.title}>
          <span className="hidden text-sm font-semibold text-muted-foreground lg:block">
            {section.title}
          </span>

          <div className="flex flex-col items-center justify-center lg:items-start lg:justify-start lg:gap-2">
            {section.items.map((item) => {
              if (!item.visible.includes(role)) return null;

              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/" && pathname.startsWith(`${item.href}/`));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex w-full items-center justify-center gap-4 rounded-md px-3 py-2
                    lg:justify-start
                    ${
                      isActive
                        ? "bg-blue-500 text-primary-foreground"
                        : "text-muted-foreground hover:bg-slate-200 hover:text-accent-foreground"
                    }
                  `}
                >
                  <Icon size={18} />
                  <span className="hidden lg:block">{item.label}</span>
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
