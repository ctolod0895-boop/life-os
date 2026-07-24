"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  CheckSquare,
  Dumbbell,
  Activity,
  ListTodo,
  CalendarDays,
  BookOpen,
  Briefcase,
} from "lucide-react";

const tabs = [
  { href: "/today", icon: Home, label: "Today" },
  { href: "/habits", icon: CheckSquare, label: "Habits" },
  { href: "/lift", icon: Dumbbell, label: "Lift" },
  { href: "/metrics", icon: Activity, label: "Metrics" },
  { href: "/tasks", icon: ListTodo, label: "Tasks" },
  { href: "/calendar", icon: CalendarDays, label: "Cal" },
  { href: "/journal", icon: BookOpen, label: "Journal" },
  { href: "/work", icon: Briefcase, label: "Work" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-surface border-t border-subtle pb-safe">
      <div className="max-w-app mx-auto flex">
        {tabs.map(({ href, icon: Icon, label }) => {
          const isActive = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 min-h-[56px] transition-colors ${
                isActive ? "text-accent" : "text-muted hover:text-white"
              }`}
            >
              <Icon size={19} strokeWidth={isActive ? 2.5 : 1.8} />
              <span className="text-[9px] leading-none font-medium">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
